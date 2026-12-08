# API documentation

Base URL: `http://localhost:5000/api`

## Conventions

- **Authentication**: `Authorization: Bearer <JWT>` (from `/auth/login` or `/auth/register`).
- **Successful responses**: `{ "success": true, "data": … }`
- **Errors**: `{ "success": false, "message": "…", "details"?: [{ "field", "message" }], "chainError"?: "ContractErrorName", "pending"?: true }`
- **Roles**: `Public` (no token), `Any` (any signed-in user), `ADMIN`, `ORGANIZER`, `STUDENT`, `STAFF` (= ADMIN or ORGANIZER).
- **Pagination** (where noted): `?page=1&pageSize=20` → `data: { items, total, page, pageSize }`.
- Unknown fields in request bodies are ignored (stripped by validation).

### Common errors

| Status | When |
|---|---|
| 400 | Validation failed (`details` lists the fields), or the smart contract rejected the transaction (`chainError`, e.g. `InsufficientBalance`) |
| 401 | Missing, invalid or expired token; wrong email/password |
| 403 | Signed in but the role is not allowed, the event isn't assigned to the organizer, or the account is deactivated |
| 404 | Resource not found |
| 409 | Conflict: duplicate (email, participation, reward), already processed, out of stock |
| 202 | The blockchain transaction was sent but not confirmed yet (`pending: true`); it is reconciled later |
| 429 | Too many login/registration attempts |
| 503 | Database or blockchain node unavailable / contract not deployed |

---

## Authentication

### POST /auth/register
Role: Public (rate-limited). Creates a **student** account with a funded wallet. A `role` in the body is ignored.

```json
// request
{ "firstName": "Sara", "lastName": "Benali", "email": "sara@demo-university.edu", "password": "Student123!",
  "studentNumber": "STU-2026-0100", "department": "Computer Science" }
// 201
{ "success": true, "data": { "token": "eyJhbGciOi…", "user": { "id": "4b0e…", "email": "sara@demo-university.edu", "role": "STUDENT",
  "firstName": "Sara", "lastName": "Benali", "studentNumber": "STU-2026-0100", "walletAddress": "0x8f3A…", "pointsBalance": 0, "isActive": true } } }
```
Errors: 400 (invalid email, password < 8 chars or without a letter and a number), 403 (self-registration disabled), 409 (email or student number exists), 503 (blockchain offline).

### POST /auth/login
Role: Public (rate-limited).
```json
{ "email": "admin@demo-university.edu", "password": "Admin123!" }
// 200
{ "success": true, "data": { "token": "eyJ…", "user": { "id": "…", "role": "ADMIN", "…": "…" } } }
```
Errors: 400, 401 `Invalid email or password`, 403 (deactivated), 429.

### GET /auth/me
Role: Any. Returns the current user (without password hash or keys). Errors: 401, 403.

### POST /auth/change-password
Role: Any. Body `{ "currentPassword": "…", "newPassword": "NewPass123" }` → `{ "message": "Password updated" }`. Errors: 400 (current password wrong / weak new password).

---

## Users (current user)

| Method & URL | Role | Body | Response |
|---|---|---|---|
| `PATCH /users/me` | Any | `{ firstName?, lastName?, department?, bio?, avatarUrl? }` | updated user |
| `POST /users/me/avatar` | Any | `multipart/form-data`, field `image` (PNG/JPG/WEBP/GIF/SVG ≤ 2 MB) | updated user with `avatarUrl: "/uploads/…"` |
| `GET /users/me/wallet` | Any | — | `{ address, cachedBalance, ethBalance, onChain: { balance, earned, spent }, authorized? }` |
| `GET /users/me/notifications` | Any | — | `{ items: [{ id, title, message, link, read, createdAt }], unread }` |
| `POST /users/me/notifications/read` | Any | `{ id? }` (omit to mark all) | `{ message }` |
| `POST /uploads` | ADMIN | `multipart/form-data`, field `image` | 201 `{ url: "/uploads/1733…png" }` |

Errors: 400 (validation, wrong file type, file > 2 MB), 401.

---

## Student

All `STUDENT` only. Errors: 401, 403.

### GET /students/me/overview
Dashboard data. The balance is read **from the smart contract**.
```json
{ "balance": 250, "totalEarned": 250, "totalSpent": 0, "onChainVerified": true, "chainError": null,
  "totals": { "badges": 2, "totalBadges": 6, "achievements": 2, "redeemed": 0 },
  "nextReward": { "id": "…", "name": "Online Course", "pointsCost": 300, "remaining": 50, "progress": 83 },
  "affordableRewards": 1,
  "recentActivity": [{ "type": "AWARD", "points": 100, "description": "+100 points: Python Workshop", "status": "CONFIRMED", "txHash": "0x…" }],
  "pointsByCategory": [{ "category": "HACKATHON", "points": 150 }],
  "timeline": [{ "date": "2026-12-07T…", "balance": 150 }] }
```

| Method & URL | Response |
|---|---|
| `GET /students/me/achievements` | participations with `event` (+ badge), `status`, `rewardStatus`, `pointsAwarded`, `credential { credentialId, txHash, status }` |
| `GET /students/me/badges` | every badge with `earned: boolean`, `awardedAt`, `requirement`, linked `events` |
| `GET /students/me/credentials` | issued credentials with `credentialId`, `title`, `issuerName`, `issueDate`, `hash`, `txHash`, `status`, `verificationUrl` |
| `GET /students/me/points-history` | blockchain transactions (AWARD / REDEEM / ACHIEVEMENT) with points, status, txHash |
| `GET /students/me/redemptions` | the student's redemptions with reward |

---

## Admin

All `ADMIN` only. Errors: 401, 403, 404.

| Method & URL | Body / query | Response |
|---|---|---|
| `GET /admin/overview` | — | `{ totals: { students, organizers, events, verifiedParticipations, pendingParticipations, pointsDistributed, pointsRedeemed, rewardsRedeemed }, monthly[], categories[], topStudents[], recentActivity[] }` |
| `GET /admin/students` | `?search=&status=active\|inactive&page&pageSize` | paginated students with `_count { badges, participations, redemptions }` |
| `GET /admin/students/:id` | — | student with badges, participations, redemptions, credentials and `onChain { balance, earned, spent }` |
| `POST /admin/students/:id/badges` | `{ "badgeId": "uuid" }` | 201 credential. Registers the achievement on-chain (no points). 409 if the student already has the badge |
| `PATCH /admin/users/:id/status` | `{ "isActive": false }` | updated user. 400 for your own account, 403 for admins |
| `GET /admin/settings` | — | `{ universityName, supportEmail, allowSelfRegistration, pointsLabel }` |
| `PUT /admin/settings` | any of the fields above | updated settings |
| `GET /admin/activity` | `?limit=30` | recent activity log entries |

---

## Organizers

| Method & URL | Role | Body | Response / errors |
|---|---|---|---|
| `GET /organizers/me/overview` | ORGANIZER | — | `{ totals: { events, participants, pending, verified }, events[], perEvent[], recentVerified[], onChainAuthorized, canVerify }` |
| `GET /organizers` | ADMIN | `?search=` | organizers with `organizedEvents` and verification counts |
| `POST /organizers` | ADMIN | `{ firstName, lastName, email, password, department?, eventIds?: [] }` | 201 organizer. Creates and funds a wallet and calls `setOrganizer(wallet, true)` on-chain. 409 duplicate email |
| `PATCH /organizers/:id` | ADMIN | `{ firstName?, lastName?, department?, isActive?, canVerify?, onChainAuthorized? }` | updated organizer. Changing `onChainAuthorized` sends a `setOrganizer` transaction |
| `PUT /organizers/:id/events` | ADMIN | `{ "eventIds": ["uuid", …] }` | organizer with the new assignments (replaces the list) |

Example:
```json
// POST /organizers
{ "firstName": "Samir", "lastName": "Khelifi", "email": "samir@demo-university.edu", "password": "Organizer123!", "eventIds": ["7c1e…"] }
// 201
{ "success": true, "data": { "id": "…", "role": "ORGANIZER", "walletAddress": "0x…", "onChainAuthorized": true, "canVerify": true,
  "organizedEvents": [{ "event": { "id": "7c1e…", "title": "AI Hackathon" } }] } }
```

---

## Events

| Method & URL | Role | Notes |
|---|---|---|
| `GET /events` | Any | `?search=&category=&status=ACTIVE\|ARCHIVED\|ALL&mine=true&page&pageSize`. Students see active events with `myParticipation`; organizers see their assigned events by default |
| `GET /events/:id` | Any | event + `organizers`, `badge`, `participantCount`, `stats { PENDING, VERIFIED, REJECTED }` |
| `POST /events` | ADMIN | create (below) |
| `PUT /events/:id` | ADMIN | partial update; `organizerIds` replaces the assignment list |
| `POST /events/:id/archive` | ADMIN | hides it from students |
| `POST /events/:id/restore` | ADMIN | |
| `DELETE /events/:id` | ADMIN | deletes; if it has participations it is archived instead → `{ archived: true, message }` |
| `GET /events/:id/participants` | STAFF | `?search=`. Organizers: only assigned events (403 otherwise) |

```json
// POST /events
{ "title": "AI Hackathon", "description": "24-hour hackathon on AI for campus life.", "category": "HACKATHON",
  "startDate": "2026-12-12T09:00:00.000Z", "endDate": "2026-12-13T09:00:00.000Z", "points": 150,
  "location": "Innovation Hub", "capacity": 120, "badgeId": "uuid-or-null", "imageUrl": null, "organizerIds": ["uuid"] }
// 201
{ "success": true, "data": { "id": "…", "title": "AI Hackathon", "points": 150, "status": "ACTIVE", "badge": { "name": "Hackathon Participant" },
  "organizers": [{ "id": "…", "firstName": "Samir" }], "participantCount": 0 } }
```
Errors: 400 (title < 3, description < 10, points outside 1–10 000, end before start, unknown badge/organizer), 403 (non-admin).

---

## Participations

| Method & URL | Role | Body | Response / errors |
|---|---|---|---|
| `POST /participations` | STUDENT | `{ eventId, evidence?, evidenceUrl? }` | 201 participation `PENDING`. 404 event closed, 409 already requested / event full. A rejected request can be resubmitted |
| `GET /participations/mine` | STUDENT | — | own participations |
| `DELETE /participations/:id` | STUDENT | — | cancel a PENDING request. 409 otherwise |
| `GET /participations` | STAFF | `?status=&rewardStatus=&eventId=&search=&history=true&page&pageSize` | paginated, with student, event, verifier, latest AWARD tx. Organizers only see their events |
| `POST /participations/:id/approve` | STAFF | `{ notes?, processReward?: true }` | verifies attendance; with `processReward` it awards points on-chain (below) |
| `POST /participations/:id/reject` | STAFF | `{ notes }` (required, ≥ 3 chars) | `REJECTED`. 409 if already awarded |
| `POST /participations/:id/process-reward` | STAFF | — | submit a VERIFIED participation for reward / retry a FAILED one |

**Reward processing** (approve with `processReward: true`, or process-reward):
1. Checks the caller manages the event, the participation is `VERIFIED`, not yet awarded, and the organizer's wallet is authorized on-chain.
2. Atomically moves `rewardStatus` to `PROCESSING` (a second concurrent request gets 409).
3. Calls `awardPoints(studentWallet, event.points, achievementId, credentialHash)` signed by the caller's wallet. **Points always come from the event.**
4. On confirmation: `AWARDED`, badge issued, credential linked to the tx, balance cache refreshed.

```json
// 200
{ "success": true, "data": { "id": "…", "status": "VERIFIED", "rewardStatus": "AWARDED", "pointsAwarded": 150,
  "achievementId": "0x5c…", "event": { "title": "AI Hackathon", "points": 150 },
  "credential": { "credentialId": "TRS-7K2M9QX4", "hash": "0x9a…", "txHash": "0x41…" } } }
```
Errors: 403 (event not assigned / permission disabled / wallet not authorized), 409 (already awarded / processing / not verified), 400 with `chainError` (contract rejected), 202 `pending`, 503.

---

## Badges

| Method & URL | Role | Body |
|---|---|---|
| `GET /badges` | Any | — → badges with linked events and `_count.studentBadges` |
| `POST /badges` | ADMIN | `{ name, description, requirement, category: PARTICIPATION\|SKILL\|ACHIEVEMENT\|EXCELLENCE, icon?, color?: "#rrggbb", imageUrl? }` → 201 |
| `PUT /badges/:id` | ADMIN | any of the above |
| `DELETE /badges/:id` | ADMIN | 409 if students already earned it |

Errors: 400, 409 (duplicate name).

---

## Rewards & redemptions

| Method & URL | Role | Body / query | Response / errors |
|---|---|---|---|
| `GET /rewards` | Any | `?all=true` (admin: include hidden) | rewards sorted by cost |
| `POST /rewards` | ADMIN | `{ name, description, pointsCost, quantity, icon?, imageUrl?, isActive? }` | 201 reward |
| `PUT /rewards/:id` | ADMIN | partial | updated reward |
| `DELETE /rewards/:id` | ADMIN | — | `{ deleted: true }`, or `{ deactivated: true }` if it has redemptions |
| `POST /redemptions` | STUDENT | `{ rewardId }` | 201 redemption (below) |
| `GET /redemptions/mine` | STUDENT | — | own redemptions |
| `GET /redemptions` | ADMIN | `?status=PENDING\|COMPLETED\|FAILED&search=&page&pageSize` | paginated redemption requests |
| `PATCH /redemptions/:id/fulfill` | ADMIN | `{ fulfilled: true\|false }` | marks the reward as handed over. 409 unless COMPLETED |

**Redemption flow**: the cost comes from the database; the backend checks stock and the **on-chain** balance, reserves one unit of stock and creates a `PENDING` redemption in one database transaction, then the **student's wallet** calls `redeemPoints(cost, redemptionKey)`. Only after confirmation is it `COMPLETED`; on failure the stock is released and the redemption is `FAILED`.

```json
// POST /redemptions  { "rewardId": "…" }
// 201
{ "success": true, "data": { "id": "…", "status": "COMPLETED", "pointsSpent": 200, "txHash": "0x7d…", "newBalance": 50,
  "reward": { "name": "Free Workshop", "quantity": 47 } } }
// 400 (not enough points)
{ "success": false, "message": "Insufficient points: you have 50 and need 150 more",
  "details": { "balance": 50, "required": 200, "missing": 150 } }
```
Other errors: 404 (reward inactive), 409 (out of stock, another redemption pending), 400 `chainError: RedemptionAlreadyProcessed`.

---

## Credentials

### GET /credentials/verify/:credentialId
Role: **Public**. Recomputes the credential hash from the stored data and checks it against the contract.
```json
{ "success": true, "data": { "status": "VERIFIED", "message": "This credential is authentic and registered on the blockchain.",
  "found": true, "credentialId": "TRS-7K2M9QX4", "achievement": "Hackathon Participant", "event": "AI Hackathon",
  "issuer": "Demo University", "issueDate": "2026-12-07T21:30:00.000Z", "holder": "Sara B.",
  "hash": "0x9a…", "txHash": "0x41…", "hashMatches": true,
  "chain": { "registered": true, "revoked": false, "issuerAddress": "0x…", "registeredAt": "…", "contractAddress": "0x5FbD…",
             "walletMatches": true, "achievementMatches": true } } }
```
`status` is one of `VERIFIED`, `INVALID` (unknown ID, or data doesn't match the chain), `REVOKED`, `UNAVAILABLE` (node offline). Only a masked name is returned; no email, student number or wallet.

| Method & URL | Role | Body | Response / errors |
|---|---|---|---|
| `GET /credentials` | ADMIN | `?search=&page&pageSize` | paginated issued credentials with `verificationUrl` |
| `POST /credentials/:id/revoke` | ADMIN | `{ reason }` | calls `revokeCredential(hash)` on-chain → credential `REVOKED`. 409 already revoked |

---

## Blockchain

| Method & URL | Role | Response |
|---|---|---|
| `GET /blockchain/status` | Public | `{ rpcUrl, chainId, connected, contractDeployed, contractAddress, blockNumber, adminAddress, onChain: { totalPointsAwarded, totalPointsRedeemed, achievementCount } }` |
| `GET /blockchain/transactions` | ADMIN | `?type=AWARD\|REDEEM\|ACHIEVEMENT\|REVOKE\|ORGANIZER_AUTH\|WALLET_FUNDING&status=&search=&page&pageSize` → `{ items: [{ txHash, type, status, walletAddress, points, description, blockNumber, gasUsed, confirmedAt, student }] }` |
| `GET /blockchain/transactions/:id` | ADMIN | stored record + `onChain { from, to, nonce, blockNumber, blockHash, timestamp, status, gasUsed, events: [{ name, args }] }` read from the node, and `explorerUrl` if configured |
| `POST /blockchain/reconcile` | ADMIN | re-checks PENDING transactions against the chain → `[{ id, status }]` |

---

## Health

`GET /health` — Public → `{ status: "ok", time }`.

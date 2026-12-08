# Architecture

## Layers

```
┌──────────────────────────────┐     REST/JSON + JWT      ┌─────────────────────────────────────┐
│ Frontend (React + Vite)      │ ───────────────────────► │ Backend (Express)                   │
│ • Admin / Organizer /        │   /api (Vite proxy)      │ routes → validators (zod)           │
│   Student dashboards         │                          │        → auth (JWT) + RBAC          │
│ • Public /verify/:id page    │ ◄─────────────────────── │        → controllers → services     │
│ • QR codes (qrcode.react)    │                          │                                     │
└──────────────────────────────┘                          │ blockchain.service.js  (ethers v6)  │
                                                          │   only module that talks to chain   │
                                                          └───────┬──────────────────┬──────────┘
                                                                  │ Prisma           │ JSON-RPC
                                                                  ▼                  ▼
                                                 ┌─────────────────────┐   ┌──────────────────────────┐
                                                 │ PostgreSQL          │   │ Hardhat node (31337)     │
                                                 │ users, events,      │   │ StudentRewardSystem.sol  │
                                                 │ participations,     │   │ • balances (authoritative)│
                                                 │ badges, credentials,│   │ • achievement ids        │
                                                 │ rewards, redemptions│   │ • credential hashes      │
                                                 │ blockchain tx log   │   │ • redemption ids         │
                                                 └─────────────────────┘   └──────────────────────────┘
```

**Split of responsibilities**

| Data | Where | Why |
|---|---|---|
| Names, emails, departments, evidence, event descriptions | PostgreSQL only | personal / application data must not go on-chain |
| Points balance | Contract (authoritative), DB cache | tamper-resistant; cache is only for sorting lists |
| Achievement identifiers | Contract + DB | `bytes32` = keccak256("TRS:participation:<id>"), unique on-chain → a reward can never be paid twice |
| Credential hash | Contract + DB | keccak256 of a canonical JSON (credential id, achievement id, title, issuer, issue date, wallet). Lets anyone detect a modified record |
| Redemption identifiers | Contract + DB | `bytes32` per redemption; the contract rejects reuse (replay protection) |
| Transaction log | DB | hash, type, status (PENDING / CONFIRMED / FAILED), block, gas, error |

## Wallets and signing

- **Admin**: Hardhat account #0 (`ADMIN_PRIVATE_KEY`). Deploys the contract, is the contract `admin`, authorizes organizers, revokes credentials, registers manually awarded badges, and funds new wallets with test ETH for gas.
- **Organizers and students**: a wallet is created for each new account (`ethers.Wallet.createRandom()`), the private key is encrypted with AES-256-GCM (`WALLET_ENCRYPTION_SECRET`) and stored in `User.encryptedPrivateKey`. The admin funds it with 1 test ETH.
  - Organizer wallets are authorized on the contract with `setOrganizer(address, true)`; awards are **signed by the organizer's own wallet**, so the contract enforces who may award.
  - Student wallets **sign their own redemptions** (`redeemPoints` spends `msg.sender`'s balance).
- This custodial set-up is a **development convenience**, documented as such. In production, replace it with a KMS/HSM-backed signer or user-held wallets (MetaMask / WalletConnect).
- Each signer's transactions go through a per-address queue so nonces never collide.

## Smart contract: `StudentRewardSystem.sol`

| Function | Access | Purpose |
|---|---|---|
| `setOrganizer(address, bool)` | admin | authorize / revoke an organizer wallet → `OrganizerAuthorizationChanged` |
| `awardPoints(student, amount, achievementId, credentialHash)` | admin or organizer | validates inputs (non-zero student, not self, 1 ≤ amount ≤ 10 000, non-zero ids), rejects duplicate achievement ids and credential hashes, credits the balance → `AchievementRegistered`, `PointsAwarded` |
| `registerAchievement(student, achievementId, credentialHash)` | admin or organizer | achievement without points (manually awarded badges) |
| `redeemPoints(amount, redemptionId)` | the student | checks balance and replay, deducts atomically → `PointsRedeemed` |
| `revokeCredential(hash)` | admin | → `CredentialRevoked` |
| `getBalance`, `getStudentSummary`, `isAchievementRegistered`, `getAchievement`, `verifyCredential`, `isRedemptionProcessed`, `getRedemption`, `isAuthorized` | view | read functions |

Security: custom errors with clear names, `onlyAdmin` / `onlyAuthorized` modifiers, a `nonReentrant` guard on state-changing functions (the contract makes no external calls, so checks-effects ordering already prevents reentrancy), no ERC-20 (points are not transferable).

## Main flows

### Award (organizer verifies)
1. `POST /participations/:id/approve` → service checks role, event assignment, `canVerify`, on-chain authorization.
2. `updateMany(where rewardStatus in [NOT_SUBMITTED, FAILED]) → PROCESSING` — an atomic claim that blocks double clicks and concurrent requests.
3. Credential row is prepared (id, issue date, hash). If the achievement is already on-chain (a previous attempt succeeded but the response was lost), the service reconciles instead of re-sending.
4. `BlockchainTransaction` row `PENDING` → tx sent → hash stored → `wait(1)` → `CONFIRMED` (or `FAILED` with a decoded contract error).
5. On success: participation `AWARDED`, badge issued, credential linked to the tx hash, balance cache refreshed, notification + activity log.
6. On failure: `FAILED` + `rewardError`; the organizer can **Retry reward**. If the confirmation times out, the tx stays `PENDING` and is reconciled at startup or with **Re-check pending**.

### Redemption
1. Reward must be active and in stock; one redemption per student at a time; the **on-chain** balance must cover the cost.
2. DB transaction: decrement stock with `updateMany(where quantity > 0)` + create `PENDING` redemption with a fresh `redemptionKey`.
3. Student wallet calls `redeemPoints(cost, key)`.
4. Confirmed → `COMPLETED`. Failed → `FAILED` and stock released. Never marked successful before confirmation.

### Verification
`GET /credentials/verify/:id` loads the credential, recomputes its hash from the stored fields and the holder's wallet, and calls `verifyCredential(hash)`. Status: `VERIFIED` (hash matches, registered, same wallet and achievement id), `REVOKED`, `INVALID` (unknown, or data altered), `UNAVAILABLE` (node offline).

## Backend structure

```
src/
  app.js            Express app: helmet, CORS, JSON, static /uploads, /api routes, errors
  server.js         DB + chain checks, pending-tx reconciliation, listen
  config/           env.js (validated env vars), prisma.js, contract.json (generated by deploy)
  routes/index.js   every route: auth → role guard → validator → controller
  middleware/       auth.js (JWT, RBAC), validate.js (zod), errorHandler.js, upload.js (multer), rateLimit.js
  controllers/      thin: read req, call service, send { success, data }
  services/         blockchain, user, participation, redemption, credential, event, catalog,
                    student, stats, reconcile, activity, settings
  validators/       zod schemas per area
  utils/            ApiError, asyncHandler, crypto (AES-GCM), hashing (ids + credential hash), serialize
```

## Frontend structure

- `context/AuthContext.jsx` — token in localStorage, current user, login/register/logout.
- `components/ProtectedRoute.jsx` — per-role route guard; users are redirected to their own dashboard.
- `layouts/DashboardLayout.jsx` — responsive sidebar (drawer on mobile), top bar with chain status, notifications and profile menu. Navigation is built per role.
- `hooks/useApi.js` — data loading with loading / error / reload states.
- Pages: `admin/*`, `organizer/*`, `student/*`, `shared/Profile`, `shared/EventDetail`, `public/VerifyCredential`.
- Design system: Tailwind theme (`navy`, `royal`, `violet`, `emerald`, `mist`), Bricolage Grotesque for headings and Figtree for text, `card` / `btn-*` / `input` component classes in `index.css`.

# Database design

PostgreSQL, managed with Prisma (`backend/prisma/schema.prisma`, migration in `backend/prisma/migrations/`). All primary keys are UUIDs; every main table has `createdAt` / `updatedAt`.

## Entity relationships

```
User (role ADMIN | ORGANIZER | STUDENT)
 ├─< EventOrganizer >── Event ──○ Badge
 ├─< Participation (student) >── Event
 │      ├──○ Credential (1:1)
 │      ├──○ StudentBadge (1:1)
 │      └─< BlockchainTransaction
 ├─< StudentBadge >── Badge
 ├─< Credential >──○ Badge
 ├─< Redemption >── Reward
 │      └─< BlockchainTransaction
 ├─< BlockchainTransaction (student / initiatedBy)
 ├─< Notification
 └─< ActivityLog
Setting (key/value)
```
`─<` one-to-many, `○` optional.

## Enums

| Enum | Values |
|---|---|
| `Role` | ADMIN, ORGANIZER, STUDENT |
| `EventCategory` | HACKATHON, WORKSHOP, TRAINING, COMPETITION, SEMINAR, OTHER |
| `EventStatus` | ACTIVE, ARCHIVED |
| `ParticipationStatus` | PENDING, VERIFIED, REJECTED |
| `RewardStatus` | NOT_SUBMITTED, PROCESSING, AWARDED, FAILED |
| `BadgeCategory` | PARTICIPATION, SKILL, ACHIEVEMENT, EXCELLENCE |
| `CredentialStatus` | VALID, REVOKED |
| `RedemptionStatus` | PENDING, COMPLETED, FAILED |
| `TransactionType` | AWARD, REDEEM, ACHIEVEMENT, REVOKE, ORGANIZER_AUTH, WALLET_FUNDING |
| `TransactionStatus` | PENDING, CONFIRMED, FAILED |

## Tables

### User
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| email | text | **unique** |
| passwordHash | text | bcrypt |
| firstName, lastName | text | index (lastName, firstName) |
| role | Role | index |
| studentNumber | text? | **unique** |
| department, bio, avatarUrl | text? | |
| walletAddress | text | **unique**; checksummed, validated with `ethers.isAddress` before saving |
| encryptedPrivateKey | text? | AES-256-GCM, development custodial wallet (null for the admin) |
| onChainAuthorized | bool | organizer authorized on the contract |
| canVerify | bool | organizer permission |
| pointsBalance | int | cache of the on-chain balance |
| isActive | bool | deactivated accounts cannot sign in |
| lastLoginAt, createdAt, updatedAt | timestamp | |

### Event
`id`, `title`, `description`, `category`, `imageUrl?`, `location?`, `startDate`, `endDate`, **`points`** (set by the admin only), `capacity?`, `status`, `badgeId?` → Badge (SET NULL), `createdById` → User. Index (status, startDate).

### EventOrganizer
Composite PK (`eventId`, `organizerId`); cascades on delete. Index on `organizerId`.

### Participation
| Column | Notes |
|---|---|
| studentId → User, eventId → Event | **unique (studentId, eventId)**: a student can never be rewarded twice for the same event |
| status | PENDING / VERIFIED / REJECTED |
| evidence, evidenceUrl | from the student |
| verificationNotes, verifiedById → User, verifiedAt | from the organizer/admin |
| rewardStatus, pointsAwarded, rewardError | reward processing state |
| achievementId | **unique**; the bytes32 id registered on-chain |
Indexes: (eventId, status), (status).

### Badge
`name` **unique**, `description`, `category`, `imageUrl?`, `icon`, `color`, `requirement`.

### StudentBadge
`studentId`, `badgeId`, `participationId?` (**unique**), `awardedAt`. **Unique (studentId, badgeId)**: an achievement/badge is never issued twice to the same student.

### Credential
| Column | Notes |
|---|---|
| credentialId | **unique** public id (`TRS-XXXXXXXX`) used in verification links |
| studentId → User, participationId? (**unique**) → Participation, badgeId? → Badge | |
| title, description, issuerName, issuedById → User, issueDate | |
| hash | **unique** keccak256 of the canonical payload, registered on-chain |
| achievementId | **unique** bytes32 id bound on-chain |
| txHash | set once the transaction is confirmed (credentials without it are not shown) |
| status, revokedAt, revokeReason | revocation |

### Reward
`name` **unique**, `description`, `imageUrl?`, `icon`, `pointsCost`, `quantity` (stock), `isActive`.

### Redemption
`studentId` → User (must exist), `rewardId` → Reward (RESTRICT: rewards with redemptions cannot be deleted, only deactivated), `pointsSpent` (copied from the reward at redemption time), `status`, **`redemptionKey` unique** (bytes32 sent to the contract), `txHash`, `failureReason`, `fulfilled`, `fulfilledAt`. Indexes (studentId, status), (rewardId).

### BlockchainTransaction
`txHash` **unique** (null until sent), `type`, `status`, `fromAddress`, `walletAddress` (student wallet), `studentId?`, `initiatedById?`, `points?`, `referenceId` (achievement id / redemption key / credential hash), `description`, `participationId?`, `redemptionId?`, `blockNumber`, `gasUsed`, `errorMessage`, `confirmedAt`. Indexes (studentId, createdAt), (type, status).

This table makes the **points history fully traceable**: every change of a balance corresponds to one CONFIRMED AWARD or REDEEM row whose hash can be checked on the node.

### Notification, ActivityLog, Setting
In-app notifications per user; a global activity feed for the admin dashboard; key/value system settings (university name, support email, self-registration, points label).

## Integrity rules summary

| Rule | Enforced by |
|---|---|
| Same event rewarded once per student | `UNIQUE(studentId, eventId)` + unique `achievementId` + contract `AchievementAlreadyRegistered` |
| Same badge once per student | `UNIQUE(studentId, badgeId)` |
| No double processing | atomic `updateMany … rewardStatus IN (NOT_SUBMITTED, FAILED)` claim |
| No duplicate / replayed redemption | unique `redemptionKey` + contract `RedemptionAlreadyProcessed` + one pending redemption per student |
| Redemption linked to existing student and reward | foreign keys (CASCADE / RESTRICT) |
| No overselling | `UPDATE … WHERE quantity > 0` inside the redemption transaction |
| Valid wallets | `ethers.isAddress` + unique `walletAddress` |

## Commands

```bash
npx prisma migrate deploy   # apply migrations
npx prisma generate         # generate the client
npm run seed                # demo data (requires the Hardhat node + deployed contract)
npx prisma studio           # browse data
npx prisma migrate dev --name <change>   # after editing schema.prisma
```

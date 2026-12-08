# Tokenized Reward & Credential System

A university platform that rewards students for taking part in hackathons, workshops, trainings, competitions and events. Students earn **points** and **badges**, receive **blockchain-verifiable credentials** (with QR codes), and **redeem points** for rewards.

- **Frontend**: React 18 + Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide icons
- **Backend**: Node.js + Express REST API, JWT auth, bcrypt password hashing, role-based access control
- **Database**: PostgreSQL + Prisma ORM
- **Blockchain**: Solidity smart contract `StudentRewardSystem.sol`, Hardhat local network, Ethers.js v6

There are three roles, each with its own dashboard: **Admin**, **Organizer** and **Student**.

Team: Serine Naas, Ibtihal Djezzar, Serine Boutiche, Hibatarrahmane Remmache.

---

## Quick start: run the project step by step

This is the short, complete path from a fresh computer to the running website. The commands are for **Windows PowerShell**; macOS/Linux differences are noted. The sections further down explain each step in more detail.

### Step 1: Install the tools (once)

| Tool | Download | Check it works |
|---|---|---|
| Node.js 20 or 22 LTS | <https://nodejs.org> | `node -v` |
| PostgreSQL 16 | <https://www.postgresql.org/download/windows/> | see step 4 |
| Git | <https://git-scm.com/download/win> | `git --version` |

When installing PostgreSQL, keep the defaults (port **5432**, user **postgres**) and **write down the password you choose**. At the end the installer opens **Stack Builder**: you don't need it, so click **Cancel**.

Open PowerShell normally, not "as Administrator", so it starts in your user folder.

### Step 2: Get the code

```powershell
git clone https://github.com/Serinenaas/Tokenized-Reward-credential-system.git
cd Tokenized-Reward-credential-system
dir
```

`dir` must show `backend`, `blockchain`, `frontend`, `docs` and `README.md`. **Every command below starts from this folder** (the "project folder").

### Step 3: Install the packages (once, a few minutes)

```powershell
npm run install:all
```

### Step 4: Create the two databases (once)

On Windows, `psql` is not on the PATH, so call it by its full path. Change `16` if you installed another version. Type your PostgreSQL password when asked; nothing shows while you type.

```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres -c "CREATE DATABASE reward_system;"
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres -c "CREATE DATABASE reward_system_test;"
```

Each line should print `CREATE DATABASE`. (macOS/Linux: `psql -U postgres -c "CREATE DATABASE reward_system;"`, and the same for `reward_system_test`.)

### Step 5: Create the configuration file (once)

```powershell
copy backend\.env.example backend\.env
notepad backend\.env
```

(macOS/Linux: `cp backend/.env.example backend/.env`.)

In Notepad, put your PostgreSQL password in the two database lines, in place of the second `postgres` (between `:` and `@`):

```
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/reward_system?schema=public"
TEST_DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/reward_system_test?schema=public"
```

If the password contains special characters, write them encoded in these two lines only: `@` → `%40`, `#` → `%23`, `%` → `%25`, `/` → `%2F`, `:` → `%3A`. Also replace `JWT_SECRET` and `WALLET_ENCRYPTION_SECRET` with any long random text. Save with **Ctrl + S**.

The backend only reads **`backend\.env`**, not a `.env` in the project folder.

### Step 6: Run it, with three PowerShell windows

Open three PowerShell windows and `cd` into the project folder in each one.

**Window 1: the local blockchain** (leave it running; it prints every transaction)

```powershell
cd blockchain
npx hardhat node
```

Wait for `Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/`.

**Window 2: deploy the contract, prepare the database, start the backend**

```powershell
cd blockchain
npm run deploy:local
cd ..\backend
npx prisma migrate deploy
npx prisma generate
npm run seed
npm run dev
```

What you should see:

- `deploy:local` ends with `StudentRewardSystem deployed at: 0x…`.
- `migrate deploy` ends with `All migrations have been successfully applied`.
- `seed` ends with `✅ Seed complete` and the demo accounts.
- `dev` shows `⛓️ Connected to chain 31337…` and `🚀 API running on http://localhost:5000/api`. Leave it running.

**Window 3: the website**

```powershell
cd frontend
npm run dev
```

### Step 7: Open the website

Go to **<http://localhost:5173>** and sign in. The login page has buttons that fill in each demo account:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo-university.edu` | `Admin123!` |
| Organizer | `organizer@demo-university.edu` | `Organizer123!` |
| Student | `student@demo-university.edu` | `Student123!` |

More accounts are listed in [Demo accounts](#7-demo-accounts). The green pill in the top bar shows the blockchain is connected.

### Every time after that

The local blockchain keeps its data in memory, so **each time you start window 1 again, the chain is empty**. Then:

1. Window 1: `cd blockchain`, then `npx hardhat node`
2. Window 2: `cd blockchain`, then `npm run deploy:local`, then `cd ..\backend`, `npm run seed`, `npm run dev`
3. Window 3: `cd frontend`, then `npm run dev`

You don't need to repeat steps 1 to 5, `migrate deploy` or `generate`.

### Run the tests

```powershell
cd blockchain
npx hardhat test        # 16 smart contract tests

cd ..\backend
npm test                # backend tests (uses reward_system_test and starts its own chain)
npm run e2e             # full "Sara" scenario against the running app (windows 1–3 must be running)
```

### Stop everything

Press **Ctrl + C** in each of the three windows.

### Common mistakes

| You see | Fix |
|---|---|
| `Cannot find path ...\backend\.env.example` or `Missing script: "seed"` | You are in the wrong folder. `cd` into the project folder first (step 2). |
| `npx` asks *Need to install the following packages: prisma@…* | Wrong folder: answer **n**, then `cd backend`. |
| `psql : The term 'psql' is not recognized` | Use the full path shown in step 4. |
| `P1000: Authentication failed` | The password in `backend\.env` doesn't match your PostgreSQL password (step 5). |
| `Request failed with status code 500` on login | The backend isn't running; look at window 2 for its error. |
| Login says *Invalid email or password* for the demo accounts | The seed didn't finish. Run `npm run seed` again in `backend` and read its last line. |
| `contract is not deployed` / red *Blockchain offline* pill | Window 1 was restarted: redeploy and re-seed (see *Every time after that*). |

More solutions are in [Troubleshooting](#9-troubleshooting).

---

## Contents

0. [Quick start: run the project step by step](#quick-start-run-the-project-step-by-step)
1. [How it works](#1-how-it-works)
2. [Prerequisites](#2-prerequisites)
3. [Installation](#3-installation)
4. [Blockchain setup](#4-blockchain-setup)
5. [Database setup](#5-database-setup)
6. [Running the application](#6-running-the-application)
7. [Demo accounts](#7-demo-accounts)
8. [Testing](#8-testing)
9. [Troubleshooting](#9-troubleshooting)
10. [Project structure](#10-project-structure)
11. [Package versions](#11-package-versions)
12. [Security notes](#12-security-notes)

Further documentation: [`docs/architecture.md`](docs/architecture.md), [`docs/api-documentation.md`](docs/api-documentation.md), [`docs/database-design.md`](docs/database-design.md), and a Postman collection in [`docs/postman_collection.json`](docs/postman_collection.json).

---

## 1. How it works

```
Student requests participation ──► Organizer verifies ──► Backend validates
        │                                                     │
        │                         Smart contract awardPoints() ◄┘  (signed by the organizer's wallet)
        │                         • adds points to the student's on-chain balance
        │                         • registers the achievement id (no duplicates possible)
        │                         • registers the credential hash
        ▼
Badge + credential issued in PostgreSQL ──► QR code / public /verify/:credentialId page
        │
Student redeems a reward ──► Smart contract redeemPoints() (signed by the student's wallet)
                             • checks the balance, deducts atomically, rejects replays
```

- **Points live on the blockchain.** The contract's balance is the authoritative one; the database keeps a cached copy for lists and sorting.
- **The database never trusts the client** for points or prices: event points are set by the admin, reward prices come from the database.
- **Every user gets a wallet** when the account is created. In this local development build those are *custodial* wallets: the backend stores each private key encrypted (AES-256-GCM) and signs on the user's behalf. Organizers sign awards with their own authorized wallet, and students sign their own redemptions.

  **How do these wallets compare with MetaMask?** Technically they are the same kind of wallet: a secp256k1 private key, an address derived from it, and standard ECDSA-signed Ethereum transactions, created with `ethers.Wallet.createRandom()`. The blockchain cannot tell who signed a transaction, and one of these keys imported into MetaMask shows the same address and balance. The difference is who holds the key and who approves:

  | | Our backend wallets | MetaMask |
  |---|---|---|
  | Private key held by | Our server, encrypted (AES-256-GCM) | The user, on their own device |
  | Transaction approved by | The server, automatically, after checking the user's login and role | The user, clicking **Confirm** in a pop-up |
  | Type | Custodial (like a bank holding the account) | Non-custodial (only the user controls it) |
  | Main risk | A server compromise could expose keys | A lost key cannot be recovered |

  In this prototype MetaMask is only used to view the local chain (Profile page → **Connect MetaMask to Hardhat**). Letting students sign their own redemptions in MetaMask is the planned next step.
- **No personal data on-chain**: only wallet addresses, opaque achievement identifiers (bytes32) and credential hashes.
- **Credential verification** recomputes the credential hash from the database record and checks it against the contract, so a credential edited in the database shows as **Invalid**, and a revoked one as **Revoked**.

---

## 2. Prerequisites

Install these once. The versions in brackets are what the project was built with; newer minor versions are fine.

| Tool | Why | How to install |
|---|---|---|
| **Node.js 20 LTS or 22 LTS** (built with 22) | runs everything | <https://nodejs.org> → download the LTS installer. Check with `node -v` (must be ≥ 18.18) and `npm -v`. |
| **PostgreSQL 14+** (built with 16) | database | Windows/macOS: <https://www.postgresql.org/download/> (the EDB installer includes pgAdmin). Remember the password you set for the `postgres` user. Ubuntu: `sudo apt install postgresql`. macOS with Homebrew: `brew install postgresql@16 && brew services start postgresql@16`. |
| **Git** | clone the project | <https://git-scm.com/downloads> |
| **MetaMask** (optional) | look at the local chain from your browser | Browser extension from <https://metamask.io>. Not required to use the app. |
| **Postman** (optional) | manual API testing | <https://www.postman.com/downloads/> |

You need an internet connection the first time you install packages and compile the contract (Hardhat downloads the Solidity compiler; Prisma downloads its database engine).

---

## 3. Installation

Open a terminal in the project folder (`tokenized-reward-system`).

```bash
# If you received the project as a zip, unzip it and cd into it.
# If it is on GitHub:
git clone <your-repository-url> tokenized-reward-system
cd tokenized-reward-system
```

Install the three sub-projects (one command does all three):

```bash
npm run install:all
```

…or one by one:

```bash
cd blockchain && npm install && cd ..
cd backend    && npm install && cd ..
cd frontend   && npm install && cd ..
```

### Configure environment variables

```bash
# macOS / Linux
cp backend/.env.example backend/.env
# Windows (Command Prompt / PowerShell)
copy backend\.env.example backend\.env
```

Open `backend/.env` and check:

| Variable | What to put |
|---|---|
| `DATABASE_URL` | `postgresql://postgres:YOUR_PASSWORD@localhost:5432/reward_system?schema=public` — replace `YOUR_PASSWORD` with your PostgreSQL password. |
| `TEST_DATABASE_URL` | same, but database `reward_system_test` (used and **wiped** by `npm test`). |
| `JWT_SECRET` | any long random string. Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `WALLET_ENCRYPTION_SECRET` | another long random string (encrypts the custodial wallet keys). |
| `ADMIN_PRIVATE_KEY` | leave the default — it is Hardhat's public account #0, valid only on the local chain. |

Everything else can stay as it is. The frontend needs no `.env` for local development (it proxies `/api` to the backend).

---

## 4. Blockchain setup

### 4.1 Start the local Hardhat network — **Terminal 1** (leave it running)

```bash
cd blockchain
npx hardhat node
```

You'll see `Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/` followed by 20 test accounts with 10 000 test ETH each. The first one (Account #0) is the admin/deployer.

### 4.2 Compile and deploy the contract — **Terminal 2**

```bash
cd blockchain
npx hardhat compile
npm run deploy:local
```

Output ends with:

```
Wrote contract address + ABI to backend/src/config/contract.json
StudentRewardSystem deployed at: 0x5FbDB2315678afecb367f032d93F642f64180aa3
```

### 4.3 Connect the backend to the contract

Nothing to do: the deploy script writes the address and ABI into `backend/src/config/contract.json`, which the backend reads automatically. (You can also set `CONTRACT_ADDRESS=` in `backend/.env`; it takes priority.) The backend reaches the node through `RPC_URL=http://127.0.0.1:8545` and `CHAIN_ID=31337`.

> **Important:** the Hardhat node keeps its state in memory. When you stop it (Ctrl+C) and start it again, the chain is empty: **re-deploy (4.2) and re-seed the database (5.2)**. On a fresh Hardhat node the first deployment always gets the same address, `0x5FbD…0aa3`.

### 4.4 (Optional) Look at the chain with MetaMask

1. In MetaMask: *Settings → Networks → Add network → Add a network manually*.
   Network name `Hardhat Local`, RPC URL `http://127.0.0.1:8545`, Chain ID `31337`, Currency symbol `ETH`.
   (Or click **Connect MetaMask to Hardhat** on any profile page of the app; it adds the network for you.)
2. *Import account* → paste the private key of Account #0 printed by `npx hardhat node`
   (`0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`). This is a public test key: never send real funds to it.
3. If MetaMask shows a "nonce too high" error after restarting the node: *Settings → Advanced → Clear activity tab data*.

MetaMask is only for looking around. The app does not need it: every user already has a wallet that the backend manages.

---

## 5. Database setup

### 5.1 Create the databases

With pgAdmin (right-click *Databases → Create → Database*) create `reward_system` and `reward_system_test`, or from a terminal:

```bash
psql -U postgres -c "CREATE DATABASE reward_system;"
psql -U postgres -c "CREATE DATABASE reward_system_test;"
```

### 5.2 Run the migrations and seed — **Terminal 2**

The Hardhat node must be running and the contract deployed (sections 4.1–4.2), because the seed performs **real blockchain transactions** to create the demo history.

```bash
cd backend
npx prisma migrate deploy     # creates all tables
npx prisma generate           # generates the Prisma client
npm run seed                  # demo users, events, badges, rewards + on-chain history
```

The seed prints the on-chain balances it created and the demo accounts. You can re-run `npm run seed` any time to reset the data (it deletes everything first).

Shortcut from the project root: `npm run db:setup` runs those three commands.

Want to look at the tables? `npx prisma studio` opens a browser UI at <http://localhost:5555>.

---

## 6. Running the application

You need **three terminals**:

| Terminal | Folder | Command | Result |
|---|---|---|---|
| 1 — Local blockchain | `blockchain` | `npx hardhat node` | JSON-RPC on `http://127.0.0.1:8545` |
| 2 — Backend API | `backend` | `npm run dev` | API on `http://localhost:5000/api` |
| 3 — Frontend | `frontend` | `npm run dev` | App on **http://localhost:5173** |

(From the project root you can also use `npm run chain`, `npm run backend` and `npm run frontend`.)

When the backend starts you should see:

```
⛓️  Connected to chain 31337, contract 0x5FbDB2315678afecb367f032d93F642f64180aa3, block #…
🚀 API running on http://localhost:5000/api  (frontend: http://localhost:5173)
```

**Open <http://localhost:5173>** in your browser and sign in with a demo account. The green pill in the top bar shows the chain id and latest block; it turns red if the blockchain is not reachable.

### First-time checklist (in order)

1. Terminal 1: `cd blockchain && npx hardhat node`
2. Terminal 2: `cd blockchain && npm run deploy:local`
3. Terminal 2: `cd ../backend && npx prisma migrate deploy && npx prisma generate && npm run seed`
4. Terminal 2: `npm run dev`
5. Terminal 3: `cd frontend && npm run dev`
6. Browser: <http://localhost:5173>

### Every time after that

Start the node (1), **re-deploy (2) and re-seed (`npm run seed`)** because the node starts empty, then start the backend (4) and frontend (5).

---

## 7. Demo accounts

Development-only accounts created by the seed. 

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo-university.edu` | `Admin123!` |
| Organizer | `organizer@demo-university.edu` | `Organizer123!` |
| Organizer | `organizer2@demo-university.edu` | `Organizer123!` |
| Student | `student@demo-university.edu` (Serine Naas) | `Student123!` |
| Students | `karim@` (Karim Mansouri), `ibtihal@` (Ibtihal Djezzar), `hibatarrahmane@` (Hibatarrahmane Remmache), `serine.boutiche@` (Serine Boutiche) + `demo-university.edu` | `Student123!` |

The login page has one-click buttons that fill in the Admin, Organizer and Student accounts.

What the seed creates:

- 6 events: **AI Hackathon** (150 pts), **Python Workshop** (100 pts), **Machine Learning Training** (120 pts), **Data Science Competition** (200 pts), Blockchain Fundamentals Workshop (80 pts), Cybersecurity Awareness Seminar (50 pts)
- 6 badges: Hackathon Participant, Workshop Completed, AI Explorer, Competition Winner, Python Learner, Data Science Contributor
- 4 rewards: **Free Workshop** (200), **Online Course** (300), **Training Session** (400), **Special Certificate** (500)
- Real on-chain history: 8 awarded participations, 2 redemptions, 1 manually awarded "Competition Winner" badge, and 4 pending requests for organizers to review.

---

## 8. Testing

### 8.1 Smart contract tests (Hardhat + Mocha/Chai)

```bash
cd blockchain
npx hardhat test
```

16 tests: role management, successful awarding, unauthorized awarding, self-awarding, duplicate achievements, reused credential hashes, input validation, successful redemption, insufficient balance, duplicate (replayed) redemption, achievement registration, credential verification and revocation.

### 8.2 Backend tests (Jest + Supertest)

Requirements: PostgreSQL running, `reward_system_test` created, `TEST_DATABASE_URL` set in `backend/.env`. **You do not need to start Hardhat**: the test setup starts its own node on port 8546, deploys a fresh contract and resets the test database.

```bash
cd backend
npm test
```

Covers: registration, login, invalid credentials, deactivated accounts, role permissions (RBAC), event creation and validation, organizer assignment checks, participation verification, on-chain point awarding, duplicate award prevention (API and contract), rejected requests, insufficient balance, reward redemption (250 → 50), replayed redemption, points history, credential verification (valid, unknown, tampered database record, revoked) and transaction details.

### 8.3 End-to-end scenario (the "Sara" scenario)

With all three services running and the database seeded:

```bash
cd backend
npm run e2e
```

It drives the running API through the full brief scenario and prints each step:

```
  ✅ 1. Sara registered and logged in (wallet 0x…)
  ✅ 2. Admin created "AI Hackathon (E2E …)" worth 150 points
  ✅ 3. Organizer confirmed Sara's participation
  ✅ 4. Smart contract awarded 150 points (on-chain balance: 150)
  ✅ 5. Sara received the "Hackathon Participant" badge
  ✅ 6. Digital credential TRS-… issued (tx 0x…)
  ✅ 7. Sara completed the Python Workshop (100 points)
  ✅ 8. Sara's balance is now 250 points
  ✅ 9. Sara redeemed "Free Workshop" for 200 points
  ✅ 10. Sara's balance is now 50 points
  ✅ 11. Blockchain transactions recorded: +150, +100, -200
  ✅ 12. Public verification page confirms the credential is VERIFIED
```

At the end it prints Sara's login and the verification URL so you can look at everything in the browser.

### 8.4 Test the full application manually

1. **Student** — register a new account at <http://localhost:5173/register> ("Sara"). On *Events*, click **Request participation** on *AI Hackathon* and on *Python Workshop*.
2. **Admin** — in another browser (or a private window) sign in as admin. *Events → New event* to create your own event; *Organizers* to assign it.
3. **Organizer** — sign in as `organizer@demo-university.edu`. *Participants → Pending* → **Verify** Sara's requests (keep "Submit for reward processing now" ticked). The toast confirms the on-chain award.
4. **Student** — refresh: the balance (read live from the contract) is 250, the badge is unlocked, and *Credentials* shows a QR code.
5. **Student** — *Rewards store* → **Redeem** *Free Workshop* (200). The balance drops to 50. Rewards you can't afford show how many points are missing.
6. **Anyone** — open the credential's verification link (or scan the QR code with a phone on the same network, replacing `localhost` by your computer's IP) → **Verified credential**.
7. **Admin** — *Blockchain* lists every transaction; *Details* shows the receipt and decoded contract events. *Credentials* → **Revoke** one, then reload its verification page → **Revoked**.

### 8.5 Test the API with Postman

1. Postman → *Import* → `docs/postman_collection.json`.
2. Run **Auth / Login as admin**, **Login as organizer** and **Login as student**. Test scripts store the tokens in collection variables automatically.
3. Run the other requests. `{{baseUrl}}` is `http://localhost:5000/api`. IDs (event, participation, reward, credential) are captured by the test scripts as you go; see the description of each request.

The full endpoint reference is in [`docs/api-documentation.md`](docs/api-documentation.md).

### 8.6 Verify blockchain transactions yourself

- In the app: *Admin → Blockchain → Details* reads the receipt straight from the node.
- With the Hardhat console:

  ```bash
  cd blockchain
  npx hardhat console --network localhost
  > const c = await ethers.getContractAt("StudentRewardSystem", "0x5FbDB2315678afecb367f032d93F642f64180aa3")
  > await c.getBalance("0x…student wallet…")        // shown on the student's Profile page
  > await c.totalPointsAwarded()
  > await ethers.provider.getTransactionReceipt("0x…tx hash…")
  ```

- Terminal 1 (the node) logs every transaction with its hash, gas and block.

---

## 9. Troubleshooting

| Problem | Cause and fix |
|---|---|
| `Cannot connect to PostgreSQL` / `P1001: Can't reach database server` | PostgreSQL isn't running, or `DATABASE_URL` is wrong. Start the service (Windows: *Services → postgresql-x64-16 → Start*; macOS: `brew services start postgresql@16`; Linux: `sudo service postgresql start`). Check the password and port (default 5432) in `DATABASE_URL`. |
| `P1000: Authentication failed` | Wrong user/password in `DATABASE_URL`. Special characters in the password must be URL-encoded (`@` → `%40`, `#` → `%23`). |
| `Database "reward_system" does not exist` | Create it (section 5.1). |
| `Missing required environment variable …` | `backend/.env` is missing or incomplete. Copy it from `backend/.env.example`. |
| `@prisma/client did not initialize yet` | Run `npx prisma generate` in `backend`. |
| `Port 5000 / 5173 / 8545 is already in use` (`EADDRINUSE`) | Another process uses the port (on macOS, AirPlay Receiver uses 5000). Stop it, or change ports: backend `PORT=5001` in `backend/.env` **and** start the frontend with `VITE_BACKEND_URL=http://localhost:5001 npm run dev`; Hardhat `npx hardhat node --port 8555` and `RPC_URL=http://127.0.0.1:8555`. Find the process: `lsof -i :5000` (macOS/Linux) or `netstat -ano \| findstr :5000` (Windows). |
| Red "Blockchain offline" pill, or `Blockchain node is not reachable at http://127.0.0.1:8545` | Terminal 1 isn't running `npx hardhat node`. |
| `StudentRewardSystem contract is not deployed on the current node` | You restarted Hardhat. Run `npm run deploy:local` in `blockchain`, then `npm run seed` in `backend`, then restart the backend. |
| Seed fails with `Could not fund wallet` or `NotAuthorized` | Same cause: node restarted without redeploying. Redeploy, then re-seed. |
| `Error HH502: Couldn't download compiler version list` during compile | No internet access to `binaries.soliditylang.org`. Use the bundled JavaScript compiler: `USE_SOLCJS=true npx hardhat compile` (Windows PowerShell: `$env:USE_SOLCJS="true"; npx hardhat compile`). Use the same variable for `npx hardhat node` and `npx hardhat test`. |
| `HH8` / `Cannot find module 'hardhat'` | Run `npm install` inside `blockchain`. |
| Deployment works but the backend still uses an old address | Remove `CONTRACT_ADDRESS` from `backend/.env` (or update it), then restart the backend. |
| Frontend shows "Cannot reach the server. Is the backend running on port 5000?" | Start the backend (Terminal 2) and check its terminal for errors. If you changed the backend port, set `VITE_BACKEND_URL` as above. |
| `Origin … is not allowed by CORS` | Only matters if you open the frontend from another address: add it to `CORS_ORIGINS` in `backend/.env`. |
| `Too many authentication attempts` | The login rate limit (20 per 15 min). Wait, or raise `AUTH_RATE_LIMIT` in `backend/.env`. |
| Backend tests: `TEST_DATABASE_URL must be different from DATABASE_URL` | Point `TEST_DATABASE_URL` at `reward_system_test`. |
| Backend tests: `Hardhat node did not start` | Port 8546 is busy, or `blockchain/node_modules` isn't installed. |
| MetaMask "nonce too high" | You restarted Hardhat. MetaMask → Settings → Advanced → Clear activity tab data. |
| A reward shows **Failed** / a redemption is stuck as **Pending** | The node was stopped mid-transaction. Admin → Blockchain → **Re-check pending** (or restart the backend: it reconciles pending transactions at startup). Failed rewards can be retried with **Retry reward** in the organizer's Participants page. |

---

## 10. Project structure

```
tokenized-reward-system/
├── blockchain/                    Hardhat project
│   ├── contracts/StudentRewardSystem.sol
│   ├── scripts/deploy.js          deploys + writes backend/src/config/contract.json
│   ├── test/StudentRewardSystem.test.js
│   └── hardhat.config.js
├── backend/                       Express REST API
│   ├── prisma/
│   │   ├── schema.prisma          13 models, enums, constraints, indexes
│   │   ├── migrations/            SQL migration
│   │   └── seed.js                demo data with real on-chain transactions
│   ├── src/
│   │   ├── config/                env, Prisma client, contract.json (generated)
│   │   ├── controllers/           thin HTTP handlers
│   │   ├── routes/index.js        every route with its role guard and validator
│   │   ├── middleware/            auth (JWT + RBAC), validation, errors, uploads, rate limit
│   │   ├── services/              business logic + blockchain.service.js (the only contract gateway)
│   │   ├── validators/            zod request schemas
│   │   └── utils/                 hashing (achievement ids, credential hash), encryption
│   ├── scripts/e2e-sara.js        end-to-end scenario
│   └── tests/                     Jest + Supertest
├── frontend/                      React + Vite + Tailwind
│   └── src/
│       ├── pages/admin|organizer|student|shared|auth|public
│       ├── components/            UI kit, badge medal, event cover, uploads, route guard
│       ├── layouts/DashboardLayout.jsx
│       ├── context/AuthContext.jsx
│       ├── hooks/useApi.js
│       ├── services/api.js        Axios instance
│       └── utils/format.js
├── docs/                          architecture, API reference, database design, Postman collection
├── .env.example                   copy to backend/.env
└── README.md
```

---

## 11. Package versions

| Area | Package | Version |
|---|---|---|
| Blockchain | hardhat | 2.22.17 |
| | @nomicfoundation/hardhat-ethers | 3.0.8 |
| | @nomicfoundation/hardhat-chai-matchers | 2.0.8 |
| | ethers | 6.13.4 |
| | Solidity compiler | 0.8.24 (optimizer 200 runs) |
| | chai | 4.5.0 |
| Backend | express | 4.21.2 |
| | prisma / @prisma/client | 5.22.0 |
| | jsonwebtoken | 9.0.2 |
| | bcryptjs | 2.4.3 |
| | zod | 3.24.1 |
| | helmet / cors / express-rate-limit | 8.0.0 / 2.8.5 / 7.5.0 |
| | multer | 1.4.5-lts.1 |
| | jest / supertest | 29.7.0 / 7.0.0 |
| Frontend | react / react-dom | 18.3.1 |
| | vite / @vitejs/plugin-react | 5.4.11 / 4.3.4 |
| | tailwindcss | 3.4.17 |
| | react-router-dom | 6.28.0 |
| | axios | 1.7.9 |
| | recharts | 2.15.0 |
| | lucide-react | 0.468.0 |
| | qrcode.react | 4.2.0 |
| | react-hot-toast | 2.4.1 |

`bcryptjs` is the pure-JavaScript implementation of bcrypt (same algorithm and hash format). It's used instead of the native `bcrypt` package so `npm install` works on Windows without C++ build tools.

---

## 12. Security notes

- Passwords are hashed with bcrypt (10 rounds); JWTs expire after 7 days; login and registration are rate-limited.
- Every route is protected by JWT authentication and a role check (`routes/index.js`). Organizers can only act on events assigned to them; the contract itself rejects awards from wallets that aren't authorized.
- Request bodies are validated and stripped with zod, so values like `points`, `role` or `pointsCost` sent by a client are ignored.
- Prisma uses parameterised queries (no SQL injection), Helmet sets security headers, CORS only allows the configured frontend.
- Public verification pages show only the holder's first name and last initial.
- **Development key management only.** `ADMIN_PRIVATE_KEY` is Hardhat's public test key and user wallets are custodial keys encrypted with `WALLET_ENCRYPTION_SECRET`. This is acceptable on a local Hardhat network and **is not a production key-management solution**. For production, use an HSM / cloud KMS signer or a wallet-as-a-service provider, or let users sign with their own wallets (e.g. MetaMask), and never store keys in `.env` files.
- Never commit `.env` files or private keys (they are in `.gitignore`).

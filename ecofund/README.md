# 🌿 EcoFund — Environmental Crowdfunding DApp

A fully on-chain crowdfunding platform for environmental campaigns.  
Smart contract on Ethereum/EVM · MetaMask wallet · ethers.js v6 frontend

---

## Features

| Feature | Description |
|---|---|
| Create campaigns | Title, goal, duration, category, location, impact milestone |
| Donate | Send ETH with an optional message; MetaMask pop-up signs the tx |
| Spend funds | Creator sends raised ETH to any address with a recorded purpose |
| Close & refund | Unspent funds auto-refunded to donors proportionally on-chain |
| Reports | Platform stats, category breakdown, per-campaign summary table |
| My Donations | Your donation history, share %, and refund amounts |
| Full tx ledger | Every campaign, donation, spend, and refund is a blockchain event |

---

## Quick Start (Local Development)

### 1 — Prerequisites

```bash
node --version   # need v18+
npm  --version   # need v9+
```

Install MetaMask browser extension: https://metamask.io

### 2 — Install dependencies

```bash
cd ecofund
npm install
```

### 3 — Compile the contract

```bash
npm run compile
```

### 4 — Start a local Hardhat blockchain

Open a terminal and leave it running:

```bash
npm run node
```

This prints 20 test accounts with 10,000 ETH each.  
Copy one of the private keys for the next step.

### 5 — Add Hardhat network to MetaMask

1. Open MetaMask → Networks → Add network manually
2. Network name: `Hardhat`
3. RPC URL: `http://127.0.0.1:8545`
4. Chain ID: `31337`
5. Currency: `ETH`

Then import a test account using one of the private keys printed by `npm run node`.

### 6 — Deploy the contract

In a **second** terminal:

```bash
npm run deploy:local
```

This writes `frontend/deployment.json` with the contract address automatically.

### 7 — Open the frontend

Open `frontend/index.html` directly in your browser (no server needed — just double-click it).

Connect MetaMask to your Hardhat account and start creating campaigns!

---

## Deploying to Testnet (Sepolia)

### 1 — Get test ETH

Visit https://sepoliafaucet.com and request test ETH to your wallet.

### 2 — Get an RPC URL

Sign up at https://alchemy.com (free tier) and create an Ethereum Sepolia app.

### 3 — Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

```
PRIVATE_KEY=<your_wallet_private_key>
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/<your_key>
```

### 4 — Deploy

```bash
npm run deploy:sepolia
```

### 5 — Verify on Etherscan (optional)

```bash
ETHERSCAN_API_KEY=<key> npx hardhat verify --network sepolia <CONTRACT_ADDRESS>
```

---

## Project Structure

```
ecofund/
├── contracts/
│   └── EcoFund.sol          ← Solidity smart contract
├── scripts/
│   └── deploy.js            ← Hardhat deploy script
├── test/
│   └── EcoFund.test.js      ← Mocha/Chai test suite
├── frontend/
│   ├── index.html           ← Full DApp frontend (single file)
│   ├── EcoFund.abi.json     ← Contract ABI
│   └── deployment.json      ← Written by deploy.js
├── hardhat.config.js
├── .env.example
└── package.json
```

---

## Running Tests

```bash
npm test
```

Tests cover: campaign creation, donations, spend controls, close + proportional refunds,
edge cases (double-close, over-spend, non-creator actions, deadline enforcement).

---

## Smart Contract Functions

| Function | Who | Description |
|---|---|---|
| `createCampaign(...)` | Anyone | Create a new campaign |
| `donate(id, message)` | Anyone | Donate ETH to a campaign |
| `spendFunds(id, recipient, amount, purpose)` | Creator only | Send raised ETH out |
| `closeCampaign(id)` | Creator (early) or Anyone (after deadline) | Close and trigger refunds |
| `getCampaign(id)` | Read | Full campaign data |
| `getCampaigns(from, count)` | Read | Paginated list |
| `getCampaignSpends(id)` | Read | All spend records |
| `getCampaignMessages(id)` | Read | All donor messages |
| `getDonors(id)` | Read | All donor addresses |
| `getDonation(id, donor)` | Read | A donor's contribution amount |

---

## Security Notes

- This contract has **not been audited**. Do not deploy to mainnet with real funds without a professional audit.
- The proportional refund loop iterates over all donors — keep donor lists small (< 500) or implement a pull-refund pattern for production.
- Reentrancy is mitigated by state updates before external calls.

---

## License

MIT

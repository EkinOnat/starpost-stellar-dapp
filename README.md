# StarPost ✦

StarPost turns a Stellar Testnet XLM payment into a cosmic postcard. Connect a Freighter wallet, fund an unfunded Testnet account, choose a recipient and amount, add a short on-chain memo, and receive a unique constellation generated from the confirmed transaction hash.

This project was created for **Level 1 — White Belt** of the Rise In Stellar Journey.

## Live application

**[Open StarPost](https://starpost-ekin.ekinonat10.chatgpt.site)**

> StarPost uses Stellar Testnet only. No real XLM is used.

## Reviewer quick links

- **Public repository:** [github.com/EkinOnat/starpost-stellar-dapp](https://github.com/EkinOnat/starpost-stellar-dapp)
- **Live demo:** [starpost-ekin.ekinonat10.chatgpt.site](https://starpost-ekin.ekinonat10.chatgpt.site)
- **Successful Testnet transaction:** [`c968c65f…1e33d2f`](https://stellar.expert/explorer/testnet/tx/c968c65f7b981f774223e221dac2652727bb8cd66d1ec33c6ae3aa8061e33d2f)
- **Implementation:** [`app/page.tsx`](app/page.tsx)

## Features

- Connect and disconnect a Freighter wallet
- Detect and block non-Testnet networks
- Fetch and clearly display the native XLM balance from Horizon
- Fund an eligible Testnet account with Friendbot
- Validate Stellar recipient addresses, amounts, balances, and memo byte length
- Build a native XLM payment with the Stellar SDK
- Ask Freighter to sign without exposing the user's secret key
- Submit the signed transaction to Stellar Testnet
- Show signing, submitting, success, and failure states
- Display and copy the confirmed transaction hash
- Open the transaction in Stellar Expert
- Refresh the wallet balance after funding or payment
- Generate a deterministic cosmic postcard from the transaction hash
- Responsive and keyboard-accessible interface

## Level 1 requirement coverage

| Requirement | Implementation |
| --- | --- |
| Freighter wallet | Uses `@stellar/freighter-api` for access, network checks, and signing |
| Stellar Testnet | Verifies the Freighter network passphrase before enabling a payment |
| Connect / disconnect | Dedicated wallet controls with cleared local app state on disconnect |
| XLM balance | Loads the account from Horizon and displays its native balance |
| Fund wallet | Integrated Friendbot action for eligible unfunded Testnet accounts |
| Send XLM | Builds, signs, and submits a native payment operation |
| User feedback | Separate waiting-for-signature, submitting, confirmed, and error views |
| Transaction proof | Shows the full hash, copy action, and Testnet explorer link |
| Error handling | Covers missing Freighter, wrong network, invalid form data, missing accounts, rejected signatures, insufficient balance, and network errors |

## Level 1 submission checklist

- [x] React and TypeScript frontend
- [x] Freighter wallet connection and disconnect
- [x] Stellar Testnet network verification
- [x] Connected wallet address and native XLM balance displayed
- [x] Friendbot funding for eligible Testnet accounts
- [x] Native XLM payment built with the Stellar SDK
- [x] Transaction signed by Freighter without exposing a secret key
- [x] Waiting, signing, submitting, success, and failure feedback visible
- [x] Missing wallet, wrong network, rejected signature, invalid input, insufficient balance, and network errors handled
- [x] Confirmed transaction hash displayed with a Stellar Explorer link
- [x] Successful Testnet transaction included as verifiable proof
- [x] Wallet-connected screenshot included
- [x] Successful-transaction screenshot included
- [x] Public GitHub repository with more than two meaningful commits
- [x] README includes prerequisites, installation, usage, security notes, and project structure
- [x] Live deployed application linked

## Screenshots

### Wallet connected and balance displayed

![Freighter wallet connected on Stellar Testnet with the XLM balance displayed](docs/screenshots/wallet-connected.png)

### Successful Testnet transaction

![StarPost showing the confirmed 1 XLM Testnet payment and transaction result](docs/screenshots/transaction-success.png)

## Verified Testnet transaction

- **Status:** Successful
- **Amount:** 1 XLM
- **Memo:** `Thank you: A little light`
- **Transaction hash:** [`c968c65f7b981f774223e221dac2652727bb8cd66d1ec33c6ae3aa8061e33d2f`](https://stellar.expert/explorer/testnet/tx/c968c65f7b981f774223e221dac2652727bb8cd66d1ec33c6ae3aa8061e33d2f)

## Technology

- React 19 and TypeScript
- Next.js-compatible vinext runtime
- Tailwind CSS 4 plus product-specific CSS
- `@stellar/stellar-sdk`
- `@stellar/freighter-api`
- Stellar Horizon Testnet
- Stellar Friendbot

## Run locally

### Prerequisites

- Node.js 22.13 or newer
- npm
- The [Freighter browser extension](https://www.freighter.app/)

### Installation

```bash
git clone https://github.com/EkinOnat/starpost-stellar-dapp.git
cd starpost-stellar-dapp
npm install
npm run dev
```

Open the local URL printed in the terminal, install or unlock Freighter, and select **Testnet** in Freighter's network selector.

## Send a Testnet postcard

1. Select Testnet in Freighter.
2. Open StarPost and choose **Connect Freighter**.
3. Approve the connection request.
4. If the account is unfunded, choose **Fund with Friendbot**.
5. Enter an existing, funded Testnet `G...` recipient address.
6. Choose an XLM amount and keep enough balance for Stellar reserves and fees.
7. Add a short note. The occasion and note together must fit in the Stellar 28-byte text memo limit.
8. Review the payment and approve it in Freighter.
9. Copy the confirmed hash or open it in Stellar Expert.

## Useful scripts

```bash
npm run dev      # Start the local development server
npm run build    # Create the production build
npm run lint     # Run code-quality checks
npm test         # Build and run rendered-output checks
```

## How the transaction works

1. StarPost loads the connected source account from Horizon.
2. It verifies that the destination exists on Testnet.
3. It constructs an `Operation.payment` using the native XLM asset and `Networks.TESTNET`.
4. The optional postcard copy is stored as a `Memo.text` value.
5. Freighter receives the transaction XDR and asks the user to sign.
6. StarPost submits the signed XDR to Horizon.
7. Horizon returns the transaction hash, and StarPost refreshes the balance and creates the receipt constellation.

## Security notes

- StarPost never asks for, stores, or transmits a Stellar secret key.
- Signing happens inside Freighter.
- Transactions are blocked when Freighter is not using Testnet.
- This educational application is not intended for Mainnet payments.

## Project structure

```text
app/
├── globals.css        # Responsive StarPost design system
├── layout.tsx         # Metadata and social preview configuration
└── page.tsx           # Wallet, balance, funding, payment, and receipt experience
public/
├── favicon.svg
└── og.png             # Custom social-sharing card
tests/
└── rendered-html.test.mjs
```

## Author

Built by [Ekin Onat](https://github.com/EkinOnat).

## License

Released under the [MIT License](LICENSE).

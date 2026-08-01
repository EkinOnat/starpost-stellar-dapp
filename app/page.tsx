"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  getNetworkDetails,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";
import {
  Asset,
  BASE_FEE,
  Horizon,
  Memo,
  Networks,
  Operation,
  StrKey,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

const HORIZON_URL = "https://horizon-testnet.stellar.org";
const FRIENDBOT_URL = "https://friendbot.stellar.org";
const EXPLORER_URL = "https://stellar.expert/explorer/testnet/tx";
const server = new Horizon.Server(HORIZON_URL);

type TransactionPhase =
  | "idle"
  | "signing"
  | "submitting"
  | "success"
  | "error";

type Star = {
  x: number;
  y: number;
  size: number;
  glow: boolean;
};

const OCCASIONS = ["Thank you", "Good luck", "Coffee", "You did it"];

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-6)}`;
}

function friendlyError(error: unknown) {
  if (error instanceof Error) {
    if (/Failed to fetch/i.test(error.message)) {
      return "The Stellar network could not be reached. Check your connection and try again.";
    }
    return error.message;
  }

  if (typeof error === "object" && error !== null) {
    const candidate = error as {
      message?: string;
      response?: {
        data?: {
          extras?: { result_codes?: { transaction?: string; operations?: string[] } };
          detail?: string;
        };
      };
    };
    const resultCodes = candidate.response?.data?.extras?.result_codes;
    if (resultCodes?.transaction === "tx_insufficient_balance") {
      return "Your spendable balance is too low. Leave enough XLM for Stellar's minimum reserve and fee.";
    }
    if (resultCodes?.operations?.includes("op_underfunded")) {
      return "This payment would leave too little XLM in your wallet. Try a smaller amount.";
    }
    return candidate.response?.data?.detail || candidate.message || "Something unexpected happened.";
  }

  return "Something unexpected happened.";
}

function createConstellation(seed: string): Star[] {
  const source = seed || "STARPOSTTESTNETSTELLAR";
  return Array.from({ length: 16 }, (_, index) => {
    const first = source.charCodeAt(index % source.length);
    const second = source.charCodeAt((index * 5 + 3) % source.length);
    return {
      x: 8 + ((first * 19 + index * 11) % 84),
      y: 12 + ((second * 13 + index * 17) % 70),
      size: 3 + ((first + second) % 6),
      glow: index % 4 === 0,
    };
  });
}

function Constellation({ seed }: { seed: string }) {
  const stars = useMemo(() => createConstellation(seed), [seed]);

  return (
    <div className="constellation" aria-hidden="true">
      {stars.slice(0, 10).map((star, index) => {
        const next = stars[index + 1];
        if (!next) return null;
        const dx = next.x - star.x;
        const dy = next.y - star.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * (180 / Math.PI);
        return (
          <span
            className="star-line"
            key={`line-${index}`}
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${distance}%`,
              transform: `rotate(${angle}deg)`,
            }}
          />
        );
      })}
      {stars.map((star, index) => (
        <span
          className={`star-dot${star.glow ? " star-dot--glow" : ""}`}
          key={`star-${index}`}
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: star.size,
            height: star.size,
          }}
        />
      ))}
    </div>
  );
}

export default function Home() {
  const [address, setAddress] = useState<string | null>(null);
  const [network, setNetwork] = useState<string | null>(null);
  const [isTestnet, setIsTestnet] = useState(false);
  const [balance, setBalance] = useState<string | null>(null);
  const [accountFunded, setAccountFunded] = useState<boolean | null>(null);
  const [walletBusy, setWalletBusy] = useState(false);
  const [balanceBusy, setBalanceBusy] = useState(false);
  const [fundingBusy, setFundingBusy] = useState(false);
  const [walletError, setWalletError] = useState("");

  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("5");
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [message, setMessage] = useState("A little light");
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [transactionPhase, setTransactionPhase] = useState<TransactionPhase>("idle");
  const [transactionHash, setTransactionHash] = useState("");
  const [transactionError, setTransactionError] = useState("");
  const [copied, setCopied] = useState<"address" | "hash" | null>(null);

  const memoText = `${occasion}: ${message}`.trim();
  const memoBytes = new TextEncoder().encode(memoText).length;
  const validRecipient = StrKey.isValidEd25519PublicKey(recipient.trim());
  const validAmount = /^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(amount) && Number(amount) > 0;
  const availableBalance = Number(balance || 0);
  const amountWithinBalance = validAmount && Number(amount) < availableBalance;
  const formReady =
    Boolean(address) &&
    isTestnet &&
    accountFunded === true &&
    validRecipient &&
    validAmount &&
    amountWithinBalance &&
    memoBytes <= 28 &&
    transactionPhase !== "signing" &&
    transactionPhase !== "submitting";

  const constellationSeed = transactionHash || `${recipient}${amount}${message}`;

  async function loadBalance(publicKey: string) {
    setBalanceBusy(true);
    setWalletError("");
    try {
      const account = await server.loadAccount(publicKey);
      const nativeBalance = account.balances.find(
        (item) => item.asset_type === "native",
      );
      setBalance(nativeBalance?.balance ?? "0");
      setAccountFunded(true);
    } catch (error) {
      const responseStatus = (
        error as { response?: { status?: number } }
      )?.response?.status;
      if (responseStatus === 404) {
        setBalance(null);
        setAccountFunded(false);
      } else {
        setWalletError(friendlyError(error));
      }
    } finally {
      setBalanceBusy(false);
    }
  }

  async function connectWallet() {
    setWalletBusy(true);
    setWalletError("");
    try {
      const connection = await isConnected();
      if (connection.error || !connection.isConnected) {
        throw new Error(
          "Freighter was not found. Install the browser extension, unlock it, and try again.",
        );
      }

      const access = await requestAccess();
      if (access.error || !access.address) {
        throw new Error(access.error?.message || "Wallet connection was cancelled.");
      }

      const details = await getNetworkDetails();
      if (details.error) {
        throw new Error(details.error.message);
      }

      const onTestnet = details.networkPassphrase === Networks.TESTNET;
      setAddress(access.address);
      setNetwork(details.network || "Unknown network");
      setIsTestnet(onTestnet);
      setTransactionPhase("idle");
      setTransactionHash("");
      await loadBalance(access.address);
    } catch (error) {
      setWalletError(friendlyError(error));
    } finally {
      setWalletBusy(false);
    }
  }

  function disconnectWallet() {
    setAddress(null);
    setNetwork(null);
    setIsTestnet(false);
    setBalance(null);
    setAccountFunded(null);
    setWalletError("");
    setTransactionPhase("idle");
    setTransactionHash("");
    setTransactionError("");
    setShowConfirmation(false);
  }

  async function fundWallet() {
    if (!address) return;
    setFundingBusy(true);
    setWalletError("");
    try {
      const response = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(address)}`);
      if (!response.ok) {
        const responseText = await response.text();
        throw new Error(
          responseText.includes("already")
            ? "This account has already received Friendbot funding. Refresh the balance instead."
            : "Friendbot could not fund this account right now. Please try again shortly.",
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await loadBalance(address);
    } catch (error) {
      setWalletError(friendlyError(error));
    } finally {
      setFundingBusy(false);
    }
  }

  async function copyText(value: string, type: "address" | "hash") {
    await navigator.clipboard.writeText(value);
    setCopied(type);
    window.setTimeout(() => setCopied(null), 1600);
  }

  function requestConfirmation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTransactionError("");
    if (formReady) setShowConfirmation(true);
  }

  async function sendPostcard() {
    if (!address || !formReady) return;
    setShowConfirmation(false);
    setTransactionHash("");
    setTransactionError("");
    setTransactionPhase("signing");

    try {
      const details = await getNetworkDetails();
      if (details.error || details.networkPassphrase !== Networks.TESTNET) {
        setIsTestnet(false);
        throw new Error("Freighter is no longer on Testnet. Switch networks and reconnect.");
      }

      const sourceAccount = await server.loadAccount(address);
      try {
        await server.loadAccount(recipient.trim());
      } catch {
        throw new Error(
          "The recipient does not exist on Testnet yet. Fund that address with Friendbot first.",
        );
      }

      const builder = new TransactionBuilder(sourceAccount, {
        fee: BASE_FEE,
        networkPassphrase: Networks.TESTNET,
      }).addOperation(
        Operation.payment({
          destination: recipient.trim(),
          asset: Asset.native(),
          amount,
        }),
      );

      if (memoText) builder.addMemo(Memo.text(memoText));
      const transaction = builder.setTimeout(180).build();
      const signed = await signTransaction(transaction.toXDR(), {
        networkPassphrase: Networks.TESTNET,
        address,
      });

      if (signed.error || !signed.signedTxXdr) {
        throw new Error(signed.error?.message || "Transaction signing was cancelled.");
      }

      setTransactionPhase("submitting");
      const signedTransaction = TransactionBuilder.fromXDR(
        signed.signedTxXdr,
        Networks.TESTNET,
      );
      const result = await server.submitTransaction(signedTransaction);
      setTransactionHash(result.hash);
      setTransactionPhase("success");
      await loadBalance(address);
    } catch (error) {
      setTransactionError(friendlyError(error));
      setTransactionPhase("error");
    }
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="StarPost home">
          <span className="brand-mark">✦</span>
          <span>StarPost</span>
        </a>
        <div className="header-actions">
          <span className="network-pill"><i /> Stellar Testnet</span>
          {address ? (
            <button className="text-button" onClick={disconnectWallet} type="button">
              Disconnect
            </button>
          ) : (
            <button
              className="connect-button"
              disabled={walletBusy}
              onClick={connectWallet}
              type="button"
            >
              {walletBusy ? "Connecting…" : "Connect Freighter"}
            </button>
          )}
        </div>
      </header>

      <section className="hero" id="top">
        <div className="eyebrow"><span>01</span> A tiny payment with a little more meaning</div>
        <h1>Send a little <em>light.</em></h1>
        <p>
          Turn a Testnet XLM payment into a one-of-a-kind cosmic postcard,
          signed by your wallet and written into the stars.
        </p>
        {!address && (
          <button className="hero-connect" disabled={walletBusy} onClick={connectWallet} type="button">
            <span>{walletBusy ? "Opening Freighter…" : "Create your first StarPost"}</span>
            <b>↗</b>
          </button>
        )}
        {walletError && !address && <div className="inline-alert error-alert" role="alert">{walletError}</div>}
      </section>

      <section className="workspace-section" id="studio">
        <div className="section-label">
          <span>THE POSTCARD STUDIO</span>
          <span>{address ? "WALLET CONNECTED" : "CONNECT TO BEGIN"}</span>
        </div>

        <div className="wallet-strip">
          <div className="wallet-identity">
            <span className={`wallet-indicator${address ? " connected" : ""}`}>{address ? "✓" : "○"}</span>
            <div>
              <small>YOUR FREIGHTER WALLET</small>
              {address ? (
                <button className="address-copy" onClick={() => copyText(address, "address")} type="button">
                  {shortAddress(address)} <span>{copied === "address" ? "Copied" : "Copy"}</span>
                </button>
              ) : (
                <strong>Not connected yet</strong>
              )}
            </div>
          </div>

          <div className="wallet-network">
            <small>ACTIVE NETWORK</small>
            <strong className={address && !isTestnet ? "wrong-network" : ""}>
              {network || "Testnet required"}
            </strong>
          </div>

          <div className="wallet-balance">
            <small>AVAILABLE BALANCE</small>
            <div>
              <strong>{balanceBusy ? "…" : balance ? Number(balance).toLocaleString(undefined, { maximumFractionDigits: 7 }) : "—"}</strong>
              <span>XLM</span>
              {address && (
                <button aria-label="Refresh XLM balance" disabled={balanceBusy} onClick={() => loadBalance(address)} type="button">↻</button>
              )}
            </div>
          </div>
        </div>

        {address && !isTestnet && (
          <div className="inline-alert error-alert" role="alert">
            Switch Freighter to Testnet, then disconnect and reconnect StarPost. Payments are blocked on every other network.
          </div>
        )}

        {address && isTestnet && accountFunded === false && (
          <div className="funding-banner">
            <div>
              <span>✦</span>
              <p><strong>Your Testnet account is ready for fuel.</strong> Friendbot supplies free test XLM—no real money involved.</p>
            </div>
            <button disabled={fundingBusy} onClick={fundWallet} type="button">
              {fundingBusy ? "Requesting…" : "Fund with Friendbot"}
            </button>
          </div>
        )}

        {walletError && address && <div className="inline-alert error-alert" role="alert">{walletError}</div>}

        <div className="studio-grid">
          <form className="composer" onSubmit={requestConfirmation}>
            <div className="panel-heading">
              <span>COMPOSE</span>
              <span>TESTNET ONLY</span>
            </div>

            <label className="field">
              <span>RECIPIENT ADDRESS</span>
              <input
                aria-describedby="recipient-help"
                autoComplete="off"
                onChange={(event) => setRecipient(event.target.value)}
                placeholder="G..."
                spellCheck={false}
                value={recipient}
              />
              <small id="recipient-help">
                {recipient && !validRecipient ? "Enter a valid Stellar G-address." : "The recipient must already exist on Testnet."}
              </small>
            </label>

            <div className="field-row">
              <label className="field amount-field">
                <span>AMOUNT</span>
                <div className="amount-input">
                  <input
                    inputMode="decimal"
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="5"
                    value={amount}
                  />
                  <b>XLM</b>
                </div>
                <small>{amount && !validAmount ? "Use a positive amount with up to 7 decimals." : "Leave a little XLM for reserve and fees."}</small>
              </label>

              <label className="field">
                <span>OCCASION</span>
                <select onChange={(event) => setOccasion(event.target.value)} value={occasion}>
                  {OCCASIONS.map((item) => <option key={item}>{item}</option>)}
                </select>
                <small>This becomes part of the on-chain memo.</small>
              </label>
            </div>

            <label className="field">
              <span>YOUR NOTE</span>
              <div className="note-input">
                <input
                  maxLength={28}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="A little light for you"
                  value={message}
                />
                <b className={memoBytes > 28 ? "byte-count invalid" : "byte-count"}>{memoBytes}/28 bytes</b>
              </div>
              <small>Stellar text memos allow 28 UTF-8 bytes, including the occasion.</small>
            </label>

            <button className="review-button" disabled={!formReady} type="submit">
              <span>{address ? "Review & send postcard" : "Connect wallet to continue"}</span>
              <b>↗</b>
            </button>
          </form>

          <article className={`postcard-card${transactionPhase === "success" ? " is-success" : ""}`}>
            <div className="postcard-topline">
              <span>STARPOST / {transactionPhase === "success" ? "CONFIRMED" : "PREVIEW"}</span>
              <span>{new Date().getFullYear()} ✦ TESTNET</span>
            </div>
            <div className="cosmos-panel">
              <Constellation seed={constellationSeed} />
              <div className="cosmos-copy">
                <small>{occasion.toUpperCase()}</small>
                <h2>{message || "A little light for you"}</h2>
              </div>
            </div>
            <div className="postcard-details">
              <div><small>SENDING</small><strong>{amount || "0"} XLM</strong></div>
              <div><small>TO</small><strong>{validRecipient ? shortAddress(recipient.trim()) : "Add an address"}</strong></div>
            </div>

            {transactionPhase === "idle" && (
              <p className="preview-note">Your unique constellation will be generated from the confirmed transaction hash.</p>
            )}
            {(transactionPhase === "signing" || transactionPhase === "submitting") && (
              <div className="transaction-progress" role="status">
                <span className="progress-orbit" />
                <div><strong>{transactionPhase === "signing" ? "Waiting for your signature" : "Sending across Testnet"}</strong><small>{transactionPhase === "signing" ? "Approve the transaction in Freighter." : "Your signed postcard is being confirmed."}</small></div>
              </div>
            )}
            {transactionPhase === "error" && (
              <div className="transaction-result result-error" role="alert">
                <span>!</span><div><strong>Postcard not sent</strong><p>{transactionError}</p></div>
              </div>
            )}
            {transactionPhase === "success" && (
              <div className="transaction-result result-success" role="status">
                <span>✓</span>
                <div>
                  <strong>Postcard confirmed</strong>
                  <p>Your payment is now part of the Stellar Testnet ledger.</p>
                  <div className="hash-row">
                    <code>{shortAddress(transactionHash)}</code>
                    <button onClick={() => copyText(transactionHash, "hash")} type="button">{copied === "hash" ? "Copied" : "Copy hash"}</button>
                    <a href={`${EXPLORER_URL}/${transactionHash}`} rel="noreferrer" target="_blank">View explorer ↗</a>
                  </div>
                </div>
              </div>
            )}
          </article>
        </div>
      </section>

      <section className="how-it-works">
        <div className="section-label"><span>HOW IT TRAVELS</span><span>3 SIMPLE STEPS</span></div>
        <div className="steps-grid">
          <article><span>01</span><h3>Connect</h3><p>Freighter keeps your keys private and signs only after you approve.</p></article>
          <article><span>02</span><h3>Compose</h3><p>Choose an amount, add a Testnet address, and write a tiny on-chain note.</p></article>
          <article><span>03</span><h3>Confirm</h3><p>Get a real transaction hash, an explorer link, and your unique constellation.</p></article>
        </div>
      </section>

      <footer>
        <a className="brand footer-brand" href="#top"><span className="brand-mark">✦</span><span>StarPost</span></a>
        <p>Built on Stellar Testnet for the Rise In Stellar Journey.</p>
        <a href="https://developers.stellar.org" rel="noreferrer" target="_blank">Learn about Stellar ↗</a>
      </footer>

      {showConfirmation && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowConfirmation(false)}>
          <section aria-labelledby="confirm-title" aria-modal="true" className="confirm-modal" onMouseDown={(event) => event.stopPropagation()} role="dialog">
            <button aria-label="Close confirmation" className="modal-close" onClick={() => setShowConfirmation(false)} type="button">×</button>
            <span className="modal-kicker">FINAL CHECK</span>
            <h2 id="confirm-title">Ready for lift-off?</h2>
            <p>Freighter will ask you to sign this Testnet transaction. No secret key ever enters StarPost.</p>
            <dl>
              <div><dt>YOU SEND</dt><dd>{amount} XLM</dd></div>
              <div><dt>RECIPIENT</dt><dd>{shortAddress(recipient.trim())}</dd></div>
              <div><dt>MEMO</dt><dd>{memoText}</dd></div>
              <div><dt>NETWORK</dt><dd>Stellar Testnet</dd></div>
            </dl>
            <button className="confirm-send" onClick={sendPostcard} type="button"><span>Open Freighter & sign</span><b>↗</b></button>
            <button className="cancel-send" onClick={() => setShowConfirmation(false)} type="button">Go back and edit</button>
          </section>
        </div>
      )}
    </main>
  );
}

/**
 * Production Node.js 20+ SaaS Backend Core (Zero-Dependency HTTP + Business Logic Module)
 * Powers server-side SEO HTML auditing, dimensional-weight carrier quoting, and idempotent
 * on-chain USDT/USDC deposit crediting.
 */
import http from "node:http";
import crypto from "node:crypto";

export function evaluateHtmlSeo(html, keyword = "") {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);
  const h1Matches = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)];
  const hasJsonLd = /<script[^>]+type=["']application\/ld\+json["']/i.test(html);

  const title = (titleMatch?.[1] || "").trim();
  const description = (descMatch?.[1] || "").trim();
  const kw = keyword.trim().toLowerCase();
  const kwInTitle = kw ? title.toLowerCase().includes(kw) : true;

  let score = 0;
  if (title.length >= 30 && title.length <= 65) score += 30;
  if (kwInTitle) score += 20;
  if (description.length >= 100 && description.length <= 165) score += 20;
  if (h1Matches.length === 1) score += 15;
  if (hasJsonLd) score += 15;

  return { score, titleLength: title.length, h1Count: h1Matches.length, hasJsonLd, kwInTitle };
}

export function calculateCarrierQuotes({ weightOz, lengthIn, widthIn, heightIn }) {
  const dimLbs = (Number(lengthIn) * Number(widthIn) * Number(heightIn)) / 166;
  const actualLbs = Number(weightOz) / 16;
  const billableLbs = Math.max(0.25, actualLbs, dimLbs);

  return {
    billableLbs: +billableLbs.toFixed(2),
    quotes: [
      { carrier: "USPS Ground Advantage", usd: +(4.25 + billableLbs * 0.72).toFixed(2) },
      { carrier: "USPS Priority Mail", usd: +(7.40 + billableLbs * 1.05).toFixed(2) },
      { carrier: "UPS 2nd Day Air", usd: +(12.90 + billableLbs * 1.68).toFixed(2) }
    ]
  };
}

export class CryptoBillingLedger {
  constructor() {
    this.balances = new Map();
    this.processedTxHashes = new Set();
  }

  creditDeposit(userId, txHash, amountUsdt) {
    const normTx = String(txHash).toLowerCase();
    if (!/^0x[0-9a-f]{64}$/.test(normTx)) throw new Error("INVALID_TX_HASH");
    if (amountUsdt <= 0) throw new Error("INVALID_AMOUNT");
    if (this.processedTxHashes.has(normTx)) {
      return { status: "DUPLICATE_IGNORED", balance: this.balances.get(userId) || 0 };
    }
    this.processedTxHashes.add(normTx);
    const next = +((this.balances.get(userId) || 0) + amountUsdt).toFixed(2);
    this.balances.set(userId, next);
    return { status: "CREDITED", balance: next, receiptId: crypto.randomUUID() };
  }

  /**
   * Atomic compare-and-decrement guard preventing concurrent TOCTOU double-spend
   * (mirrors MongoDB `findOneAndUpdate({ _id, balanceCents: { $gte: costCents } }, { $inc: { balanceCents: -costCents } })`).
   */
  async purchaseLabelAtomic(userId, costUsdt, callUpstreamLabelApi) {
    const costCents = Math.round(costUsdt * 100);
    const curCents = Math.round((this.balances.get(userId) || 0) * 100);
    if (costCents <= 0 || curCents < costCents) {
      throw new Error("INSUFFICIENT_BALANCE");
    }
    // Synchronously reserve funds BEFORE awaiting async external label REST API
    this.balances.set(userId, +((curCents - costCents) / 100).toFixed(2));
    try {
      const label = await callUpstreamLabelApi();
      return { status: "ISSUED", remainingBalance: this.balances.get(userId), label };
    } catch (err) {
      // Compensating refund if upstream carrier API errors out
      const latestCents = Math.round((this.balances.get(userId) || 0) * 100);
      this.balances.set(userId, +((latestCents + costCents) / 100).toFixed(2));
      throw err;
    }
  }
}

export function createSaasServer() {
  const ledger = new CryptoBillingLedger();
  return http.createServer((req, res) => {
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        const data = body ? JSON.parse(body) : {};
        if (req.method === "POST" && req.url === "/api/v1/seo-audit") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(evaluateHtmlSeo(data.html || "", data.keyword || "")));
        } else if (req.method === "POST" && req.url === "/api/v1/rates/quote") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(calculateCarrierQuotes(data)));
        } else if (req.method === "POST" && req.url === "/api/v1/wallet/credit-crypto") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(ledger.creditDeposit(data.userId, data.txHash, Number(data.amountUsdt))));
        } else {
          res.writeHead(404);
          res.end();
        }
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
  });
}

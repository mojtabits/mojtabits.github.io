import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { evaluateHtmlSeo, calculateCarrierQuotes, CryptoBillingLedger } from "./saas_api_server.mjs";

test("SEO audit engine scores structured HTML accurately", () => {
  const html = `<html><head><title>Automated Cloud Cost Optimization Platform | Acme</title>
    <meta name="description" content="Cut cloud compute waste across AWS and Kubernetes clusters by up to 42% using automated rightsizing and spot orchestration." />
    <script type="application/ld+json">{"@type":"SoftwareApplication"}</script></head>
    <body><h1>Cloud Cost Optimization</h1></body></html>`;
  const res = evaluateHtmlSeo(html, "cloud cost optimization");
  assert.equal(res.score, 100);
  assert.equal(res.h1Count, 1);
  assert.equal(res.hasJsonLd, true);
});

test("Carrier dimensional weight calculator applies 166 divisor when dim exceeds actual weight", () => {
  const res = calculateCarrierQuotes({ weightOz: 16, lengthIn: 20, widthIn: 15, heightIn: 10 });
  // 20*15*10 / 166 = 18.07 lbs > 1.0 lb
  assert.equal(res.billableLbs, 18.07);
  assert.equal(res.quotes.length, 3);
  assert.ok(res.quotes[0].usd < res.quotes[1].usd);
});

test("CryptoBillingLedger enforces idempotent on-chain txHash crediting", () => {
  const ledger = new CryptoBillingLedger();
  const tx = "0x" + "ab".repeat(32);
  const first = ledger.creditDeposit("usr_1", tx, 50);
  assert.equal(first.status, "CREDITED");
  assert.equal(first.balance, 50);

  const dup = ledger.creditDeposit("usr_1", tx, 50);
  assert.equal(dup.status, "DUPLICATE_IGNORED");
  assert.equal(dup.balance, 50);
});

test("All 3 live SaaS web application bundles exist and contain valid entrypoints", () => {
  const root = path.resolve(import.meta.dirname, "..");
  for (const appDir of ["seo-pulse", "scrape-forge", "ship-crypto", "wallet-app"]) {
    const html = fs.readFileSync(path.join(root, appDir, "index.html"), "utf8");
    const js = fs.readFileSync(path.join(root, appDir, "app.js"), "utf8");
    assert.ok(html.includes("<script src=\"./app.js\"></script>"), `${appDir} missing script tag`);
    assert.ok(js.length > 1500, `${appDir}/app.js unexpectedly small`);
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { evaluateHtmlSeo, calculateCarrierQuotes, CryptoBillingLedger } from "./saas_api_server.mjs";
import { verifyTelegramWebAppInitData, P2EQuestEngine } from "./p2e_quest_engine.mjs";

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

test("Atomic balance reservation prevents $10 concurrent double-spend across simultaneous label requests", async () => {
  const ledger = new CryptoBillingLedger();
  ledger.creditDeposit("usr_race", "0x" + "cd".repeat(32), 10.0);

  const slowUpstreamApi = () => new Promise(resolve => setTimeout(() => resolve({ tracking: "9405511899" }), 20));
  const results = await Promise.allSettled([
    ledger.purchaseLabelAtomic("usr_race", 10.0, slowUpstreamApi),
    ledger.purchaseLabelAtomic("usr_race", 10.0, slowUpstreamApi),
  ]);

  const fulfilled = results.filter(r => r.status === "fulfilled");
  const rejected = results.filter(r => r.status === "rejected");
  assert.equal(fulfilled.length, 1, "Exactly one $10 request must succeed");
  assert.equal(rejected.length, 1, "Simultaneous second $10 request must be rejected");
  assert.equal(ledger.balances.get("usr_race"), 0);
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

test("Telegram P2E initData HMAC-SHA256 anti-cheat & viral referral quest rewards work deterministically", () => {
  const token = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";
  const checkStr = "auth_date=1730000000\nquery_id=AAHdF6IQAAAAAN0XohDhrOrc\nuser={\"id\":99102}";
  const secret = crypto.createHmac("sha256", "WebAppData").update(token).digest();
  const validHash = crypto.createHmac("sha256", secret).update(checkStr).digest("hex");
  const initData = `query_id=AAHdF6IQAAAAAN0XohDhrOrc&user=${encodeURIComponent('{"id":99102}')}&auth_date=1730000000&hash=${validHash}`;

  assert.equal(verifyTelegramWebAppInitData(initData, token), true);
  assert.equal(verifyTelegramWebAppInitData(initData, "wrong_token"), false);

  const engine = new P2EQuestEngine();
  engine.registerUser("inviter_1");
  engine.registerUser("player_2", "inviter_1");
  engine.upsertQuest("q_daily_x", "Follow Official X Channel", 200);

  const claim1 = engine.completeQuest("player_2", "q_daily_x");
  assert.equal(claim1.status, "CLAIMED");
  assert.equal(claim1.totalPoints, 300); // 100 signup + 200 quest
  assert.equal(engine.users.get("inviter_1").points, 130); // 100 + 15% (30) referral bonus

  const dup = engine.completeQuest("player_2", "q_daily_x");
  assert.equal(dup.status, "ALREADY_CLAIMED");
});

const PRICES = { ETH: 3420.0, WBTC: 94500.0, USDC: 1.0, USDT: 1.0 };
const BALANCES = { ETH: 3.25, USDC: 4815.0, USDT: 1250.0, WBTC: 0.0132 };

const RPC_NODES = [
  { id: "Alchemy Primary", latency: 24, head: 21490812, healthy: true },
  { id: "Ankr Failover", latency: 39, head: 21490812, healthy: true },
  { id: "PublicNode Backup", latency: 58, head: 21490811, healthy: true }
];

function renderPortfolio() {
  let total = 0;
  const rows = Object.entries(BALANCES).map(([sym, amt]) => {
    const usd = amt * PRICES[sym];
    total += usd;
    return `
      <div class="asset-row">
        <div>
          <div style="font-weight:700">${sym}</div>
          <div class="sub">Binance Spot Ref: $${PRICES[sym].toLocaleString()}</div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:700">${amt.toFixed(sym === "WBTC" ? 4 : 2)} ${sym}</div>
          <div class="sub">$${usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        </div>
      </div>`;
  });
  document.getElementById("totalUsd").textContent = "$" + total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  document.getElementById("assetList").innerHTML = rows.join("");
}

function renderRpcNodes() {
  const active = RPC_NODES.find(n => n.healthy) || RPC_NODES[1];
  const badge = document.getElementById("activeRpcBadge");
  badge.textContent = `● RPC: ${active.id} (${active.latency} ms • Head #${active.head.toLocaleString()})`;

  document.getElementById("rpcGrid").innerHTML = RPC_NODES.map(n => `
    <div class="rpc-node ${n === active ? "active" : ""} ${!n.healthy ? "tripped" : ""}">
      <div style="font-weight:700">${n.id}</div>
      <div style="color:${n.healthy ? "var(--ok)" : "var(--err)"};margin-top:3px">
        ${n.healthy ? `Healthy • ${n.latency} ms` : "HTTP 429 • Circuit Open (30s)"}
      </div>
    </div>
  `).join("");
}

function updateQuote() {
  const amt = Math.max(0.001, Number(document.getElementById("payAmt").value) || 1);
  const from = document.getElementById("payToken").value;
  const to = document.getElementById("recvToken").value;
  const slipBps = Number(document.getElementById("slipSel").value);

  const midRate = PRICES[from] / PRICES[to];
  const impactBps = Math.min(120, Math.max(4, Math.round(Math.sqrt(amt) * 6)));
  const binanceRef = amt * midRate;
  const estOut = binanceRef * (1 - impactBps / 10000);
  const minOut = estOut * (1 - slipBps / 10000);

  document.getElementById("recvAmt").value = `${estOut.toFixed(2)} ${to}`;
  document.getElementById("routeDetails").innerHTML = `
    <div><strong>1inch v6 Optimal Split:</strong> 68% Uniswap v3 (0.05% pool) + 32% Curve Tricrypto</div>
    <div><strong>Binance CEX Mid-Price Benchmark:</strong> ${binanceRef.toFixed(2)} ${to} (DEX Delta: -${(impactBps / 100).toFixed(2)}%)</div>
    <div><strong>Minimum Guaranteed Receive (${(slipBps / 100).toFixed(2)}% Slippage):</strong> <span style="color:var(--ok);font-weight:700">${minOut.toFixed(2)} ${to}</span></div>
    <div><strong>EIP-1559 Gas Estimate:</strong> MaxFee 14.2 gwei • Priority 0.15 gwei (~$0.84)</div>
  `;
}

document.getElementById("simFailoverBtn").addEventListener("click", () => {
  RPC_NODES[0].healthy = !RPC_NODES[0].healthy;
  renderRpcNodes();
});

["payAmt", "payToken", "recvToken", "slipSel"].forEach(id => {
  document.getElementById(id).addEventListener("input", updateQuote);
});

document.getElementById("execSwapBtn").addEventListener("click", () => {
  const amt = Number(document.getElementById("payAmt").value) || 0;
  const from = document.getElementById("payToken").value;
  const to = document.getElementById("recvToken").value;
  if (BALANCES[from] < amt) {
    document.getElementById("swapStatus").textContent = `Insufficient ${from} balance for this swap.`;
    return;
  }
  const received = amt * (PRICES[from] / PRICES[to]) * 0.9992;
  BALANCES[from] -= amt;
  BALANCES[to] += received;
  renderPortfolio();
  updateQuote();
  document.getElementById("swapStatus").textContent = `Broadcasted EIP-1559 Swap (${amt} ${from} → ${received.toFixed(2)} ${to}) via active healthy RPC node.`;
});

renderPortfolio();
renderRpcNodes();
updateQuote();

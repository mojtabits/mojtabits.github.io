let balanceUsd = 45.0;
let selectedIdx = 0;
let currentQuotes = [];
let currentTracking = "9405511899562841009281";

function computeQuotes() {
  const oz = Math.max(1, Number(document.getElementById("wtOz").value) || 16);
  const L = Math.max(1, Number(document.getElementById("dimL").value) || 10);
  const W = Math.max(1, Number(document.getElementById("dimW").value) || 8);
  const H = Math.max(1, Number(document.getElementById("dimH").value) || 4);

  const dimLbs = (L * W * H) / 166;
  const actualLbs = oz / 16;
  const billableLbs = Math.max(actualLbs, dimLbs);

  currentQuotes = [
    { carrier: "USPS Ground Advantage", service: "G", eta: "3–5 Business Days", price: +(4.25 + billableLbs * 0.72).toFixed(2) },
    { carrier: "USPS Priority Mail", service: "P", eta: "2–3 Business Days", price: +(7.40 + billableLbs * 1.05).toFixed(2) },
    { carrier: "UPS 2nd Day Air", service: "2DA", eta: "2 Business Days", price: +(12.90 + billableLbs * 1.68).toFixed(2) }
  ];

  const listEl = document.getElementById("rateList");
  listEl.innerHTML = currentQuotes.map((q, i) => `
    <div class="rate-opt ${i === selectedIdx ? "active" : ""}" data-idx="${i}">
      <div>
        <div style="font-weight:700">${q.carrier}</div>
        <div style="font-size:11.5px;color:var(--muted)">${q.eta} • Billable: ${billableLbs.toFixed(1)} lb</div>
      </div>
      <div style="font-weight:800;color:var(--emerald)">$${q.price.toFixed(2)}</div>
    </div>
  `).join("");

  listEl.querySelectorAll(".rate-opt").forEach(el => {
    el.addEventListener("click", () => {
      selectedIdx = Number(el.dataset.idx);
      computeQuotes();
      renderLabel();
    });
  });
}

function buildBarcodeSvg(codeStr) {
  let x = 8;
  const bars = [];
  for (let i = 0; i < codeStr.length; i++) {
    const c = codeStr.charCodeAt(i);
    const w1 = (c % 3) + 1.5;
    const g1 = ((c >> 2) % 2) + 1.5;
    const w2 = ((c >> 3) % 2) + 1.2;
    bars.push(`<rect x="${x.toFixed(1)}" y="6" width="${w1}" height="58" fill="#0f172a"/>`);
    x += w1 + g1;
    bars.push(`<rect x="${x.toFixed(1)}" y="6" width="${w2}" height="58" fill="#0f172a"/>`);
    x += w2 + 2.1;
  }
  return `<svg id="barcodeSvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(x + 8)} 82" width="100%" height="82">
    <rect width="100%" height="82" fill="#ffffff"/>
    ${bars.join("")}
    <text x="50%" y="78" text-anchor="middle" font-family="monospace" font-size="11" font-weight="bold" fill="#0f172a">${codeStr}</text>
  </svg>`;
}

function renderLabel() {
  const q = currentQuotes[selectedIdx] || currentQuotes[0];
  const from = document.getElementById("fromInput").value;
  const to = document.getElementById("toInput").value;
  const wt = document.getElementById("wtOz").value;

  document.getElementById("labelPreview").innerHTML = `
    <div class="lbl-top">
      <div style="font-size:34px;font-weight:900;border:3px solid #0f172a;padding:2px 12px;">${q.service}</div>
      <div style="text-align:right;font-size:12px;">
        <strong>${q.carrier.toUpperCase()}</strong><br/>
        WT: ${wt} OZ • PAID CRYPTO ESCROW<br/>
        POSTAGE: $${q.price.toFixed(2)} USD
      </div>
    </div>
    <div class="lbl-addr"><strong>FROM:</strong><br/>${from}</div>
    <div class="lbl-addr" style="padding:10px;border:1.5px dashed #334155;font-size:15px;">
      <strong>SHIP TO:</strong><br/><strong>${to}</strong>
    </div>
    <div style="border-top:2px solid #0f172a;padding-top:8px;">
      <div style="text-align:center;font-size:11px;font-weight:700;">USPS / CARRIER TRACKING #</div>
      ${buildBarcodeSvg(currentTracking)}
    </div>
  `;
}

["wtOz", "dimL", "dimW", "dimH", "fromInput", "toInput"].forEach(id => {
  document.getElementById(id).addEventListener("input", () => {
    computeQuotes();
    renderLabel();
  });
});

document.getElementById("topupBtn").addEventListener("click", () => {
  balanceUsd += 25.0;
  document.getElementById("balVal").textContent = balanceUsd.toFixed(2);
  const fakeTx = "0x" + Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join("") + "...";
  document.getElementById("txStatus").textContent = `Confirmed +$25.00 USDT deposit (${fakeTx}) on Base L2.`;
});

document.getElementById("buyLabelBtn").addEventListener("click", () => {
  const q = currentQuotes[selectedIdx];
  if (balanceUsd < q.price) {
    document.getElementById("txStatus").textContent = "Insufficient USDT balance — click Top Up $25 USDT.";
    return;
  }
  balanceUsd -= q.price;
  document.getElementById("balVal").textContent = balanceUsd.toFixed(2);
  currentTracking = "9405511899" + String(Math.floor(100000000000 + Math.random() * 899999999999));
  renderLabel();
  document.getElementById("txStatus").textContent = `Issued ${q.carrier} label #${currentTracking} (-$${q.price.toFixed(2)} USDT).`;
});

document.getElementById("downloadSvgBtn").addEventListener("click", () => {
  const svgEl = document.getElementById("barcodeSvg");
  if (!svgEl) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([svgEl.outerHTML], { type: "image/svg+xml" }));
  a.download = `label-${currentTracking}.svg`;
  a.click();
});

computeQuotes();
renderLabel();

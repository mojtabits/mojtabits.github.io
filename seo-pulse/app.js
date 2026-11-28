const PRESETS = {
  saas: {
    url: "https://acmecloud.io/cloud-cost-optimization",
    kw: "cloud cost optimization",
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Cloud Cost Optimization Platform for AWS & Kubernetes | AcmeCloud</title>
  <meta name="description" content="Automate cloud cost optimization across AWS, GCP, and Kubernetes clusters. Cut idle compute spend by up to 42% in 10 minutes with zero agent overhead." />
  <link rel="canonical" href="https://acmecloud.io/cloud-cost-optimization" />
  <meta property="og:title" content="Cloud Cost Optimization Platform | AcmeCloud" />
  <meta property="og:image" content="https://acmecloud.io/og-card.png" />
  <script type="application/ld+json">
  {"@context":"https://schema.org","@type":"SoftwareApplication","name":"AcmeCloud","applicationCategory":"BusinessApplication","offers":{"@type":"Offer","price":"99","priceCurrency":"USD"}}
  </script>
</head>
<body>
  <main>
    <h1>Automated Cloud Cost Optimization for Modern Engineering Teams</h1>
    <p>Engineering leaders use AcmeCloud for continuous cloud cost optimization, right-sizing Kubernetes workloads, commitment management, and real-time anomaly alerts across multi-account AWS environments.</p>
    <h2>Real-Time Kubernetes Rightsizing & Spot Orchestration</h2>
    <p>Eliminate over-provisioned pods and unattached EBS volumes automatically while maintaining strict SLA uptime guarantees and zero-downtime node draining.</p>
    <img src="/dashboard.webp" alt="Cloud cost optimization savings dashboard" />
    <a href="/docs">Read Documentation</a>
    <a href="/signup">Start 14-Day Free Trial</a>
  </main>
</body>
</html>`
  },
  ecommerce: {
    url: "https://nordicgear.shop/products/titanium-flask",
    kw: "ultralight titanium camp flask",
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Titanium Flask | NordicGear</title>
  <meta name="description" content="Buy our titanium flask online with fast shipping." />
</head>
<body>
  <h1>Ultralight Titanium Camp Flask 750ml</h1>
  <p>Built from grade-1 titanium for backcountry treks, alpine boils, and ultralight bikepacking kits.</p>
  <img src="/flask.jpg" />
</body>
</html>`
  },
  broken: {
    url: "https://devnotes.example.com/post-12",
    kw: "nextjs server actions tutorial",
    html: `<html><head><title>Post 12</title></head><body><h1>Welcome</h1><h1>Second H1 Tag</h1><p>Short draft post without metadata or alt text.</p><img src="a.png"></body></html>`
  }
};

let latestReport = null;

function runAudit() {
  const url = document.getElementById("targetUrl").value.trim();
  const kw = document.getElementById("targetKeyword").value.trim().toLowerCase();
  const rawHtml = document.getElementById("htmlInput").value;

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, "text/html");

  const title = (doc.querySelector("title")?.textContent || "").trim();
  const metaDesc = (doc.querySelector('meta[name="description"]')?.getAttribute("content") || "").trim();
  const canonical = (doc.querySelector('link[rel="canonical"]')?.getAttribute("href") || "").trim();
  const ogTitle = (doc.querySelector('meta[property="og:title"]')?.getAttribute("content") || "").trim();
  const ogImg = (doc.querySelector('meta[property="og:image"]')?.getAttribute("content") || "").trim();
  const lang = (doc.documentElement.getAttribute("lang") || "").trim();

  const h1s = Array.from(doc.querySelectorAll("h1")).map(e => e.textContent.trim());
  const h2s = Array.from(doc.querySelectorAll("h2")).map(e => e.textContent.trim());
  const imgs = Array.from(doc.querySelectorAll("img"));
  const missingAlt = imgs.filter(img => !(img.getAttribute("alt") || "").trim()).length;

  const ldScripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));
  const validSchemas = [];
  ldScripts.forEach(s => {
    try {
      const parsed = JSON.parse(s.textContent);
      validSchemas.push(parsed["@type"] || "StructuredEntity");
    } catch (_) {}
  });

  const bodyText = (doc.body?.textContent || "").replace(/\s+/g, " ").trim();
  const words = bodyText ? bodyText.split(" ") : [];
  const kwInTitle = kw && title.toLowerCase().includes(kw);
  const kwInH1 = kw && h1s.some(h => h.toLowerCase().includes(kw));

  const checks = [
    {
      name: "Title Tag Length & Keyword Alignment",
      status: title.length >= 35 && title.length <= 65 && kwInTitle ? "PASS" : title.length > 0 ? "WARN" : "FAIL",
      detail: `Length: ${title.length} chars (target 35–65) • Keyword in <title>: ${kwInTitle ? "Yes" : "No"}`
    },
    {
      name: "Meta Description CTR Readiness",
      status: metaDesc.length >= 110 && metaDesc.length <= 165 ? "PASS" : metaDesc.length > 0 ? "WARN" : "FAIL",
      detail: `Length: ${metaDesc.length} chars (target 110–165)`
    },
    {
      name: "Single Semantic <h1> & Keyword Presence",
      status: h1s.length === 1 && kwInH1 ? "PASS" : h1s.length === 1 ? "WARN" : "FAIL",
      detail: `Found ${h1s.length} <h1> tag(s) • Keyword in <h1>: ${kwInH1 ? "Yes" : "No"}`
    },
    {
      name: "Canonical URL Tag",
      status: canonical === url && canonical.startsWith("http") ? "PASS" : canonical ? "WARN" : "FAIL",
      detail: canonical ? `Canonical: ${canonical}` : "Missing <link rel='canonical'>"
    },
    {
      name: "JSON-LD Schema.org Structured Data",
      status: validSchemas.length > 0 ? "PASS" : "FAIL",
      detail: validSchemas.length > 0 ? `Detected @type: ${validSchemas.join(", ")}` : "No valid JSON-LD block found"
    },
    {
      name: "OpenGraph Social Preview Metadata",
      status: ogTitle && ogImg ? "PASS" : ogTitle || ogImg ? "WARN" : "FAIL",
      detail: `og:title=${Boolean(ogTitle)} • og:image=${Boolean(ogImg)}`
    },
    {
      name: "Image Alt-Text Accessibility",
      status: missingAlt === 0 ? "PASS" : "FAIL",
      detail: `${imgs.length - missingAlt}/${imgs.length} images include descriptive alt attributes`
    },
    {
      name: "HTML Language & Subheading Hierarchy",
      status: lang && h2s.length >= 1 ? "PASS" : lang || h2s.length >= 1 ? "WARN" : "FAIL",
      detail: `html[lang]="${lang || "missing"}" • <h2> count: ${h2s.length}`
    }
  ];

  const weights = { PASS: 12.5, WARN: 6, FAIL: 0 };
  const score = Math.round(checks.reduce((acc, c) => acc + weights[c.status], 0));
  const passCount = checks.filter(c => c.status === "PASS").length;

  document.getElementById("scoreVal").textContent = `${score}/100`;
  document.getElementById("scoreVal").style.color = score >= 80 ? "var(--ok)" : score >= 50 ? "var(--warn)" : "var(--err)";
  document.getElementById("passVal").textContent = `${passCount}/${checks.length}`;
  document.getElementById("wordVal").textContent = String(words.length);
  document.getElementById("schemaVal").textContent = String(validSchemas.length);

  document.getElementById("serpUrl").textContent = url || "https://example.com";
  document.getElementById("serpTitle").textContent = title || "(Missing <title> tag)";
  document.getElementById("serpDesc").textContent = metaDesc || "No meta description provided — search engines will synthesize a fallback snippet from body text.";

  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const listEl = document.getElementById("checkList");
  listEl.innerHTML = checks.map(c => `
    <div class="check-item">
      <div>
        <div style="font-weight:700">${esc(c.name)}</div>
        <div style="color:var(--muted);font-size:12px;margin-top:2px">${esc(c.detail)}</div>
      </div>
      <span class="pill ${c.status}">${c.status}</span>
    </div>
  `).join("");

  const capKw = kw ? kw.replace(/\b\w/g, ch => ch.toUpperCase()) : "Target Solution";
  const suggestedTitle = `${capKw} — Automated Platform & Live Benchmarks (2026)`;
  const suggestedSchema = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title || suggestedTitle,
    url: url,
    description: metaDesc || `Actionable guide and platform for ${kw}.`
  }, null, 2);

  document.getElementById("aiBriefOut").textContent =
`Recommended <title> (${suggestedTitle.length} chars):
  <title>${suggestedTitle}</title>
Recommended Canonical:
  <link rel="canonical" href="${url}" />
Generated JSON-LD Patch:
${suggestedSchema}`;

  latestReport = { timestamp: new Date().toISOString(), url, keyword: kw, score, wordCount: words.length, checks };
}

document.querySelectorAll(".preset-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const p = PRESETS[btn.dataset.preset];
    document.getElementById("targetUrl").value = p.url;
    document.getElementById("targetKeyword").value = p.kw;
    document.getElementById("htmlInput").value = p.html;
    runAudit();
  });
});

document.getElementById("runAuditBtn").addEventListener("click", runAudit);
document.getElementById("exportJsonBtn").addEventListener("click", () => {
  if (!latestReport) runAudit();
  const blob = new Blob([JSON.stringify(latestReport, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "seopulse-audit-report.json";
  a.click();
});

// Initialize with SaaS preset
document.getElementById("htmlInput").value = PRESETS.saas.html;
runAudit();

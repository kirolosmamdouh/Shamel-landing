/* Plans, instant quote, contract (.docx) and quotation (.pdf) download.
   An order can mix individual and family subscriptions. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = n => Math.round(n).toLocaleString("en-US");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- Pricing rules (EGP per subscriber) ---- */
  const PRICES = {
    mini: { ind: 120, fam: 200 },
    shamel: { std: { ind: 400, fam: 800 }, small: { ind: 300, fam: 600 }, large: { ind: 250, fam: 550 } }
  };
  const THRESHOLD = 50; // total employees (individual + family): fewer than 50 = small tier, 50 or more = large tier
  const unitPrice = (plan, cov, total) => plan === "mini" ? PRICES.mini[cov] : PRICES.shamel[total >= THRESHOLD ? "large" : "small"][cov];
  const stdPrice = (plan, cov) => plan === "mini" ? null : PRICES.shamel.std[cov];

  const st = { ind: 30, fam: 10, plan: "shamel" };
  const NAMES = { mini: "Mini Shamel", shamel: "Shamel" };
  const COVNAME = { ind: "Individual", fam: "Family" };
  const USERS = { ind: 1, fam: 4 };

  /* ---- animated numbers ---- */
  function tween(el, to, ms = 650) {
    if (!el) return;
    const from = el._v == null ? to : el._v;
    el._v = to;
    cancelAnimationFrame(el._raf);
    if (reduce || from === to) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    (function f(t) {
      const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (p < 1) el._raf = requestAnimationFrame(f);
    })(t0);
  }
  function flash(el, cls) { if (!el || reduce) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  const inputs = { ind: $("#q-ind"), fam: $("#q-fam") };
  let prevTotal = st.ind + st.fam;

  /* compute a full quote for the current state */
  function calc(plan = st.plan) {
    const n = st.ind + st.fam;
    const lines = ["ind", "fam"].map(c => {
      const qty = st[c], unit = unitPrice(plan, c, n), std = stdPrice(plan, c);
      return { cov: c, qty, unit, std: std && std > unit ? std : null, sub: qty * unit, save: std && std > unit ? qty * (std - unit) : 0 };
    });
    return { n, lines, total: lines.reduce((a, l) => a + l.sub, 0), save: lines.reduce((a, l) => a + l.save, 0) };
  }

  function render(opts = {}) {
    const n = st.ind + st.fam;
    // plan cards
    ["mini", "shamel"].forEach(p => {
      ["ind", "fam"].forEach(c => tween($(`[data-unit="${p}-${c}"]`), unitPrice(p, c, n)));
      tween($(`[data-total="${p}"]`), calc(p).total);
    });
    ["ind", "fam"].forEach(c => {
      const el = $("#p-std-" + c), std = stdPrice("shamel", c), cur = unitPrice("shamel", c, n);
      el.textContent = fmt(std); el.classList.toggle("show", std > cur);
    });

    // summary
    const q = calc();
    $("#s-plan").textContent = NAMES[st.plan];
    $("#s-emp").textContent = fmt(n);
    q.lines.forEach(l => {
      const row = $("#row-" + l.cov); row.style.display = l.qty > 0 ? "" : "none";
      $("#n-" + l.cov).textContent = fmt(l.qty);
      const s = $("#std-" + l.cov); s.textContent = l.std ? fmt(l.std) : ""; s.style.display = l.std ? "" : "none";
      tween($("#u-" + l.cov), l.unit); tween($("#t-" + l.cov), l.sub);
    });
    $("#s-save-row").style.display = q.save > 0 ? "" : "none";
    tween($("#s-save"), q.save);
    tween($("#s-total"), q.total, 800);
    if (!opts.silent) flash($(".q-total"), "pulse");

    // totals + tier progress
    tween($("#tot-emp"), n, 400);
    $("#tot-users").textContent = `· covers ${fmt(st.ind + st.fam * 4)} people`;
    const hit = n >= THRESHOLD;
    $("#meter-fill").style.width = Math.min(100, n / THRESHOLD * 100) + "%";
    $("#pmeter").classList.toggle("full", hit);
    const msg = $("#tier-msg");
    const next = n < 1
      ? "Add at least one subscription to get a quote."
      : hit
        ? `You unlocked the 50+ employees price on Shamel: ${PRICES.shamel.large.ind} individual · ${PRICES.shamel.large.fam} family.`
        : `Add ${THRESHOLD - n} more ${THRESHOLD - n === 1 ? "employee" : "employees"} (individual and family count together) to unlock Shamel at ${PRICES.shamel.large.ind} individual · ${PRICES.shamel.large.fam} family.`;
    if (msg.textContent !== next) { msg.textContent = next; flash(msg, "fadein"); }
    msg.classList.toggle("hit", hit);
    if (prevTotal < THRESHOLD && hit) { flash($("#pmeter"), "burst"); flash($(".plan[data-plan=shamel]"), "bounce"); }
    prevTotal = n;
    validate(true);
  }

  function setQty(c, v, from) {
    v = Math.max(0, Math.min(100000, Math.round(+v || 0)));
    st[c] = v;
    if (from !== "input") inputs[c].value = v;
    render();
  }
  ["ind", "fam"].forEach(c => {
    inputs[c].addEventListener("input", () => { if (inputs[c].value !== "") setQty(c, inputs[c].value, "input"); });
    inputs[c].addEventListener("blur", () => setQty(c, inputs[c].value || 0));
  });
  $$("[data-t][data-d]").forEach(b => b.addEventListener("click", () => setQty(b.dataset.t, st[b.dataset.t] + (+b.dataset.d))));

  /* plan cards */
  $$(".plan").forEach(b => b.addEventListener("click", () => {
    st.plan = b.dataset.plan;
    $$(".plan").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); });
    flash(b, "bounce"); render();
  }));

  /* ---- form + download ---- */
  const f = { company: $("#f-company"), name: $("#f-name"), email: $("#f-email") };
  const dateIn = $("#f-date"), pdfBtn = $("#pdf-btn");
  const btn = $("#dl-btn"), label = $("#dl-label"), hint = $("#dl-hint");
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  function validate(quiet) {
    const bad = [];
    if (!f.company.value.trim()) bad.push(f.company);
    if (!f.name.value.trim()) bad.push(f.name);
    if (!emailOk(f.email.value)) bad.push(f.email);
    Object.values(f).forEach(i => i.classList.toggle("bad", !quiet && bad.includes(i)));
    btn.classList.toggle("ready", bad.length === 0 && st.ind + st.fam > 0);
    return bad;
  }
  Object.values(f).forEach(i => i.addEventListener("input", () => validate(true)));
  const hasDate = () => /^\d{4}-\d{2}-\d{2}$/.test(dateIn.value);
  const actDate = () => hasDate() ? dateIn.value.split("-").reverse().join("/") : "";

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  const JSPDF = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
  const JSZIP = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
  const preloadZip = () => { if (!window.JSZip && !preloadZip.p) preloadZip.p = loadScript(JSZIP).catch(() => {}); };
  const preload = () => { preloadZip(); if (!window.jspdf && !preload.p) preload.p = loadScript(JSPDF).catch(() => {}); };
  $(".quote-grid").addEventListener("pointerenter", preload, { once: true });
  addEventListener("focusin", e => { if (e.target.closest && e.target.closest(".quote-grid")) preload(); });

  /* ---- PDF drawing (canvas, so Arabic company names render correctly) ---- */
  const W = 1240, H = 1754, M = 80;
  const C = { navy: "#0B1F4B", blue: "#1668E3", sky: "#E3ECFB", paper: "#F5F8FD", ink: "#0E1B3D", mute: "#51607F", line: "#D9E2F3", light: "#C9D6F2" };
  function loadImg(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }
  function mk() { const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, W, H); x.textBaseline = "alphabetic"; return [c, x]; }
  const SG = '"Space Grotesk", Inter, "Segoe UI", Arial, sans-serif', IN = 'Inter, "Segoe UI", Arial, sans-serif';
  function put(x, s, px, y, size, weight, color, o = {}) {
    x.font = `${weight} ${size}px ${o.f || IN}`; x.fillStyle = color;
    x.direction = /[֐-ࣿ]/.test(s) ? "rtl" : "ltr";
    x.textAlign = o.a || "left"; if ("letterSpacing" in x) x.letterSpacing = o.ls || "0px";
    x.fillText(s, px, y);
    if ("letterSpacing" in x) x.letterSpacing = "0px";
  }
  function rr(x, px, py, w, h, r, fill, stroke) {
    x.beginPath(); x.roundRect ? x.roundRect(px, py, w, h, r) : x.rect(px, py, w, h);
    if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); }
  }
  function wrap(x, text, maxW, size, weight) {
    x.font = `${weight} ${size}px ${IN}`; const out = []; let line = "";
    text.split(/\s+/).forEach(w => { const t = line ? line + " " + w : w; if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; });
    if (line) out.push(line); return out;
  }
  function fit(x, s, maxW, size, weight, family) { let z = size; do { x.font = `${weight} ${z}px ${family}`; z -= 2; } while (x.measureText(s).width > maxW && z > 20); return z + 2; }
  function logoBox(x, logo, px, py, w, h) {
    rr(x, px, py, w, h, 18, "#FFFFFF");
    if (!logo) return;
    const k = Math.min((w - 36) / logo.naturalWidth, (h - 24) / logo.naturalHeight), lw = logo.naturalWidth * k, lh = logo.naturalHeight * k;
    x.drawImage(logo, px + (w - lw) / 2, py + (h - lh) / 2, lw, lh);
  }

  function quoteData() {
    const c = calc(), d = new Date(), pad = v => String(v).padStart(2, "0");
    const ref = `SH-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    return {
      ref, date: d.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }),
      company: f.company.value.trim(), name: f.name.value.trim(), email: f.email.value.trim(),
      plan: NAMES[st.plan], planKey: st.plan, n: c.n, lines: c.lines.filter(l => l.qty > 0), total: c.total, save: c.save,
      people: st.ind + st.fam * 4, actDate: actDate()
    };
  }

  function page1(x, q, logo) {
    x.fillStyle = C.navy; x.fillRect(0, 0, W, 220);
    logoBox(x, logo, M, 56, 300, 108);
    put(x, "QUOTATION", W - M, 112, 54, 700, "#FFFFFF", { a: "right", f: SG, ls: "3px" });
    put(x, `Ref ${q.ref}`, W - M, 152, 26, 500, C.light, { a: "right" });
    put(x, q.date, W - M, 188, 26, 500, C.light, { a: "right" });

    put(x, "PREPARED FOR", M, 300, 22, 600, C.blue, { ls: "4px" });
    const z = fit(x, q.company, W - 2 * M, 48, 600, SG);
    put(x, q.company, M, 356, z, 600, C.ink, { f: SG });
    put(x, `${q.name}  ·  ${q.email}`, M, 402, 28, 500, C.mute);

    // table
    const y0 = 470, cols = { plan: M + 28, cov: 360, qty: 620, unit: 780, total: W - M - 28 };
    rr(x, M, y0, W - 2 * M, 72, 14, C.sky);
    [["PLAN", cols.plan, "left"], ["COVERAGE", cols.cov, "left"], ["QUANTITY", cols.qty, "left"], ["UNIT PRICE", cols.unit, "left"], ["TOTAL", cols.total, "right"]]
      .forEach(([s, px, a]) => put(x, s, px, y0 + 45, 20, 600, C.mute, { a, ls: "2px" }));
    let ry = y0 + 72;
    q.lines.forEach((l, i) => {
      rr(x, M, ry + 10, W - 2 * M, 130, 14, null, C.line);
      put(x, q.plan, cols.plan, ry + 88, 36, 600, C.ink, { f: SG });
      put(x, COVNAME[l.cov], cols.cov, ry + 78, 26, 600, C.ink);
      put(x, `${USERS[l.cov]} user${USERS[l.cov] > 1 ? "s" : ""} each`, cols.cov, ry + 112, 24, 500, C.mute);
      put(x, l.qty.toLocaleString("en-US"), cols.qty, ry + 90, 34, 600, C.ink, { f: SG });
      if (l.std) { put(x, fmt(l.std), cols.unit, ry + 66, 24, 500, C.mute); const w = x.measureText(fmt(l.std)).width; x.strokeStyle = C.mute; x.lineWidth = 2; x.beginPath(); x.moveTo(cols.unit, ry + 58); x.lineTo(cols.unit + w, ry + 58); x.stroke(); }
      put(x, `${fmt(l.unit)} EGP`, cols.unit, ry + 106, 34, 700, C.blue, { f: SG });
      put(x, `${fmt(l.sub)} EGP`, cols.total, ry + 90, 34, 600, C.ink, { a: "right", f: SG });
      ry += 134;
    });
    if (q.save > 0) { put(x, `Limited-time discount: you save ${fmt(q.save)} EGP against the standard Shamel price.`, M + 28, ry + 44, 26, 600, C.blue); ry += 60; }

    // total box
    const by = ry + 50;
    rr(x, M, by, W - 2 * M, 200, 28, C.blue);
    put(x, "FINAL TOTAL", M + 48, by + 70, 24, 600, "#DCE9FF", { ls: "4px" });
    put(x, `${q.n.toLocaleString("en-US")} employees · ${q.people.toLocaleString("en-US")} people covered`, M + 48, by + 130, 30, 500, "#FFFFFF");
    put(x, `${fmt(q.total)} EGP`, W - M - 48, by + 135, 84, 700, "#FFFFFF", { a: "right", f: SG });

    // notes
    let ny = by + 270;
    put(x, "TERMS OF THIS QUOTATION", M, ny, 22, 600, C.blue, { ls: "4px" }); ny += 20;
    const notes = [
      "Prices are in Egyptian pounds (EGP) per subscriber.",
      "An individual plan covers 1 user. A family plan covers up to 4 users.",
      q.planKey === "shamel" ? `Shamel pricing tier applied: ${q.n >= THRESHOLD ? "50 employees or more" : "fewer than 50 employees"} (${q.n.toLocaleString("en-US")} in this order).` : "Mini Shamel pricing is the same for every company size.",
      "This discount is available for a limited time only.",
      `Quotation prepared on ${q.date}.`
    ];
    notes.forEach(s => { ny += 48; x.fillStyle = C.blue; x.beginPath(); x.arc(M + 8, ny - 9, 6, 0, 7); x.fill(); put(x, s, M + 34, ny, 28, 400, C.ink); });

    x.fillStyle = C.line; x.fillRect(M, H - 130, W - 2 * M, 2);
    put(x, "Shamel by Vezeeta  ·  Employee healthcare benefit", M, H - 80, 24, 500, C.mute);
  }

  async function buildPdf(q) {
    if (document.fonts) { try { await Promise.all([document.fonts.load(`700 52px "Space Grotesk"`), document.fonts.load(`600 30px "Space Grotesk"`), document.fonts.load(`400 28px Inter`), document.fonts.load(`600 28px Inter`)]); } catch (e) {} }
    if (!window.jspdf) { preload(); await (preload.p || loadScript(JSPDF)); }
    const logo = await loadImg(window.SHAMEL_LOGO || "assets/shamel.png");
    const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
    const [c1, x1] = mk(); page1(x1, q, logo); doc.addImage(c1.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 595.28, 841.89);
    return doc.output("blob");
  }

  async function save(blob, filename) {
    let dl = null;
    try { dl = window.claude && (await window.claude.use("downloads")); } catch (e) {}
    if (dl) { await dl.save({ filename, data: blob }); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ---- Word contract: the signed-off .docx template is filled with the form data ---- */
  const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const xesc = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const xtext = s => xesc(s).replace(/\r?\n/g, '</w:t><w:br/><w:t xml:space="preserve">');

  /* values for Appendix 1 (the subscription table) and the parties block */
  function contractFields(q) {
    return {
      COMPANY: q.company,
      REP: q.name,
      ACT: q.actDate,
      COUNT: q.lines.map(l => `${COVNAME[l.cov]} ${fmt(l.qty)}`).join("\n"),
      TYPE: q.plan,
      PRICES: q.lines.map(l => `${COVNAME[l.cov]} ${fmt(l.unit)}`).join("\n"),
      TOTAL: `${fmt(q.total)} EGP`,
      AMOUNT: `${fmt(q.total)} جنيه مصري`
    };
  }
  async function buildDocx(q) {
    if (!window.JSZip) { preloadZip(); await (preloadZip.p || loadScript(JSZIP)); }
    if (!window.JSZip) throw new Error("JSZip unavailable");
    const zip = await JSZip.loadAsync(window.SHAMEL_CONTRACT_DOCX, { base64: true });
    let doc = await zip.file("word/document.xml").async("string");
    const F = contractFields(q);
    Object.keys(F).forEach(k => { doc = doc.split("{{" + k + "}}").join(xtext(F[k])); });
    zip.file("word/document.xml", doc);
    return zip.generateAsync({ type: "blob", mimeType: DOCX_MIME, compression: "DEFLATE" });
  }

  let busy = false;
  async function run(kind) {
    if (busy) return;
    const isDoc = kind === "doc", b = isDoc ? btn : pdfBtn, what = isDoc ? "contract" : "quotation";
    if (st.ind + st.fam < 1) { hint.textContent = `Add at least one subscription to download the ${what}.`; hint.classList.add("err"); flash(b, "shake"); return; }
    const bad = validate(false);
    if (bad.length) { bad[0].focus(); hint.textContent = `Please complete your details to download the ${what}.`; hint.classList.add("err"); flash(b, "shake"); return; }
    hint.classList.remove("err"); busy = true; hint.textContent = "";
    if (isDoc) { btn.classList.add("busy"); label.textContent = "Preparing your files…"; } else { pdfBtn.disabled = true; pdfBtn.textContent = "Preparing quotation…"; }
    try {
      const q = quoteData();
      if (isDoc) {
        await save(await buildDocx(q), `Shamel-Contract-${q.ref}.docx`);
        await save(await buildPdf(q), `Shamel-Quotation-${q.ref}.pdf`);
        btn.classList.remove("busy"); btn.classList.add("done"); label.textContent = "Files ready";
        hint.textContent = `Contract and quotation ${q.ref} for ${fmt(q.total)} EGP. Review Appendix 1, then sign.`;
        setTimeout(() => { btn.classList.remove("done"); label.textContent = LABEL; }, 3500);
      } else {
        await save(await buildPdf(q), `Shamel-Quotation-${q.ref}.pdf`);
        hint.textContent = `Quotation ${q.ref} for ${fmt(q.total)} EGP.`;
      }
    } catch (e) {
      console.error("quote error", e);
      btn.classList.remove("busy"); label.textContent = LABEL;
      hint.classList.add("err");
      hint.textContent = e && e.code === "declined" ? "Download cancelled. Press the button to try again." : "Could not create the file. Please try again.";
    }
    pdfBtn.disabled = false; pdfBtn.textContent = PDFLABEL;
    busy = false;
  }
  const LABEL = label.textContent, PDFLABEL = pdfBtn.textContent;
  btn.addEventListener("click", () => run("doc"));
  pdfBtn.addEventListener("click", () => run("pdf"));

  render({ silent: true });
})();

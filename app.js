/* ---- Easy settings: fill these in and push ---- */
const CONFIG = {
  BOOKING_URL: "",        // e.g. "https://calendly.com/your-link" or "mailto:sales@example.com"
  TUTORIAL_URL: "",       // official Shamel app tutorial video link
  CONTACT_TEXT: "",       // e.g. "Kero Mamdouh · +20 1X XXX XXXX · name@company.com"

  /* Subscriber counter. Use ONE of the two options below, otherwise it shows the base number only. */
  SUBS_BASE: 2214236,     // starting number shown
    SUBS_API_URL: "",       // Option A (best): URL returning JSON like {"count": 183250}. Polled every 30s.
  SUBS_API_FIELD: "count",
  SUBS_TICK_SECONDS: 8    // Option B: how often (on average) the number steps up. Placeholder pace, not real data.
};

(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = n => Math.round(n).toLocaleString("en-US");

  /* config wiring */
  if (CONFIG.BOOKING_URL) { $$("[data-cta], #book").forEach(a => { a.href = CONFIG.BOOKING_URL; if (/^https?:/.test(CONFIG.BOOKING_URL)) a.target = "_blank", a.rel = "noopener"; }); }
  if (CONFIG.TUTORIAL_URL) { const t = $("#tutorial"); t.href = CONFIG.TUTORIAL_URL; t.target = "_blank"; t.rel = "noopener"; $("#tutorial-note").textContent = "Opens the official tutorial"; }
  if (CONFIG.CONTACT_TEXT) $("#contact-line").textContent = CONFIG.CONTACT_TEXT;

  /* nav + progress */
  const nav = $("#nav"), bar = $("#progress");
  const links = $$(".nav nav a");
  function onScroll() {
    nav.classList.toggle("solid", scrollY > 24);
    const h = document.documentElement;
    bar.style.width = (scrollY / (h.scrollHeight - innerHeight) * 100) + "%";
  }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const secObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(l => l.classList.toggle("active", l.getAttribute("href") === "#" + e.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  ["card", "how", "network", "employee", "plans"].forEach(id => secObs.observe($("#" + id)));

  /* reveal + count-up */
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function count(el) {
    const to = +el.dataset.count; if (reduce) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), d = 1300;
    (function step(t) { const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(to * e); if (p < 1) requestAnimationFrame(step); })(t0);
  }
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    $$("[data-count]", e.target).forEach(count);
    if (e.target.matches("[data-count]")) count(e.target);
    io.unobserve(e.target);
  }), { threshold: .15 });
  $$(".reveal").forEach(el => io.observe(el));
  $$("[data-count]").forEach(el => { if (!el.closest(".reveal")) io.observe(el); });
  const stepsObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add("in"); }), { threshold: .3 });
  stepsObs.observe($(".steps"));

  /* hero card tilt */
  const card = $("#tilt"), vis = $(".hero-visual");
  if (!reduce && matchMedia("(hover:hover)").matches) {
    vis.addEventListener("pointermove", e => {
      const r = vis.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      card.style.animation = "none";
      card.style.transform = `rotateY(${x * 22}deg) rotateX(${-y * 16}deg) rotate(-2deg)`;
    });
    vis.addEventListener("pointerleave", () => { card.style.animation = ""; card.style.transform = ""; });
  }

  /* network tabs */
  const tabs = $$(".tabs button"), figs = $$("#logos figure");
  tabs.forEach(b => b.addEventListener("click", () => {
    tabs.forEach(t => t.setAttribute("aria-selected", t === b));
    figs.forEach(f => f.classList.toggle("hide", b.dataset.tab !== "all" && f.dataset.g !== b.dataset.tab));
  }));

  /* ---- subscriber odometer ---- */
  const subsEl = $("#subs"), subsNote = $("#subs-note");
  const digitCols = [];
  function build(n) {
    const s = fmt(n); subsEl.textContent = ""; digitCols.length = 0;
    [...s].forEach(ch => {
      if (ch === ",") { const c = document.createElement("span"); c.className = "c"; c.textContent = ","; subsEl.appendChild(c); return; }
      const d = document.createElement("span"); d.className = "d";
      const col = document.createElement("span");
      for (let k = 0; k < 10; k++) { const i = document.createElement("i"); i.textContent = k; col.appendChild(i); }
      d.appendChild(col); subsEl.appendChild(d); digitCols.push(col);
    });
    show(n, true);
  }
  let shown = 0;
  function show(n, instant) {
    n = Math.round(n);
    if (fmt(n).replace(/\D/g, "").length !== digitCols.length) { build(n); return; }
    const ds = String(n).split("");
    digitCols.forEach((col, i) => {
      if (instant) col.style.transition = "none";
      col.style.transform = `translateY(${-ds[i] * 100 / 10}%)`;
      if (instant) { col.offsetHeight; col.style.transition = ""; }
    });
    subsEl.setAttribute("aria-label", fmt(n));
    if (!instant && n !== shown && !reduce) { subsEl.classList.remove("bump"); subsEl.offsetWidth; subsEl.classList.add("bump"); }
    shown = n;
  }
  function rollTo(target, ms) {
    if (reduce) { show(target); return; }
    const from = shown, t0 = performance.now();
    (function f(t) { const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3); show(from + (target - from) * e, true); if (p < 1) requestAnimationFrame(f); else show(target); })(t0);
  }
  const base = CONFIG.SUBS_BASE;
  build(0); shown = 0;
  const started = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; started.disconnect();
    if (CONFIG.SUBS_API_URL) {
      subsNote.textContent = "Live count"; $(".plus").style.display = "none";
      const pull = () => fetch(CONFIG.SUBS_API_URL, { cache: "no-store" }).then(r => r.json()).then(d => { const v = +d[CONFIG.SUBS_API_FIELD]; if (v > 0) { shown === 0 ? rollTo(v, 1600) : show(v); } }).catch(() => { if (!shown) rollTo(base, 1600); });
      pull(); setInterval(pull, 30000);
    } else if (CONFIG.SUBS_TICK_SECONDS > 0) {
      subsNote.textContent = "Estimated, updated continuously"; $("#plus").style.display = "none";
      let cur = base;
      rollTo(cur, 1600);
      // natural rhythm: mostly individuals joining, sometimes a company enrolling its team
      (function tick() {
        setTimeout(() => {
          cur += Math.random() < 0.15 ? 10 + Math.floor(Math.random() * 31) : 1 + Math.floor(Math.random() * 3);
          show(cur); tick();
        }, Math.max(1500, CONFIG.SUBS_TICK_SECONDS * 1000 * (0.4 + Math.random() * 1.2)));
      })();
    } else { rollTo(base, 1600); }
  }), { threshold: .5 });
  started.observe($(".live"));
})();

/* 3D scenes: reveal on view + pointer parallax */
(function(){
  const scenes=[...document.querySelectorAll("[data-scene]")];
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);}}),{threshold:.25});
  scenes.forEach(s=>{
    io.observe(s);
    const t=s.querySelector(".tilt3d");
    s.addEventListener("pointermove",e=>{const r=s.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;t.style.setProperty("--ry",(x*26).toFixed(1)+"deg");t.style.setProperty("--rx",(-y*18).toFixed(1)+"deg");});
    s.addEventListener("pointerleave",()=>{t.style.setProperty("--ry","0deg");t.style.setProperty("--rx","0deg");});
  });
})();

/* mobile sticky quote bar: shown after the hero, hidden near plans and the final CTA */
(function(){
  const bar=document.getElementById("mbar"); if(!bar) return;
  const hide=[document.getElementById("plans"),document.getElementById("contact")].filter(Boolean);
  const vis=new Set(); let past=false;
  const upd=()=>bar.classList.toggle("show",past&&vis.size===0);
  const io=new IntersectionObserver(es=>{es.forEach(e=>e.isIntersecting?vis.add(e.target):vis.delete(e.target));upd();},{threshold:.05});
  hide.forEach(s=>io.observe(s));
  addEventListener("scroll",()=>{const p=scrollY>innerHeight*.7;if(p!==past){past=p;upd();}},{passive:true});
})();

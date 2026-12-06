/* "Add your Employee": downloads the bulk subscriber Excel template. */
(function () {
  "use strict";
  const btn = document.getElementById("tpl-btn"), note = document.getElementById("tpl-msg");
  if (!btn) return;
  const MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const blob = () => { const bin = atob(window.SHAMEL_TEMPLATE_XLSX), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: MIME }); };
  async function save(b, name) {
    let dl = null;
    try { dl = window.claude && (await window.claude.use("downloads")); } catch (e) {}
    if (dl) { await dl.save({ filename: name, data: b }); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  btn.addEventListener("click", async () => {
    try { await save(blob(), "Shamel-Subscriber-Template.xlsx"); note.classList.remove("err"); note.textContent = "Template downloaded. Add one row per employee."; }
    catch (e) { note.classList.add("err"); note.textContent = e && e.code === "declined" ? "Download cancelled." : "Could not download the template. Please try again."; }
  });
})();

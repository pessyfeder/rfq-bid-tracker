// Hover (or focus, or tap) a coloured chip (table and details page) for a plain-language meaning. Uses explainFact() from facts.js.
(function () {
  var SEL = ".fact, .elig.chip, .chips .chip";
  var css = document.createElement("style");
  css.textContent = SEL.split(",").map(function (s) { return s.trim() + "{cursor:help}"; }).join("") +
    SEL.split(",").map(function (s) { s = s.trim(); return s + "{box-shadow:0 1px 2px rgba(15,23,42,.25),inset 0 -1px 0 rgba(15,23,42,.12);transition:transform .08s,box-shadow .08s,filter .08s;user-select:none}" +
      s + ":hover{filter:brightness(.94);box-shadow:0 2px 5px rgba(15,23,42,.3),inset 0 -1px 0 rgba(15,23,42,.12);transform:translateY(-1px)}" +
      s + ":active{transform:translateY(1px);box-shadow:inset 0 1px 3px rgba(15,23,42,.3)}" +
      s + ":focus-visible{outline:2px solid #2563eb;outline-offset:2px}"; }).join("") +
    ".chip-sel{outline:2px solid currentColor}" +
    "#chip-pop{position:absolute;z-index:900;max-width:320px;background:#fff;border:1px solid #cfd5de;border-radius:8px;box-shadow:0 6px 24px rgba(15,23,42,.2);padding:12px 14px;font:13px/1.45 system-ui,sans-serif;color:#2d3a48;font-weight:400}" +
    "#chip-pop b{display:block;margin-bottom:4px;color:#1f3a56}#chip-pop small{display:block;margin-top:8px;padding-top:6px;border-top:1px dashed #e4e4f0;color:#64748b;font-size:12px}";
  document.head.appendChild(css);
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var pop = null, cur = null, timer = 0;
  function close() { if (pop) { pop.remove(); pop = null; } if (cur) { cur.classList.remove("chip-sel"); cur = null; } }
  function keep() { clearTimeout(timer); }
  function later() { keep(); timer = setTimeout(close, 150); } // grace period to move the pointer into the popup
  function open(chip) {
    keep(); if (cur === chip) return; close();
    var label = (chip.getAttribute("data-key") || chip.textContent).replace(/^\s*[⚑⚠]\s*/, "").replace(/^Possible: /, "").trim();
    var key = label.replace(/^Must provide (\w)/, function (m, c) { return c.toUpperCase(); });
    var text = window.explainFact ? (window.explainFact(key) || window.explainFact(label)) : "";
    var why = (chip.getAttribute("data-why") || "").replace(/^Possible, keyword match: /, "");
    if (!text && /^(Who can bid|Restriction in the notice|Requirement noted in the notice|Stated in the notice title)$/.test(why)) why = "";
    pop = document.createElement("div"); pop.id = "chip-pop";
    if (!text && window.describeFact) text = window.describeFact(label);
    if (window.cleanLabel) label = window.cleanLabel(label);
    pop.innerHTML = "<b>" + esc(label) + "</b>" + esc(text || "The buyer lists this as a condition for bidders. Check that your company meets it before bidding.") +
      (why ? "<small>From the notice: " + esc(why) + "</small>" : "") +
      (chip.classList.contains("possible") ? "<small>Possible: matched by keyword only, the documents were not read.</small>" : "");
    document.body.appendChild(pop);
    var r = chip.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(r.left + scrollX, scrollX + document.documentElement.clientWidth - pop.offsetWidth - 8)) + "px";
    pop.style.top = (r.bottom + scrollY + 6) + "px";
    chip.classList.add("chip-sel"); cur = chip;
  }
  // Native title tooltips would cover the popup, so their text moves to data-why.
  function tag(root) {
    (root.matches && root.matches(SEL) ? [root] : []).concat([].slice.call(root.querySelectorAll ? root.querySelectorAll(SEL) : [])).forEach(function (el) {
      if (el.closest("#chip-pop")) return;
      var t = el.getAttribute("title");
      if (t && !el.hasAttribute("data-why")) el.setAttribute("data-why", t);
      el.removeAttribute("title");
      if (!el.hasAttribute("role")) { el.setAttribute("role", "button"); el.setAttribute("tabindex", "0"); }
    });
  }
  tag(document.body);
  new MutationObserver(function (ms) {
    ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) tag(n); }); });
  }).observe(document.body, { childList: true, subtree: true });
  function hit(t) { var c = t && t.closest && t.closest(SEL); return c && !c.closest("#chip-pop") ? c : null; }
  function inside(t) { return !!(t && t.closest && (t.closest("#chip-pop") || (cur && cur.contains(t)))); }
  document.addEventListener("mouseover", function (e) { var c = hit(e.target); if (c) open(c); else if (inside(e.target)) keep(); });
  document.addEventListener("mouseout", function (e) { if (pop && inside(e.target) && !inside(e.relatedTarget)) later(); });
  document.addEventListener("focusin", function (e) { var c = hit(e.target); if (c && c.matches(":focus-visible")) open(c); });
  document.addEventListener("focusout", function (e) { if (cur && e.target === cur) later(); });
  // Click/tap still opens it (touch screens have no hover) and does not trigger the row or link underneath.
  document.addEventListener("click", function (e) {
    var c = hit(e.target);
    if (c) { e.preventDefault(); e.stopPropagation(); open(c); return; }
    if (pop && !e.target.closest("#chip-pop")) close();
  }, true);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") close();
    else if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(SEL) && e.target.getAttribute("role") === "button") { e.preventDefault(); open(e.target); }
  });
  window.addEventListener("scroll", close, { passive: true });
})();

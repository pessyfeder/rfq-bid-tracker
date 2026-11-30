// "Ask me anything" button and chat panel, on the main page and the details pages. Answers come from POST /api/ask
// (ask.js). The conversation and whether the panel is open are kept in sessionStorage, so they carry over when you
// move between the list and a details page, and across the reload that follows a data refresh.
(function () {
  // The details side panel is a frame inside the main page, which already shows the bot. The single-file snapshot
  // and the static demo have no service to answer.
  if (window.parent !== window || window.__RFQ || window.__EXPLORE_TPL || /\.github\.io$/.test(location.hostname) || !/^https?:$/.test(location.protocol)) return;

  var KEY = "rfqAskBot", MAX_KEEP = 40;
  var st = { open: false, msgs: [], draft: "" };
  try {
    var saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (saved && Array.isArray(saved.msgs)) st = { open: !!saved.open, msgs: saved.msgs, draft: String(saved.draft || "") };
  } catch (e) {}
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  var css = document.createElement("style");
  css.textContent =
    "#ab-btn,#ab{position:fixed;right:20px;bottom:20px;z-index:1100;font:14px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif}" + // above the details side panel (1001)
    "#ab-btn{border:0;border-radius:999px;background:#4338ca;color:#fff;font-weight:700;padding:12px 18px;cursor:pointer;box-shadow:0 6px 20px rgba(49,46,129,.35)}#ab-btn:hover{background:#312e81}" +
    "#ab{display:flex;flex-direction:column;width:min(380px,calc(100vw - 24px));height:min(540px,calc(100vh - 40px));background:#fff;color:#1f3347;border:1px solid #d9dcf5;border-radius:14px;overflow:hidden;box-shadow:0 14px 44px rgba(15,23,42,.3)}" +
    "#ab[hidden],#ab-btn[hidden]{display:none}" +
    "#ab .ab-h{display:flex;align-items:center;gap:8px;padding:10px 12px 10px 14px;background:#312e81;color:#fff}#ab .ab-h b{margin-right:auto}" +
    "#ab .ab-h button{border:0;background:none;color:#fff;cursor:pointer;font:inherit;font-size:12px;padding:2px 6px;opacity:.85}#ab .ab-h button:hover{opacity:1;text-decoration:underline}#ab .ab-h .ab-x{font-size:20px;line-height:1}" +
    "#ab .ab-log{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:12px;display:flex;flex-direction:column;gap:8px;background:#fafbff}" +
    "#ab .ab-m{max-width:88%;padding:8px 11px;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere}" +
    "#ab .ab-m.user{align-self:flex-end;background:#4338ca;color:#fff}#ab .ab-m.assistant{align-self:flex-start;background:#fff;border:1px solid #e4e4f0}#ab .ab-m.error{align-self:flex-start;background:#fdecea;color:#b3261e}" +
    "#ab .ab-m a{color:#4338ca;font-weight:600}#ab .ab-note{color:#64748b;font-size:12.5px}" +
    "#ab form{display:flex;gap:6px;padding:8px;border-top:1px solid #e4e4f0}" +
    "#ab textarea{flex:1;min-width:0;resize:none;border:1px solid #d3dbe4;border-radius:8px;padding:7px 9px;font:inherit;color:#1f3347}#ab textarea:focus{outline:2px solid #4338ca55;border-color:#4338ca}" +
    "#ab form button{border:0;border-radius:8px;background:#4338ca;color:#fff;font:inherit;font-weight:600;padding:0 14px;cursor:pointer}#ab form button:disabled{opacity:.5;cursor:default}" +
    "#ab .ab-foot{padding:0 10px 8px;color:#64748b;font-size:11px}";
  document.head.appendChild(css);

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var btn = el("button", null, "Ask me anything"); btn.id = "ab-btn"; btn.type = "button";
  var box = el("div"); box.id = "ab"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Ask me anything");
  var head = el("div", "ab-h"), clear = el("button", null, "Clear"), shut = el("button", "ab-x", "×");
  clear.type = shut.type = "button"; shut.setAttribute("aria-label", "Close");
  head.appendChild(el("b", null, "Ask me anything")); head.appendChild(clear); head.appendChild(shut);
  var logEl = el("div", "ab-log"); logEl.setAttribute("aria-live", "polite");
  var form = el("form"), input = el("textarea"), send = el("button", null, "Send");
  input.rows = 2; input.maxLength = 1000; input.placeholder = "Ask about open bids…"; input.setAttribute("aria-label", "Your question");
  form.appendChild(input); form.appendChild(send);
  box.appendChild(head); box.appendChild(logEl); box.appendChild(form);
  box.appendChild(el("div", "ab-foot", "AI answers can be wrong. Confirm details in the notice."));
  document.body.appendChild(btn); document.body.appendChild(box);

  var busy = false, failed = "", run = 0;
  window.askBotBusy = function () { return busy; }; // the main page holds its after-refresh reload while a question is out

  // The request the user is looking at: the details page's own, or the one open in the main page's side panel.
  function currentId() {
    var q = location.search;
    var panel = document.querySelector("#dp.on #dp-full");
    if (panel) q = panel.getAttribute("href") || "";
    var m = /[?&]id=([^&#]*)/.exec(q);
    try { return m ? decodeURIComponent(m[1]) : null; } catch (e) { return null; }
  }

  // Reply text with [[id]] turned into links to the details page. Built as DOM nodes: nothing is read as HTML.
  function fill(node, m) {
    var parts = String(m.text).split(/\[\[([^\[\]]{1,120})\]\]/);
    parts.forEach(function (p, i) {
      if (i % 2 === 0) { if (p) node.appendChild(document.createTextNode(p)); return; }
      var title = m.links && Object.prototype.hasOwnProperty.call(m.links, p) ? m.links[p] : null;
      if (!title) { node.appendChild(document.createTextNode(p)); return; }
      var a = el("a", null, "view"); a.href = "explore.html?id=" + encodeURIComponent(p); a.title = title;
      node.appendChild(document.createTextNode("(")); node.appendChild(a); node.appendChild(document.createTextNode(")"));
    });
  }

  function draw() {
    logEl.textContent = "";
    if (!st.msgs.length) logEl.appendChild(el("div", "ab-note", currentId()
      ? "Ask about this request, for example: “What do I need to bid on this?” or “Are there similar ones?”"
      : "Ask about the open bids, for example: “Janitorial work in New Jersey closing soon” or “What is a bid bond?”"));
    st.msgs.forEach(function (m) { var d = el("div", "ab-m " + (m.role === "user" ? "user" : "assistant")); if (m.role === "user") d.textContent = m.text; else fill(d, m); logEl.appendChild(d); });
    var last = st.msgs[st.msgs.length - 1];
    if (busy) logEl.appendChild(el("div", "ab-note", "Thinking…"));
    else if (failed) logEl.appendChild(el("div", "ab-m error", failed));
    else if (last && last.role === "user") logEl.appendChild(el("div", "ab-note", "That question was not answered (the page changed). Send it again."));
    send.disabled = busy;
    logEl.scrollTop = logEl.scrollHeight;
  }

  function show(open) {
    st.open = open; save();
    box.hidden = !open; btn.hidden = open;
    if (open) draw();
  }

  function submit() {
    var q = input.value.trim();
    if (!q || busy) return;
    // an unanswered earlier question is replaced, not sent twice
    if (st.msgs.length && st.msgs[st.msgs.length - 1].role === "user") st.msgs.pop();
    st.msgs.push({ role: "user", text: q });
    st.msgs = st.msgs.slice(-MAX_KEEP);
    input.value = st.draft = ""; failed = ""; busy = true; save(); draw();
    var mine = ++run;
    fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: st.msgs.slice(-10).map(function (m) { return { role: m.role, text: m.text }; }), currentId: currentId() }) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.answer) throw new Error(r.status === 404 ? "The assistant is not available yet: restart the RFQ service." : j.error || "The assistant could not answer.");
          return j;
        });
      })
      .then(function (j) {
        if (mine !== run) return; // cleared meanwhile
        busy = false; st.msgs.push({ role: "assistant", text: j.answer, links: j.links || {} }); save(); draw();
      })
      .catch(function (e) {
        if (mine !== run) return;
        busy = false; failed = /Failed to fetch|NetworkError/i.test(e.message) ? "Could not reach the service. Is it running?" : e.message;
        if (!input.value) input.value = st.draft = q; // ready to send again
        save(); draw();
      });
  }

  btn.addEventListener("click", function () { show(true); input.focus(); });
  shut.addEventListener("click", function () { show(false); });
  clear.addEventListener("click", function () { run++; st.msgs = []; busy = false; failed = ""; save(); draw(); input.focus(); });
  form.addEventListener("submit", function (e) { e.preventDefault(); submit(); });
  input.addEventListener("input", function () { st.draft = input.value; save(); });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
  // Keys and clicks inside the chat stay here: Escape closes the chat, not the details side panel behind it.
  box.addEventListener("keydown", function (e) { if (e.key === "Escape") show(false); e.stopPropagation(); });

  var cut = st.msgs[st.msgs.length - 1]; // a question interrupted by leaving the page: ready to send again
  input.value = st.draft || (cut && cut.role === "user" ? cut.text : "");
  show(st.open);
})();

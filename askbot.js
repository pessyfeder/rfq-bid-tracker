// "Ask me anything" button and chat panel, on the main page and the details pages (hidden while the setup wizard is up). It first asks which request the
// user means (GET /api/ask/find), then answers questions about that one (POST /api/ask, ask.js). While the panel is open, the conversation is kept in sessionStorage, so it carries over when you
// move between the list and a details page, and across the reload that follows a data refresh. Closing the panel clears it; a link on reopening brings it back.
(function () {
  // The details side panel is a frame inside the main page, which already shows the bot. The static demo has no service
  // to answer. The published snapshot has none either: there the page asks Claude itself (the artifact's `sample`
  // capability, on the viewer's account), and the bot appears only where that is offered.
  var SNAP = !!window.__SNAPSHOT, sample = null;
  if (window.__RFQ) return;
  if (SNAP) {
    if (window.claude && window.__ASK) window.claude.use("sample").then(function (s) { if (s) { sample = s; start(); } });
  } else if (window.parent === window && !/\.github\.io$/.test(location.hostname) && /^https?:$/.test(location.protocol)) start();

  function start() {

  var KEY = "rfqAskBot", MAX_KEEP = 40;
  // One-click questions about the chosen request, listed in their own "Suggested prompts" box until each is answered.
  var SAMPLES = ["When is it due, and how do I submit?", "What exactly are they asking for?", "Who can bid on this?", "Are bonds or insurance required?", "Who do I contact with questions?"];
  var st = { open: false, rfq: null, msgs: [], draft: "", prev: null }; // rfq: { id, title } once chosen; prev: the conversation last closed
  try {
    var saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (saved && Array.isArray(saved.msgs)) st = { open: !!saved.open, rfq: saved.rfq && saved.rfq.id ? saved.rfq : null, msgs: saved.rfq ? saved.msgs : [], draft: String(saved.draft || ""), prev: saved.prev && saved.prev.rfq && Array.isArray(saved.prev.msgs) ? saved.prev : null };
  } catch (e) {}
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  var css = document.createElement("style");
  css.textContent =
    "#ab-btn,#ab{position:fixed;right:20px;z-index:1100;font:14px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif}" + // above the details side panel (1001)
    "#ab-btn{top:30%;transform:translateY(-50%)}#ab{top:max(16px,calc((100vh - 540px) * .4))}" + // button in the upper third, panel a bit above the middle
    "#ab-btn{border:0;border-radius:18px;background:#4338ca;color:#fff;font-weight:700;padding:11px 18px;cursor:pointer;box-shadow:0 6px 20px rgba(49,46,129,.35)}#ab-btn:hover{background:#312e81}" +
    "#ab-btn::after{content:'';position:absolute;right:14px;top:100%;border-top:11px solid #4338ca;border-left:14px solid transparent}#ab-btn:hover::after{border-top-color:#312e81}" + // the bubble's tail
    "#ab{display:flex;flex-direction:column;width:min(380px,calc(100vw - 24px));height:min(540px,calc(100vh - 32px));background:#fff;color:#1f3347;border:1px solid #d9dcf5;border-radius:14px;overflow:hidden;box-shadow:0 14px 44px rgba(15,23,42,.3)}" +
    "#ab[hidden],#ab-btn[hidden]{display:none}" +
    "body.wz-open #ab,body.wz-open #ab-btn{display:none}" + // not on the setup wizard's pages (wizard.js)
    "#ab .ab-h{display:flex;align-items:center;gap:8px;padding:10px 12px 10px 14px;background:#312e81;color:#fff}#ab .ab-h b{margin-right:auto}" +
    "#ab .ab-h button{border:0;background:none;color:#fff;cursor:pointer;font:inherit;font-size:12px;padding:2px 6px;opacity:.85}#ab .ab-h button:hover{opacity:1;text-decoration:underline}#ab .ab-h .ab-x{font-size:20px;line-height:1}" +
    "#ab .ab-log{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:12px;display:flex;flex-direction:column;gap:8px;background:#fafbff}" +
    "#ab .ab-m{max-width:88%;padding:8px 11px;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere}" +
    "#ab .ab-m.user{align-self:flex-end;background:#4338ca;color:#fff}#ab .ab-m.assistant{align-self:flex-start;background:#fff;border:1px solid #e4e4f0}#ab .ab-m.error{align-self:flex-start;background:#fdecea;color:#b3261e}" +
    "#ab .ab-back{flex:none;align-self:flex-start;border:0;background:none;color:#4338ca;font:inherit;text-decoration:underline;cursor:pointer;padding:0}"+
    "#ab .ab-m a{color:#4338ca;font-weight:600}#ab .ab-note{color:#64748b;font-size:12.5px}" +
    "#ab .ab-pick{flex:none;text-align:left;border:1px solid #d9dcf5;border-radius:10px;background:#fff;color:#1f3347;font:inherit;padding:7px 10px;cursor:pointer}#ab .ab-pick:hover{border-color:#4338ca;background:#eef0ff}#ab .ab-pick small{display:block;color:#64748b}" +
    // set apart from the conversation: a tinted, headed box, so the prompts don't read as part of the answer above
    "#ab .ab-sug{flex:none;display:flex;flex-direction:column;gap:6px;margin-top:10px;padding:10px;border:1px dashed #a5a8e0;border-radius:12px;background:#eef0ff}#ab .ab-sug-h{color:#312e81;font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}" +
    "#ab .ab-about{display:flex;gap:8px;align-items:baseline;padding:7px 12px;background:#eef0ff;border-bottom:1px solid #d9dcf5;font-size:12.5px}#ab .ab-about[hidden]{display:none}#ab .ab-about a{flex:1;min-width:0;color:#312e81;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ab .ab-about button{border:0;background:none;color:#4338ca;font:inherit;cursor:pointer;text-decoration:underline;padding:0}" +
    "#ab form{display:flex;gap:6px;padding:8px;border-top:1px solid #e4e4f0}" +
    "#ab textarea{flex:1;min-width:0;resize:none;border:1px solid #d3dbe4;border-radius:8px;padding:7px 9px;font:inherit;color:#1f3347}#ab textarea:focus{outline:2px solid #4338ca55;border-color:#4338ca}" +
    "#ab form button{border:0;border-radius:8px;background:#4338ca;color:#fff;font:inherit;font-weight:600;padding:0 14px;cursor:pointer}#ab form button:disabled{opacity:.5;cursor:default}" +
    "#ab .ab-foot{padding:0 10px 8px;color:#64748b;font-size:11px}" +
    // moved by its header, sized by its edges and corners
    "#ab .ab-h{cursor:move;touch-action:none;user-select:none}#ab .ab-h button{cursor:pointer}" +
    "#ab .ab-rs{position:absolute;z-index:1;touch-action:none}" +
    "#ab .ab-n,#ab .ab-s{left:0;right:0;height:5px;cursor:ns-resize}#ab .ab-e,#ab .ab-w{top:0;bottom:0;width:5px;cursor:ew-resize}" +
    "#ab .ab-n,#ab .ab-ne,#ab .ab-nw{top:0}#ab .ab-s,#ab .ab-se,#ab .ab-sw{bottom:0}#ab .ab-e,#ab .ab-ne,#ab .ab-se{right:0}#ab .ab-w,#ab .ab-nw,#ab .ab-sw{left:0}" +
    "#ab .ab-ne,#ab .ab-nw,#ab .ab-se,#ab .ab-sw{width:18px;height:18px;z-index:2}#ab .ab-ne,#ab .ab-sw{cursor:nesw-resize}#ab .ab-nw,#ab .ab-se{cursor:nwse-resize}" +
    "#ab .ab-se::after{content:'';position:absolute;right:5px;bottom:5px;width:6px;height:6px;border-right:2px solid #8b90c9;border-bottom:2px solid #8b90c9}"; // the visible grip
  document.head.appendChild(css);

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var btn = el("button", null, "Ask me anything"); btn.id = "ab-btn"; btn.type = "button";
  var box = el("div"); box.id = "ab"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Ask me anything");
  var head = el("div", "ab-h"), clear = el("button", null, "Clear"), shut = el("button", "ab-x", "×");
  clear.type = shut.type = "button"; shut.setAttribute("aria-label", "Close");
  head.appendChild(el("b", null, "Ask me anything")); head.appendChild(clear); head.appendChild(shut);
  var about = el("div", "ab-about"), aboutLink = el("a"), change = el("button", null, "Change RFQ"); change.type = "button";
  about.appendChild(aboutLink); about.appendChild(change);
  var logEl = el("div", "ab-log"); logEl.setAttribute("aria-live", "polite");
  var form = el("form"), input = el("textarea"), send = el("button", null, "Send");
  input.rows = 2; input.maxLength = 1000;
  form.appendChild(input); form.appendChild(send);
  box.appendChild(head); box.appendChild(about); box.appendChild(logEl); box.appendChild(form);
  box.appendChild(el("div", "ab-foot", "AI answers can be wrong. Confirm details in the notice." + (SNAP ? " Questions use your Claude account." : "")));
  document.body.appendChild(btn); document.body.appendChild(box);

  // Where the user put the panel and how big they made it: { x, y, w, h }, or null for the usual spot. Kept in
  // localStorage, so it outlasts the conversation. Double-clicking the header goes back to the usual spot.
  var GEO = "rfqAskBotBox", MIN_W = 280, MIN_H = 320, geo = null;
  try {
    var g = JSON.parse(localStorage.getItem(GEO) || "null");
    if (g && [g.x, g.y, g.w, g.h].every(isFinite)) geo = g;
  } catch (e) {}
  function saveGeo() { try { if (geo) localStorage.setItem(GEO, JSON.stringify(geo)); else localStorage.removeItem(GEO); } catch (e) {} }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(v, hi)); }
  function viewW() { return document.documentElement.clientWidth; }
  function viewH() { return window.innerHeight; }

  // A smaller window pulls the panel back on screen without forgetting the chosen place.
  function place() {
    var s = box.style;
    if (!geo) { s.left = s.top = s.right = s.width = s.height = ""; return; }
    var w = Math.min(Math.max(geo.w, MIN_W), viewW()), h = Math.min(Math.max(geo.h, MIN_H), viewH());
    s.right = "auto"; s.width = w + "px"; s.height = h + "px";
    s.left = clamp(geo.x, 0, viewW() - w) + "px"; s.top = clamp(geo.y, 0, viewH() - h) + "px";
  }

  // Follow the pointer from a press on the header (edges "") or on a resize handle (edges like "n" or "se").
  function grab(handle, edges) {
    handle.addEventListener("pointerdown", function (down) {
      if (down.button !== 0 || down.target.closest("button")) return;
      down.preventDefault(); // no text selection while dragging
      var r = box.getBoundingClientRect();
      function move(e) {
        var dx = e.clientX - down.clientX, dy = e.clientY - down.clientY;
        if (!dx && !dy && !geo) return; // a plain click leaves the panel in its usual spot
        var x = r.left, y = r.top, w = r.width, h = r.height;
        if (!edges) { x = clamp(x + dx, 0, viewW() - w); y = clamp(y + dy, 0, viewH() - h); }
        if (edges.indexOf("e") >= 0) w = clamp(w + dx, MIN_W, viewW() - x);
        if (edges.indexOf("s") >= 0) h = clamp(h + dy, MIN_H, viewH() - y);
        if (edges.indexOf("w") >= 0) { x = clamp(x + dx, 0, r.right - MIN_W); w = r.right - x; }
        if (edges.indexOf("n") >= 0) { y = clamp(y + dy, 0, r.bottom - MIN_H); h = r.bottom - y; }
        geo = { x: x, y: y, w: w, h: h };
        place();
      }
      function up() {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("lostpointercapture", up);
        saveGeo();
      }
      handle.setPointerCapture(down.pointerId); // keeps the drag going over the details side panel's frame
      handle.addEventListener("pointermove", move);
      handle.addEventListener("lostpointercapture", up);
    });
  }

  head.title = "Drag to move. Double-click to reset.";
  grab(head, "");
  ["n", "s", "e", "w", "ne", "nw", "se", "sw"].forEach(function (edges) {
    var handle = el("div", "ab-rs ab-" + edges); handle.setAttribute("aria-hidden", "true");
    box.appendChild(handle);
    grab(handle, edges);
  });
  head.addEventListener("dblclick", function (e) { if (!e.target.closest("button")) { geo = null; saveGeo(); place(); } });
  window.addEventListener("resize", place);
  place();

  var busy = false, failed = "", run = 0;
  var pick = null; // the last lookup while choosing: { q, total, choices }
  var here = null; // the request on screen, offered as a one-click choice: { id, title }
  window.askBotBusy = function () { return busy; }; // the main page holds its after-refresh reload while a question is out

  // The request the user is looking at: the details page's own, or the one open in the main page's side panel.
  function currentId() {
    var q = location.search;
    var panel = document.querySelector("#dp.on #dp-full");
    if (panel) q = panel.getAttribute("href") || "";
    var m = /[?&]id=([^&#]*)/.exec(q);
    try { return m ? decodeURIComponent(m[1]) : null; } catch (e) { return null; }
  }

  function bubble(cls, text, tag) { var d = el(tag || "div", cls, text); logEl.appendChild(d); return d; }

  // The same headline the list and details page show (shared.js listTitle).
  function headline(r) {
    try { if (window.listTitle) return window.listTitle(r); } catch (e) {}
    return r.plainTitle || r.title;
  }

  function choiceButton(c, label) {
    var b = el("button", "ab-pick", label || c.title); b.type = "button";
    var info = [c.agency, c.where, c.due && (/^\d/.test(c.due) ? "due " + c.due : c.due), c.id].filter(Boolean).join(" · ");
    if (!label) b.appendChild(el("small", null, info));
    b.addEventListener("click", function () { choose(c); });
    logEl.appendChild(b);
  }

  function sampleButton(q, list) {
    var b = el("button", "ab-pick", q); b.type = "button";
    b.addEventListener("click", function () { input.value = q; submit(); input.focus(); });
    list.appendChild(b);
  }

  // Offer the request the user has on screen, once its title is known.
  function lookHere() {
    var id = currentId();
    if (!id) { here = null; return; }
    if (here && here.id === id) return;
    here = { id: id, title: "" };
    lookup(id).then(function (r) {
      if (!r || !here || here.id !== id) return;
      here.title = headline(r);
      if (st.open && !st.rfq) draw();
    }).catch(function () {});
  }

  function draw() {
    logEl.textContent = "";
    about.hidden = !st.rfq;
    input.placeholder = st.rfq ? "Ask something else…" : "Full title or link…";
    input.setAttribute("aria-label", st.rfq ? "Ask something else" : "Which RFQ");
    bubble("ab-m assistant", "Which RFQ would you like to ask me about?");
    if (st.rfq) {
      aboutLink.textContent = aboutLink.title = st.rfq.title;
      if (!SNAP) aboutLink.href = "explore.html?id=" + encodeURIComponent(st.rfq.id); // the snapshot has no such page: plain text
      bubble("ab-m user", st.rfq.title);
      bubble("ab-m assistant", st.msgs.length ? "Got it." : "Got it. What would you like to know?");
      st.msgs.forEach(function (m) { bubble("ab-m " + (m.role === "user" ? "user" : "assistant"), m.text); });
    } else if (pick) {
      bubble("ab-m user", pick.q);
      if (!pick.choices.length) bubble("ab-m assistant", "I couldn't find an open request with that exact title or link. Copy the complete title, or paste the link.");
      else {
        bubble("ab-m assistant", pick.total > pick.choices.length ? pick.total + " requests share that. Here are " + pick.choices.length + "; if yours isn't one, open it in the list and choose it here." : "Is it this one? Pick it.");
        pick.choices.forEach(function (c) { choiceButton(c); });
      }
    } else {
      bubble("ab-note", "Paste its complete title or its link.");
      if (here && here.title) choiceButton(here, "The one I'm viewing: " + here.title);
      if (st.prev) {
        var back = bubble("ab-back", "Restore previous conversation", "button");
        back.type = "button";
        back.addEventListener("click", restore);
      }
    }
    var last = st.msgs[st.msgs.length - 1];
    if (busy) bubble("ab-note", st.rfq ? "Thinking…" : "Looking…");
    else if (failed) bubble("ab-m error", failed);
    else if (last && last.role === "user") bubble("ab-note", "That question was not answered (the page changed). Send it again.");
    var answer = null; // the newest answer, kept in view above the list that follows it
    if (st.rfq && !busy) {
      if (last && last.role === "assistant") answer = logEl.lastChild;
      // an unanswered (failed) question stays on the list, ready to click again
      var left = SAMPLES.filter(function (q) { return !st.msgs.some(function (m, i) { return m.role === "user" && m.text === q && st.msgs[i + 1]; }); });
      if (left.length) {
        var list = bubble("ab-sug");
        list.setAttribute("role", "group"); list.setAttribute("aria-label", "Suggested prompts");
        list.appendChild(el("div", "ab-sug-h", "Suggested prompts"));
        left.forEach(function (q) { sampleButton(q, list); });
      }
    }
    send.disabled = busy;
    logEl.scrollTop = pick && !st.rfq ? 0 : logEl.scrollHeight;
    if (answer) logEl.scrollTop = Math.min(logEl.scrollTop, answer.offsetTop - logEl.offsetTop - 12);
  }

  function show(open) {
    st.open = open;
    if (!open) { // closing ends the conversation: reopening starts fresh
      // kept for the restore link; closing without choosing a request leaves the earlier one there
      if (st.rfq) st.prev = { rfq: st.rfq, msgs: st.msgs, draft: st.draft || input.value };
      wipe();
    }
    save();
    box.hidden = !open; btn.hidden = open;
    if (open) { if (!st.rfq) lookHere(); draw(); }
  }

  // Forget the conversation. A reply still on its way is ignored.
  function wipe() {
    run++; st.rfq = null; st.msgs = []; st.draft = input.value = ""; pick = null; busy = false; failed = ""; here = null;
  }

  // Start over: ask which request again.
  function reset() {
    wipe(); st.prev = null; save(); lookHere(); draw(); input.focus();
  }

  function choose(c) {
    run++; st.rfq = { id: c.id, title: c.title }; st.msgs = []; pick = null; busy = false; failed = "";
    save(); draw(); input.focus();
  }

  function restore() {
    var p = st.prev;
    if (!p) return;
    wipe(); st.rfq = p.rfq; st.msgs = p.msgs; st.prev = null;
    var last = st.msgs[st.msgs.length - 1]; // a question closed on before its answer: ready to send again
    input.value = st.draft = p.draft || (last && last.role === "user" ? last.text : "");
    save(); draw(); input.focus();
  }

  // Where requests and answers come from: the service, or in the snapshot the data in the page and Claude.
  function lookup(id) {
    if (SNAP) return Promise.resolve(local().filter(function (r) { return r.id === id; })[0] || null);
    return fetch("/api/rfqs/" + encodeURIComponent(id)).then(function (r) { return r.ok ? r.json() : null; });
  }

  function findRequest(q) {
    if (SNAP) return new Promise(function (done) { done(window.__ASK.find(q, local())); });
    return fetch("/api/ask/find?q=" + encodeURIComponent(q)).then(function (r) { return reply(r, function (j) { return Array.isArray(j.choices); }); });
  }

  function answerAbout(messages, rfqId) {
    if (SNAP) return askClaude(messages, rfqId);
    return fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: messages, rfqId: rfqId }) })
      .then(function (r) { return reply(r, function (j) { return j.answer; }); });
  }

  // The page's own records in the shape the service gives them (service/feed.js normalize), for ask.js.
  var records = null;
  function local() {
    if (records) return records;
    records = (window.RFQS || []).map(function (r) {
      var d = r.details || {}, e = r.valueEst, year = Number(String(r.due || "").slice(0, 4));
      var amount = typeof r.value === "number" && r.value > 0 ? r.value : e && e.kind === "stated" && e.amount > 0 ? e.amount : null;
      return Object.assign({}, r, {
        url: r.rfqUrl, sourceUrl: r.rfqUrl, region: d.region || null, restriction: d.restriction || null, requirements: d.requirements || [],
        warnings: d.warnings || [], contact: d.contact || null, value: { amount: amount },
        hasRealDeadline: year > 0 && year < 2099 && Date.parse(r.due) - Date.now() <= 3 * 365 * 86400000
      });
    });
    return records;
  }

  // What ask.js does on the server, with the same instructions and data, through the viewer's Claude.
  function askClaude(messages, rfqId) {
    return lookup(rfqId).then(function (rfq) {
      if (!rfq) throw new Error("That request is not in this snapshot. Press \"Change RFQ\" to pick another.");
      var turns = window.__ASK.cleanTurns(messages), question = turns.pop().text;
      var data = { today: new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()), request: window.__ASK.full(rfq) };
      var input = [{ role: "user", content: window.__ASK.SYSTEM }].concat(turns.map(function (t) { return { role: t.role, content: t.text }; }));
      input.push({ role: "user", content: "<data>\n" + JSON.stringify(data).replace(/</g, "\\u003c") + "\n</data>\n\nQuestion: " + question });
      return sample(input, { cache: false }).then(function (res) {
        return { answer: res.text.trim() + (res.truncated ? "\n(The reply was cut off.)" : "") };
      }, function (e) {
        var why = { not_granted: "This page has not been allowed to use Claude, so it cannot answer. Reload the page to be asked again.",
          sampling_disabled: "Claude is not available for this account.", session_expired: "Sign in to Claude again, then resend your question.",
          rate_limited: "Too many questions just now, or your Claude usage limit is reached. Try again later.", refused: "I can't help with that question." };
        throw new Error(why[e && e.code] || "The assistant could not answer just now. Please try again.");
      });
    });
  }

  // The reply of a service call, or an Error worth showing.
  function reply(r, ok) {
    return r.json().catch(function () { return {}; }).then(function (j) {
      if (!r.ok || !ok(j)) throw new Error(r.status === 404 ? "The assistant is not available yet: restart the RFQ service." : j.error || "The assistant could not answer.");
      return j;
    });
  }

  function submit() {
    var q = input.value.trim();
    if (!q || busy) return;
    var choosing = !st.rfq, mine = ++run;
    if (!choosing) {
      // an unanswered earlier question is replaced, not sent twice
      if (st.msgs.length && st.msgs[st.msgs.length - 1].role === "user") st.msgs.pop();
      st.msgs.push({ role: "user", text: q });
      st.msgs = st.msgs.slice(-MAX_KEEP);
    } else pick = null;
    input.value = st.draft = ""; failed = ""; busy = true; save(); draw();
    var call = choosing ? findRequest(q)
      : answerAbout(st.msgs.slice(-10).map(function (m) { return { role: m.role, text: m.text }; }), st.rfq.id);
    call
      .then(function (j) {
        if (mine !== run) return; // cleared meanwhile
        busy = false;
        if (choosing) pick = { q: q, total: j.total, choices: j.choices.map(function (c) { if (c.heading) c.title = headline(c.heading); return c; }) };
        else st.msgs.push({ role: "assistant", text: j.answer });
        save(); draw();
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
  clear.addEventListener("click", reset);
  change.addEventListener("click", reset);
  form.addEventListener("submit", function (e) { e.preventDefault(); submit(); });
  input.addEventListener("input", function () { st.draft = input.value; save(); });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
  // Keys and clicks inside the chat stay here: Escape closes the chat, not the details side panel behind it.
  box.addEventListener("keydown", function (e) { if (e.key === "Escape") show(false); e.stopPropagation(); });

  var cut = st.msgs[st.msgs.length - 1]; // a question interrupted by leaving the page: ready to send again
  input.value = st.draft || (cut && cut.role === "user" ? cut.text : "");
  show(st.open);
  } // start
})();

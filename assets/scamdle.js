/* Scamdle: the daily game on highkeeplabs.com/scamdle/. The puzzles are in /scamdle/days.js. Nothing is sent anywhere. */
(function () {
  "use strict";
  var D = window.SCAMDLE, box = document.getElementById("sd"), bar = document.getElementById("sd-bar"), sub = document.getElementById("sd-sub");
  if (!D || !box) return;
  var KEY = "scamdle", DAYMS = 864e5;
  var start = D.start.split("-").map(Number);
  function num(d) { return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(start[0], start[1] - 1, start[2])) / DAYMS) + 1; }
  var have = Object.keys(D.days).map(Number).sort(function (a, b) { return a - b; });
  var today = num(new Date());
  if (have.indexOf(today) < 0) today = today < have[0] ? have[0] : have[have.length - 1];

  var mem = { done: {}, streak: 0, best: 0, last: 0 };
  try { var m = JSON.parse(localStorage.getItem(KEY)); if (m && m.done) mem = m; } catch (e) { /* plays fine without it */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* same */ } }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function marked(text, marks) {                                  // the letters that give a fake away, lit up
    var f = document.createDocumentFragment(), at = 0;
    (marks || []).slice().sort(function (a, b) { return a[0] - b[0]; }).forEach(function (r) {
      if (r[0] < at) return;
      f.appendChild(document.createTextNode(text.slice(at, r[0]))); f.appendChild(el("mark", "", text.slice(r[0], r[1]))); at = r[1];
    });
    f.appendChild(document.createTextNode(text.slice(at)));
    return f;
  }
  function lock() {
    var ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("fill", "currentColor");
    p.setAttribute("d", "M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z");
    s.appendChild(p); return s;
  }

  var n, rounds, i, got;
  function squares(live) {
    bar.textContent = "";
    for (var k = 0; k < rounds.length; k++) {
      var li = el("li", k < got.length ? (got[k] ? "ok" : "no") : (live && k === i ? "cur" : ""));
      li.setAttribute("aria-label", "Round " + (k + 1) + (k < got.length ? (got[k] ? ": right" : ": wrong") : ""));
      bar.appendChild(li);
    }
  }
  function open(day) {
    n = day; rounds = D.days[n]; i = 0; got = [];
    var when = new Date(start[0], start[1] - 1, start[2] + n - 1);
    sub.textContent = "No. " + n + " · " + when.toLocaleDateString("en-US", { month: "long", day: "numeric" });
    if (mem.done[n]) { got = mem.done[n].split("").map(Number); i = rounds.length; end(); } else show();
  }

  function show() {
    var r = rounds[i], card = el("div", "sd-card"), buttons = [], addr;
    squares(true);
    function two(labels) {                                        // labels[0] = wrong one (0), labels[1] = fine one (1)
      var w = el("div", "sd-two");
      labels.forEach(function (t, k) { var b = el("button", "", t); b.type = "button"; b.onclick = function () { answer(k); }; buttons.push(b); w.appendChild(b); });
      card.appendChild(w);
    }
    if (r.t === "addr") {
      card.appendChild(el("p", "sd-q", "Real or fake?"));
      addr = el("div", "sd-addr" + (r.s.length > 27 ? " xlong" : r.s.length > 19 ? " long" : "")); addr.translate = false; addr.appendChild(lock()); var t = el("span", "", r.s); addr.appendChild(t); card.appendChild(addr); addr = t;
      two(["Fake", "Real"]);
    } else if (r.t === "msg") {
      card.appendChild(el("p", "sd-q", "Scam or fine?"));
      if (r.c) card.appendChild(el("p", "sd-note", r.c));
      var from = el("p", "sd-from"); from.appendChild(document.createTextNode(r.k + ", ")); from.appendChild(el("b", "", r.f)); card.appendChild(from);
      card.appendChild(el("div", "sd-msg", r.x));
      two(["Scam", "Fine"]);
    } else {
      card.appendChild(el("p", "sd-q", r.t === "pick" ? "Which one is the real " + r.b + "?" : "Which file is dangerous?"));
      var list = el("div", "sd-many");
      r.o.forEach(function (t, k) { var b = el("button", "", t); b.type = "button"; b.translate = false; b.onclick = function () { answer(k); }; buttons.push(b); list.appendChild(b); });
      card.appendChild(list);
    }
    box.textContent = ""; box.appendChild(card);

    function answer(k) {
      var right = k === r.a;
      got.push(right ? 1 : 0);
      buttons.forEach(function (b, x) { b.disabled = true; if (x === r.a) b.classList.add("good"); else if (x === k) b.classList.add("bad"); });
      if (addr && r.m.length) { addr.textContent = ""; addr.appendChild(marked(r.s, r.m)); }
      if (r.t === "pick") buttons.forEach(function (b, x) { b.textContent = ""; b.appendChild(marked(r.o[x], r.m[x])); });
      squares(false);
      var why = el("div", "sd-why" + (right ? " ok" : "")); why.setAttribute("role", "status");
      why.appendChild(el("b", "", right ? "Right" : "Wrong")); why.appendChild(document.createTextNode(r.w));
      card.appendChild(why);
      var go = el("button", "sd-main", i + 1 < rounds.length ? "Next" : "See my score"); go.type = "button";
      go.onclick = function () { i++; if (i < rounds.length) { show(); box.scrollIntoView({ block: "nearest" }); } else finish(); };
      card.appendChild(go); go.focus({ preventScroll: true });
      var b = go.getBoundingClientRect(); if (b.bottom > innerHeight) go.scrollIntoView({ block: "end", behavior: "smooth" });
    }
  }

  function finish() {
    mem.done[n] = got.join("");
    if (n === today) { mem.streak = mem.last === n - 1 ? mem.streak + 1 : 1; mem.last = n; mem.best = Math.max(mem.best, mem.streak); }
    Object.keys(mem.done).forEach(function (k) { if (+k < today - 30) delete mem.done[k]; });
    mem.played = (mem.played || 0) + 1;
    save(); end();
  }

  function score() { return got.reduce(function (a, b) { return a + b; }, 0); }
  function end() {
    squares(false);
    var s = score(), card = el("div", "sd-card sd-end");
    card.appendChild(el("p", "sd-score", s + "/" + rounds.length));
    card.appendChild(el("p", "sd-q", ["Ouch. They got you every time.", "Ouch. Only one right.", "The scammers had a good day.", "Not bad. Two got through.", "Sharp. Only one got through.", "Perfect. Nobody fools you."][s]));
    var share = el("button", "sd-main", "Share my score"); share.type = "button"; card.appendChild(share);
    share.onclick = function () {
      var text = "Scamdle #" + n + " " + s + "/" + rounds.length + "\n" + got.map(function (g) { return g ? "🟩" : "🟥"; }).join("") + "\nhttps://highkeeplabs.com/scamdle/";
      function copied() { share.textContent = "Copied. Paste it anywhere"; setTimeout(function () { share.textContent = "Share my score"; }, 2500); }
      function copy() {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(copied, byHand); else byHand();
      }
      function byHand() { var t = el("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); copied(); } catch (e) { /* nothing left to try */ } t.remove(); }
      if (navigator.share && matchMedia("(pointer: coarse)").matches) navigator.share({ text: text }).catch(function (e) { if (e.name !== "AbortError") copy(); }); else copy();
    };
    var nums = el("ul", "sd-nums");
    [["Played", mem.played || 1], ["Streak", mem.streak], ["Best", mem.best]].forEach(function (x) { var li = el("li"); li.appendChild(el("b", "", x[1])); li.appendChild(document.createTextNode(x[0])); nums.appendChild(li); });
    card.appendChild(nums);
    var next = el("p", "sd-next"); card.appendChild(next);
    (function tick() {
      if (!next.isConnected && card.isConnected) return;
      var now = new Date(), left = Math.max(0, Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000));
      next.textContent = "New puzzle in " + [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60].map(function (x) { return (x < 10 ? "0" : "") + x; }).join(":");
      setTimeout(tick, 1000);
    })();
    var old = have.filter(function (d) { return d <= today && d !== n && !mem.done[d]; }).slice(-7);
    if (old.length) {
      var o = el("div", "sd-old"); o.appendChild(el("span", "sd-note", "Missed one? "));
      old.forEach(function (d) { var b = el("button", "", d === today ? "Today" : "No. " + d); b.type = "button"; b.onclick = function () { open(d); }; o.appendChild(b); });
      card.appendChild(o);
    }
    box.textContent = ""; box.appendChild(card);
    document.getElementById("sd-cta").hidden = false;
  }
  open(today);
})();

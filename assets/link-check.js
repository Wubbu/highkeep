"use strict";
(() => {
function parents(host) {
  const p = host.split(".");
  const out = [];
  for (let i = 0; i < p.length - 1; i++) out.push(p.slice(i).join("."));
  return out;
}
const BRANDS = {
  Discord: { tokens: ["discord", "discordapp", "discordnitro"], real: ["discord.com", "discord.gg", "discordapp.com", "discordapp.net", "discord.media", "discord.new", "discordstatus.com", "discord.dev"] },
  Steam: { tokens: ["steamcommunity", "steampowered"], short: ["steam"], real: ["steamcommunity.com", "steampowered.com", "steamstatic.com", "steamgames.com", "steam.tv", "steamchina.com"] },
  Roblox: { tokens: ["roblox"], real: ["roblox.com", "rbxcdn.com", "roblox.qq.com", "robloxdev.com"] },
  PayPal: { tokens: ["paypal"], real: ["paypal.com", "paypal.me", "paypalobjects.com", "paypal-community.com"] },
  "Epic Games": { tokens: ["epicgames"], real: ["epicgames.com", "unrealengine.com", "fortnite.com", "epicgames.dev"] },
  Microsoft: { tokens: ["microsoft", "microsoftonline"], real: ["microsoft.com", "microsoftonline.com", "live.com", "office.com", "outlook.com", "xbox.com", "microsoft365.com", "windows.com", "bing.com", "msn.com", "azure.com", "github.com"] },
  Google: { tokens: [], short: ["google", "gmail"], real: ["google.com", "gmail.com", "youtube.com", "googleusercontent.com", "gstatic.com", "googleapis.com", "goo.gl", "google.co.uk", "google.ca", "google.com.au", "googlevideo.com", "blogger.com", "google.de", "google.fr",
    "google-analytics.com", "googletagmanager.com", "googlesyndication.com", "googleadservices.com", "doubleclick.net", "withgoogle.com", "google.dev"] },
  Apple: { tokens: ["icloud"], short: ["apple"], real: ["apple.com", "icloud.com", "apple.news", "mzstatic.com"] },
  Instagram: { tokens: ["instagram"], real: ["instagram.com", "cdninstagram.com", "ig.me"] },
  Facebook: { tokens: ["facebook"], real: ["facebook.com", "fb.com", "fbcdn.net", "messenger.com", "meta.com", "fb.me"] },
  Netflix: { tokens: ["netflix"], real: ["netflix.com", "nflxext.com", "nflximg.net", "nflxvideo.net"] },
  Amazon: { tokens: [], short: ["amazon"], real: ["amazon.com", "amazon.co.uk", "amazon.ca", "amazon.de", "amazon.com.au", "amazonaws.com", "media-amazon.com", "amazon.jobs", "a.co"] },
  MetaMask: { tokens: ["metamask"], real: ["metamask.io"] },
  Coinbase: { tokens: ["coinbase"], real: ["coinbase.com", "cb.com"] },
  Binance: { tokens: ["binance"], real: ["binance.com", "binance.us", "bnbstatic.com"] },
  Twitch: { tokens: ["twitch"], real: ["twitch.tv", "twitchcdn.net", "ttvnw.net", "twitchsvc.net"] },
  Minecraft: { tokens: ["minecraft"], real: ["minecraft.net", "minecraft.wiki"] },
};
const FAN_SITES = ["steamdb.info", "steamcharts.com", "steamgifts.com", "top.gg", "discord.me", "disboard.org", "rolimons.com",
  "rblx.trade", "minecraftforum.net", "planetminecraft.com", "curseforge.com", "modrinth.com", "twitchtracker.com", "googleblog.com",
  "discord.js.org", "discordjs.guide", "discordbots.org", "discord.bots.gg", "discordbotlist.com", "discordservers.com",
  "steamgriddb.com", "steamladder.com", "robloxden.com", "paypal-status.com"];

// The same companies' own addresses in other countries: google.it, google.co.in, amazon.fr, amazon.com.br
const COUNTRY_SITES = new RegExp("^(google\\.((com?\\.)?[a-z]{2}|cat)" +
  "|amazon\\.(fr|es|it|nl|se|pl|in|sg|ae|sa|eg|ie|cn|co\\.jp|co\\.za|com\\.(be|br|mx|tr))" +
  "|paypal\\.(co\\.uk|de|fr|es|it|nl|ca|com\\.au)|microsoft\\.(de|fr|es|it|nl)|netflix\\.(de|fr|es|it|nl|ca|co\\.uk)|instagram\\.(de|fr))$");

// Everyday words that happen to be one letter away from a brand (email~gmail, finance~binance, switch~twitch...).
// Generated from an English word list, so a link like email.patreon.com isn't called a fake Gmail.
const REAL_WORDS = new Set(["ample", "apples", "applet", "apply", "appled", "dapple", "cloud", "pcloud", "discard", "discoid",
  "email", "emails", "finance", "steak", "steal", "stead", "stream", "streams", "switch", "witch", "googly", "goggle", "goggles",
  "grail", "papal", "steamy", "discordant", "discordance", "discordia", "twitching", "twitcher", "twitchy", "steer"]);

// Words scam addresses glue onto a brand: amazon-prize.com, apple-id-verify.net, steam-gift.ru
const SCAM_WORDS = new Set(["gift", "gifts", "prize", "prizes", "reward", "rewards", "free", "giveaway", "login", "signin", "verify",
  "verification", "secure", "security", "support", "account", "accounts", "wallet", "refund", "billing", "update", "unlock",
  "recover", "recovery", "claim", "bonus", "promo", "winner", "nitro", "skins", "help", "helpdesk", "service", "auth"]);

const SWAPS = [["rn", "m"], ["vv", "w"], ["0", "o"], ["1", "l"], ["3", "e"], ["4", "a"], ["5", "s"], ["7", "t"], ["$", "s"]];
function squash(label) {   // undo the usual character swaps: dlsc0rd -> discord, rn -> m
  let l = label.toLowerCase();
  for (const [a, b] of SWAPS) l = l.split(a).join(b);
  return l.replace(/-/g, "");
}
function near(a, b) {      // edit distance <= 1 (one letter swapped, added or missing)
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
function swapsUsed(raw) {  // which look-alike swaps a label uses, for the explanation: ["0 for o", "rn for m"]
  return SWAPS.filter(([a]) => raw.toLowerCase().includes(a) && a !== "$").map(([a, b]) => `“${a}” instead of “${b}”`);
}

// Returns null, or why the host looks like a fake:
//   { text, brand, real, part, how }  how = "letters" (other alphabet) | "swap" (0 for o...) | "typo" (one letter off)
//                                          | "name" (brand name inside someone else's address)
function lookalike(host) {
  if (!host) return null;
  if (host.split(".").some((l) => l.startsWith("xn--")))
    return { text: "Uses look-alike letters from another alphabet", how: "letters", brand: "", real: "", part: "" };
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return null;
  const chain = parents(host);
  if (chain.some((d) => FAN_SITES.includes(d) || COUNTRY_SITES.test(d))) return null;
  // every part of the name except the last (.com), whole and split at hyphens: dlscord-gift -> dlscordgift, dlscord, gift
  const whole = [], parts = [];
  for (const raw of host.split(".").slice(0, -1)) {
    if (!REAL_WORDS.has(raw.toLowerCase())) whole.push([raw, squash(raw)]);
    for (const part of raw.split("-"))
      if (part.length >= 4 && !REAL_WORDS.has(part.toLowerCase())) parts.push([part, squash(part)]);
  }
  for (const [brand, b] of Object.entries(BRANDS)) {
    if (chain.some((d) => b.real.includes(d))) return null;         // the real thing
    let hit = null;
    // distinctive names (discord, paypal...) anywhere in the name; short everyday words (apple, steam) only as the
    // whole name or next to a scam word (amazon-prize), so my-apple-pie.com or steam-games-sale.com aren't flagged
    for (const [raw, l] of [...whole, ...parts]) for (const t of b.tokens) {
      const hyphenated = raw.includes("-");   // a hyphenated label is judged by its parts (discordant-music: no)
      if (!hit && !hyphenated && l.includes(t)) hit = [raw.toLowerCase().includes(t) ? t : raw, raw.toLowerCase().includes(t) ? "name" : "swap"];
      else if (!hit && near(l, t)) {
        const plain = raw.toLowerCase().replace(/-/g, "");
        hit = [raw, plain === t ? "name" : squash(raw) !== plain ? "swap" : "typo"];
      }
    }
    for (const [raw, l] of whole) for (const t of b.short || []) {
      if (!hit && (l === t || (l.length > 4 && near(l, t))))
        hit = [raw, l === t && raw.toLowerCase() === t ? "name" : squash(raw) !== raw.toLowerCase() ? "swap" : "typo"];
    }
    for (const t of b.short || []) {
      if (!hit && parts.some(([, l]) => l === t) && parts.some(([, l]) => SCAM_WORDS.has(l))) hit = [t, "name"];
    }
    if (hit) return { text: `Looks like a fake ${brand} site`, brand, real: b.real[0], part: hit[0], how: hit[1],
                      swaps: hit[1] === "swap" ? swapsUsed(hit[0]) : [] };
  }
  return null;
}


// ---------- the page ----------
const KEEP = 10;
const FRESH_URL = "https://raw.githubusercontent.com/Wubbu/highkeep/data/threats/fresh.txt";
const SHORT = new Set(["bit.ly", "tinyurl.com", "t.co", "is.gd", "v.gd", "cutt.ly", "rb.gy", "rebrand.ly", "ow.ly", "buff.ly", "shorturl.at",
  "t.ly", "tiny.cc", "bl.ink", "s.id", "goo.gl", "lnkd.in", "adf.ly", "linktr.ee"]);
const $ = (id) => document.getElementById(id);
const pieces = new Map();
let fresh = null;

function hostFrom(text) {
  // people paste whole messages: take the first thing that looks like an address
  const t = text.trim().replace(/^[<("'\s]+|[>)"'\s]+$/g, "").replace(/hxxp/i, "http").replace(/\[\.\]/g, ".");
  const m = t.match(/(?:https?:\/\/)?(?:[^\s/@]+@)?[^\s/:?#@]+\.[^\s/:?#@]{2,}(?::\d+)?[^\s]*/i);
  if (!m) return "";
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(m[0]) ? m[0] : "http://" + m[0]);
    if (!/^https?:$/.test(u.protocol)) return "";
    const h = u.hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
    return h.includes(".") ? h : "";
  } catch { return ""; }
}
async function sha(text) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
function piece(k) {
  if (!pieces.has(k)) pieces.set(k, fetch(`/assets/lc/${k}.txt`).then((r) => { if (!r.ok) throw new Error("list"); return r.text(); })
    .catch((e) => { pieces.delete(k); throw e; }));
  return pieces.get(k);
}
async function listed(domain) {
  const h = await sha(domain), list = await piece(h.slice(0, 2)), want = h.slice(2, 2 + KEEP);
  for (let i = 0; i < list.length; i += KEEP) if (list.startsWith(want, i)) return true;
  return false;
}
function loadFresh() {     // sites found since the list was built; the check still works without it
  fresh ||= fetch(FRESH_URL, { credentials: "omit", referrerPolicy: "no-referrer" }).then((r) => (r.ok ? r.text() : ""))
    .then((t) => new Set(t.split("\n").filter(Boolean))).catch(() => { fresh = null; return new Set(); });
  return fresh;
}
function show(kind, title, host, ...lines) {
  const box = $("lcResult");
  box.className = "lc-result " + kind;
  const h = document.createElement("h2"), a = document.createElement("p");
  h.textContent = title; a.className = "lc-host"; a.textContent = host;
  box.replaceChildren(h, ...(host ? [a] : []), ...lines.map((parts) => {
    const p = document.createElement("p");
    for (const x of [].concat(parts)) p.append(x && x.b ? Object.assign(document.createElement("b"), { textContent: x.b }) : x);
    return p;
  }));
  box.hidden = false;
  $("lcMore").hidden = kind === "ask";
}
// The page can bring its own language: <script type="application/json" id="lcText">
const TEXT = {
  ask_t: "That doesn't look like a link", ask_1: "Paste an address like discord.com or https://example.com/page.",
  load_t: "Couldn't load the list", load_1: "Check your connection and try again.",
  bad_t: "Don't open it", bad_1: "This site is known for malware, phishing or scams.", bad_2: "Already typed a password there? Change it now, everywhere you use it.",
  why_letters: "It uses letters from another alphabet to look like a real address.", why_swap: "Look closely: the name is spelled wrong.",
  why_name: "It uses {brand}'s name, but isn't their main site.",
  fake_t: "Probably not {brand}", fake_t0: "This could be a fake", real: "The real one is {real}.", fake_2: "Don't sign in or pay there.",
  short_t: "This hides where it goes", short_1: "It's a short link, so the real address only shows after you click.", short_2: "Open it only if you trust who sent it.",
  brand_t: "The real {brand}", brand_1: "This is their official address.",
  ok_t: "No known threats", ok_1: "It isn't on our list of dangerous sites and doesn't copy a well-known one.",
  ok_2: "That's a good sign, not a guarantee. Be careful if anyone rushes you to log in, pay or download.",
  ...JSON.parse($("lcText")?.textContent || "{}"),
};
const say = (k, brand) => TEXT[k].replace("{brand}", brand || "");
async function check(text) {
  const host = hostFrom(text);
  if (!host) return show("ask", say("ask_t"), "", say("ask_1"));
  const ds = parents(host);
  let bad;
  try {
    const now = await loadFresh();
    bad = ds.some((d) => now.has(d)) || (await Promise.all(ds.map(listed))).includes(true);
  } catch {
    return show("ask", say("load_t"), "", say("load_1"));
  }
  if (bad) return show("bad", say("bad_t"), host, say("bad_1"), say("bad_2"));
  const f = lookalike(host);
  if (f) {
    const why = say(f.how === "letters" ? "why_letters" : f.how === "swap" || f.how === "typo" ? "why_swap" : "why_name", f.brand);
    const [before, after] = TEXT.real.split("{real}");
    return show("warn", f.brand ? say("fake_t", f.brand) : say("fake_t0"), host, why,
      ...(f.real ? [[before, { b: f.real }, after]] : []), say("fake_2"));
  }
  if (SHORT.has(host)) return show("warn", say("short_t"), host, say("short_1"), say("short_2"));
  const brand = Object.entries(BRANDS).find(([, b]) => b.real[0] === host);
  if (brand) return show("good", say("brand_t", brand[0]), host, say("brand_1"));
  show("good", say("ok_t"), host, say("ok_1"), say("ok_2"));
}
$("lcForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = $("lcGo");
  b.disabled = true;
  try { await check($("lcInput").value); } finally { b.disabled = false; }
});
$("lcInput").addEventListener("focus", loadFresh, { once: true });
for (const b of document.querySelectorAll("[data-try]")) b.addEventListener("click", () => {
  $("lcInput").value = b.dataset.try;
  $("lcForm").requestSubmit();
});
})();

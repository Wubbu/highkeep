/* highkeeplabs.com/virus-alerts/: explains the name an antivirus gives a file. Runs in the browser, nothing is sent.
   Source: tools/virus_alert.js in the private repo, copied by tools/virus_alerts.py. Tests: tests/test_alerts.js */
(function (root) {
"use strict";

// what the word in front means (Microsoft's list of types, in plain words)
const TYPES = {
  trojan: ["Trojan", "bad", "a program that pretends to be something else"],
  trojandownloader: ["Trojan downloader", "bad", "it loads more malware from the internet"],
  trojandropper: ["Trojan dropper", "bad", "it carries more malware inside and puts it on the PC"],
  trojanspy: ["Spy trojan", "bad", "it watches what you do"],
  trojanproxy: ["Proxy trojan", "bad", "it sends other people's traffic through your PC"],
  trojanclicker: ["Clicker trojan", "bad", "it clicks on ads in the background"],
  pws: ["Password stealer", "bad", "it goes for your saved passwords"],
  backdoor: ["Backdoor", "bad", "it lets someone else control the PC"],
  ransom: ["Ransomware", "bad", "it locks your files and asks for money"],
  worm: ["Worm", "bad", "it spreads by itself, for example over USB sticks"],
  virus: ["Virus", "bad", "it adds itself to other files"],
  exploit: ["Exploit", "bad", "it uses a hole in a program to get in"],
  rogue: ["Fake security program", "bad", "it shows made-up warnings to sell something"],
  ddos: ["Attack tool", "bad", "it floods websites with traffic"],
  behavior: ["Behavior", "bad", "a running program did something that malware does"],
  virtool: ["Tool for malware", "bad", "it helps malware hide or work"],
  hacktool: ["Hack tool", "warn", "a tool for getting around licenses, passwords or security"],
  monitoringtool: ["Monitoring tool", "warn", "it can record what happens on the PC"],
  settingsmodifier: ["Changed setting", "warn", "something changed a Windows setting"],
  vulnerabledriver: ["Weak driver", "warn", "a real driver with a known security hole"],
  vulnerable: ["Weak program", "warn", "a real program with a known security hole"],
  adware: ["Adware", "warn", "it shows ads you didn't ask for"],
  browsermodifier: ["Browser changer", "warn", "it changes your browser without asking properly"],
  softwarebundler: ["Bundler", "warn", "an installer that brings other programs along"],
  misleading: ["Misleading program", "warn", "it exaggerates problems to sell a fix"],
  program: ["Unwanted program", "warn", "it does something Microsoft thinks you may not want"],
  uws: ["Unwanted program", "warn", "it does something Microsoft thinks you may not want"],
  pua: ["Possibly unwanted app", "warn", "not a virus, but something many people don't want"],
  app: ["Possibly unwanted app", "warn", "not a virus, but something many people don't want"],
  puaadvertising: ["Unwanted app: ads", "warn", "it shows ads"],
  puatorrent: ["Unwanted app: torrents", "warn", "a torrent program, unwanted at work"],
  puaminer: ["Unwanted app: mining", "warn", "it uses your PC to make cryptocurrency"],
  puamarketing: ["Unwanted app: marketing", "warn", "it collects data for marketing"],
  puabundler: ["Unwanted app: bundler", "warn", "an installer that brings other programs along"],
  puadlmanager: ["Unwanted app: download manager", "warn", "an installer that downloads extra offers"],
  joke: ["Joke program", "warn", "it only pretends to do harm"],
  tool: ["Tool", "warn", "a tool that can be used for good or bad"],
};
const PLATFORMS = {
  win32: "Windows", win64: "Windows (64-bit)", winnt: "Windows", msil: "Windows (.NET program)", script: "a script", js: "JavaScript", vbs: "a Visual Basic script", html: "a web page",
  powershell: "PowerShell", bat: "a batch file", python: "Python", o97m: "Office files with macros", w97m: "Word files with macros", x97m: "Excel files with macros", pdf: "PDF files",
  winlnk: "a Windows shortcut", androidos: "Android", linux: "Linux", macos: "Mac", macos_x: "Mac", ios: "iPhone", java: "Java", autoit: "AutoIt", swf: "Flash", asp: "a web server", php: "a web server", inf: "a setup file", hta: "an HTML app", vba: "Office macros",
};

// names we have something exact to say about. [pattern, color, headline, text, page]
const KNOWN = [
  [/wacatac/i, "warn", "Maybe a virus, maybe a false alarm", "Wacatac is a name Defender gives to many different files. It says \"this looks like malware\", not \"this is exactly that virus\".", "wacatac"],
  [/cerdigent/i, "good", "Very likely a false alarm", "In spring 2026, Defender flagged two real DigiCert certificates under this name by mistake. Microsoft fixed it in May 2026.", "cerdigent"],
  [/winring0/i, "warn", "Not a virus, but a real risk", "It's an old driver that fan, RGB and hardware programs use. It has a known security hole.", "winring0"],
  [/defendertamperingrestore/i, "warn", "A setting was put back", "Defender found one of its own settings switched off and turned it back on. The question is who switched it off.", "defendertamperingrestore"],
  [/hostsfilehijack/i, "warn", "A Windows file was changed", "The hosts file on your PC sends some addresses somewhere else. Privacy tools do that, and malware does it, too.", "hostsfilehijack"],
  [/autokms|kmspico|kmsauto|winactivator/i, "bad", "A tool for pirated Windows or Office", "It activates Windows or Office without paying. Most downloads come from strangers, and many bring a password stealer along.", "autokms"],
  [/offercore|packunwan|presenoker|bundleinstaller|installcore|opencandy|candyopen|softcnapp|piriformbundler/i, "warn", "Not a virus, but unwanted", "Defender uses this name for installers and apps that bring ads or extra programs along.", "pua"],
  [/\bidp[.:][\w.]*/i, "warn", "Maybe a virus, maybe a false alarm", "Avast, AVG and Norton use IDP names when a program behaves oddly. The name doesn't tell you what it is.", "idp-generic"],
  [/filerep/i, "warn", "The scanner doesn't know this file", "Avast, AVG and Norton use this name for files that few people have. New and small programs get it often.", "filerepmalware"],
  [/machinelearning\/anomalous|malware\.ai/i, "warn", "Software made a guess", "Malwarebytes uses this name when its AI finds a file unusual. No person has looked at it yet.", "malware-ai"],
  [/scrinject/i, "bad", "A web page had bad code in it", "ESET blocked a page with a hidden script. It's usually the website that was hacked, not your PC.", "scrinject"],
  [/phonzy|bearfoos|sabsik|malgent|egairtigado|kepavll|leonem|vigorf|zpevdo|conteban|contebrew|casdet|skeeyah|occamy|tiggre|cloxer|fuerboos/i, "warn", "A general name, not one certain virus", "Defender uses this name for many different files that look suspicious to it.", "general-names"],
  [/ws\.reputation/i, "warn", "The scanner doesn't know this file", "Norton uses this name for files that few people have or that are very new.", ""],
  [/heur\.advml|suspicious\.low\.ml|cloud\.ml|\bml\.attribute/i, "warn", "Software made a guess", "This name comes from a scanner's AI. No person has looked at the file yet.", ""],
  [/not-a-virus/i, "warn", "Not a virus, but unwanted", "Kaspersky says it in the name. It uses this for ads, remote control tools and programs that can be misused.", ""],
  [/pup\.optional/i, "warn", "Not a virus, but unwanted", "Malwarebytes uses PUP for programs you probably didn't want: toolbars, bundled offers, pushy browser add-ons.", ""],
  [/riskware/i, "warn", "Not a virus, but risky", "Malwarebytes uses RiskWare for tools that can be misused, like key generators and cheats.", ""],
  [/lumma|redline|vidar|stealc|raccoon|rhadamanthys|agenttesla|formbook|asyncrat|njrat|remcos|quasar/i, "bad", "A known password stealer or remote control tool", "This is the name of a real, well-known kind of malware. Take it seriously.", ""],
];

const WHO = {
  ms: "Microsoft Defender", avast: "Avast, AVG or Norton", mbam: "Malwarebytes", kav: "Kaspersky", eset: "ESET", bd: "Bitdefender or a scanner that uses it", norton: "Norton", avira: "Avira",
};
const FORMS = [
  ["ms", /\b([A-Za-z]{3,20})\s?:\s?([A-Za-z0-9_]{2,14})\/([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)((?:![A-Za-z0-9]+)*)/],
  ["kav", /\b(?:not-a-virus|HEUR|UDS|PDM|VHO)(?::[A-Za-z-]+)?:[\w.-]+/i],
  ["mbam", /\b(?:MachineLearning\/Anomalous[\w.%]*|Malware\.AI[\w.]*|PUP\.Optional[\w.]*|RiskWare[\w.]*|(?:Adware|Spyware|Ransom|Exploit|Backdoor|Trojan)\.(?!Generic|Gen\b)[A-Z][\w.]+)/],
  ["avast", /\b(?:IDP[.:][\w.-]+|FileRep\w+(?:\s?\[\w+\])?|(?:Win32|Win64|Other|Script|JS|HTML|VBS|URL|MSIL|Python|Multi):[\w-]+(?:\s?\[\w+\])?)/],
  ["norton", /\b(?:WS\.Reputation\.\d|Heur\.AdvML\.\w+|Trojan\.Gen\.\w+|SONAR\.[\w.!]+)/i],
  ["bd", /\b(?:Gen:[\w.:]+|Trojan\.Generic(?:KD)?[\w.]*|Application\.[\w.]+)/],
  ["avira", /\b(?:TR|HEUR|PUA|ADWARE|BDS|EXP|DR)\/[\w.]+/],
  ["eset", /\b(?:Win32|Win64|MSIL|JS|HTML|VBS|PowerShell|Python|Android|PDF|LNK)\/[A-Za-z][\w.]+/],
];

function read(input) {
  const text = String(input || "").replace(/[\u200b\u00a0]/g, " ").trim().slice(0, 5000);
  if (!text) return null;
  const out = { name: "", who: "", color: "warn", head: "", text: "", page: "", parts: [], known: false };
  for (const [who, re] of FORMS) {
    const m = text.match(re);
    if (!m) continue;
    if (who === "ms" && !TYPES[m[1].toLowerCase()] && !PLATFORMS[m[2].toLowerCase()]) continue;     // C:/folder and the like
    out.name = m[0].trim(); out.who = WHO[who];
    if (who === "ms") {
      const t = TYPES[m[1].toLowerCase()], ml = /!(?:ml|cl)\b/i.test(m[4]);
      if (t) { out.parts.push([m[1], t[2][0].toUpperCase() + t[2].slice(1)]); out.color = t[1]; }
      if (PLATFORMS[m[2].toLowerCase()]) out.parts.push([m[2], "Made for " + PLATFORMS[m[2].toLowerCase()]]);
      out.parts.push([m[3], "The family, and a letter for the version"]);
      if (m[4]) out.parts.push([m[4], ml ? "Widely read as \"machine learning\": software decided, not a person" : "A mark for Microsoft's own use. It says nothing about the danger"]);
      if (t) {
        out.head = t[1] === "bad" ? (ml ? "Maybe a virus, maybe a false alarm" : "Treat it as real") : /^(pua|app|adware|program|uws|softwarebundler|misleading|browsermodifier)/i.test(m[1]) ? "Not a virus, but unwanted" : "Look at this one";
        out.text = t[0] + ": " + t[2] + "." + (ml ? " The ending says that software made this guess." : "");
        if (ml && t[1] === "bad") out.color = "warn";
      }
    }
    break;
  }
  const hay = out.name || text;
  for (const [re, color, head, line, page] of KNOWN) {
    const m = hay.match(re) || (!out.name && text.match(re));
    if (!m) continue;
    if (!out.name) out.name = m[0];
    Object.assign(out, { color, head, text: line, page, known: true });
    if (!out.who) out.who = /pup\.optional|riskware|malware\.ai|machinelearning/i.test(m[0]) ? WHO.mbam : /idp|filerep/i.test(m[0]) ? WHO.avast : /not-a-virus/i.test(m[0]) ? WHO.kav : /ws\.reputation|advml/i.test(m[0]) ? WHO.norton : /scrinject/i.test(m[0]) ? WHO.eset : page ? WHO.ms : "";
    break;
  }
  if (!out.name) return null;
  if (!out.head) {
    const generic = /gen(?:eric)?\b|generic|heur|variant|-gen|\bgen:|crypt|xpack|agent|suspicious/i.test(out.name);
    out.head = generic ? "A general name, not one certain virus" : "Treat it as real until you know better";
    out.color = generic ? "warn" : "bad";
    out.text = generic ? "Words like \"generic\", \"gen\" or \"heur\" mean the scanner saw something suspicious, but not a virus it knows by name." : "We don't have this name in our list. Keep the file locked away and check it as below.";
  }
  return out;
}

root.readAlert = read;
if (typeof module !== "undefined") module.exports = { read };
if (typeof document === "undefined") return;

const $ = id => document.getElementById(id);
const form = $("vaForm"), box = $("vaInput"), res = $("vaResult"), more = $("vaMore");
if (!form) return;
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };

function show(value) {
  const r = read(value);
  res.replaceChildren(); res.hidden = false; more.hidden = !r;
  if (!r) {
    res.className = "lc-result";
    res.append(el("h2", "That's not a name we can read"), el("p", "Copy the name from the alert. In Windows Security it's under Protection history, for example Trojan:Win32/Wacatac.B!ml."));
    return;
  }
  res.className = "lc-result " + r.color;
  res.append(el("h2", r.head), el("p", r.name + (r.who ? ", from " + r.who : ""), "lc-host"), el("p", r.text));
  if (r.parts.length) {
    const dl = el("dl", "", "va-parts");
    for (const [k, v] of r.parts) dl.append(el("dt", k), el("dd", v));
    res.append(dl);
  }
  if (r.page) { const p = el("p"), a = el("a", "What to do about it"); a.href = "/virus-alerts/" + r.page + "/"; p.append(a); res.append(p); }
  else { const p = el("p"), a = el("a", "What to do now"); a.href = "#now"; p.append(a); res.append(p); }
}
form.addEventListener("submit", e => { e.preventDefault(); show(box.value); });
document.querySelectorAll("[data-alert]").forEach(b => b.addEventListener("click", () => { box.value = b.dataset.alert; show(b.dataset.alert); }));
const given = new URLSearchParams(location.hash.slice(1)).get("name");
if (given) { box.value = given; show(given); }
})(typeof window !== "undefined" ? window : globalThis);

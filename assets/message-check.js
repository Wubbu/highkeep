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

// ---------- what scam messages have in common ----------
// Each kind of scam: what it's called, what has to be in the message (all of "need", each a list of alternatives), what the trick is, what to do.
const NOTE = "Go to the company's own site or app yourself. Don't use the link or number in the message.";
const KINDS = [
  { id: "number", name: "a known fake support number", strong: true,       // the list on /guides/fake-antivirus-support-numbers/
    need: [/(^|\D)(202\D{0,3}960\D{0,3}2084|800\D{0,3}340\D{0,3}4278|816\D{0,3}309\D{0,3}4401|833\D{0,3}201\D{0,3}7462|833\D{0,3}204\D{0,3}1591|833\D{0,3}319\D{0,3}6690|833\D{0,3}631\D{0,3}3616|833\D{0,3}743\D{0,3}5300|844\D{0,3}274\D{0,3}0939|844\D{0,3}439\D{0,3}2211|855\D{0,3}574\D{0,3}4313|855\D{0,3}737\D{0,3}0477|855\D{0,3}773\D{0,3}6969|856\D{0,3}366\D{0,3}8350|864\D{0,3}205\D{0,3}3604|866\D{0,3}450\D{0,3}2129|877\D{0,3}698\D{0,3}8051|888\D{0,3}249\D{0,3}1544|888\D{0,3}276\D{0,3}8917|888\D{0,3}333\D{0,3}6834|888\D{0,3}808\D{0,3}1486|888\D{0,3}843\D{0,3}6040|888\D{0,3}927\D{0,3}2595|888\D{0,3}991\D{0,3}8250)(?!\d)/],
    why: "This phone number was posted under a company's name that it doesn't belong to.", todo: "Don't call it. Type the company's address yourself and look for Contact." },
  { id: "paste", name: "a fake \"verify you're human\" trick", strong: true,
    need: [/\b(win(dows)?(\s*key)?\s*\+?\s*r\b|run dialog|powershell|mshta|terminal|command prompt)/, /\b(paste|ctrl\s*\+?\s*v|press enter|hit enter|verif|captcha|robot|human)/],
    why: "It gets you to run a command. No real website needs that.", todo: "Don't paste anything. If you already did, scan your PC and change your passwords." },
  { id: "blackmail", name: "a blackmail bluff", strong: true,
    need: [/\b(webcam|camera|recorded you|video of you|your nudes|(photos|pictures|pics) of you|leak\w*|your (browsing|porn|adult)|i (have )?hacked|your device|malware|trojan|spyware)/, /\b(bitcoin|btc|crypto|wallet|usdt|pay|send) ?(me |us )?(\$|£|€|\d|bitcoin|btc)?|\b(bitcoin|btc|crypto|usdt)\b/, /\b(friends|contacts|family|followers|everyone|publish|post it|leak\w*|\d+ (hours?|hrs?|days?)|video)\b/],
    why: "These go out by the million. They almost never have a video.", todo: "Don't pay and don't reply. If it shows a password you use, change it." },
  { id: "gift", name: "a gift card scam", strong: true,
    need: [/\b(gift ?cards?|(apple|google play|steam|itunes|amazon|razer|vanilla|target|walmart|ebay) (gift )?cards?|gift ?vouchers?)\b/, /\b(buy|purchase|pick up|get (me )?(some|a few|\d+)|scratch|send (me )?(the |a )?(photo|picture|pic|codes?|numbers?)|pay (with|by|using|in))\b/, /\b(codes?|numbers? on|scratch|photo|picture|pic|urgent\w*|asap|right now|meeting|reimburse|clients?|pay (with|by|in|using)|\d+ (of )?(the |x )?[a-z ]{0,16}gift ?cards|surprise|don'?t tell)\b/],
    why: "Nobody real asks to be paid in gift cards, or for the codes on the back.", todo: "If it's from someone you know, call them on their usual number first." },
  { id: "code", name: "someone after your login code", strong: true,
    need: [/\b(send|tell|give|share|forward|text|read|need|want|have|get)\b[^.?!\n]{0,40}\b(the|that|your|a|this|my) ([a-z0-9-]+ ){0,3}(code|otp|pin)\b|\b(code|otp)\b.{0,60}\b(send|forward|tell|give|text|read) (it|me|that)\b|\bwhat('?s| is| was) (the|that|your) ([a-z0-9-]+ ){0,2}code\b/, /\b(verif|login|log in|sign ?in|accident|by mistake|6.?digit|six.?digit|google voice|whatsapp|discord|instagram|snap(chat)?|otp|sent (it )?to (your|you)|to your (phone|number))/],
    not: /\b(never|don'?t|do not|won'?t|will not) (share|tell|give|send|ask|forward|disclose)/,
    why: "A login code is the key to your account. Whoever asks for it wants in.", todo: "Never pass a code on, not even to a friend: their account may be stolen." },
  { id: "family", name: "a fake \"new number\" message from family", strong: true,
    need: [/\b(mum|mom|mam|mamm?a|papa|dad|daddy|mummy|grandma|grandpa|nan|granny|son|daughter)\b/, /\b(new (number|sim)|(this is|it'?s|using|on|from) (my |a |an )?(new|different|temporary|temp|friend'?s) (phone|mobile|cell)|(lost|broke|broken|dropped|smashed|damaged|cracked) (my |the )?(phone|mobile|cell)|phone (is |just |got )?(broken?|broke|smashed|damaged|died|fell)|(this is|it'?s) my (new|temporary|temp))\b/],
    not: /same number/, softer: true, why: "Scammers pretend to be your child with a new phone, then ask for money.", todo: "Call the old number, or ask something only they would know." },
  { id: "parcel", name: "a fake delivery message",
    need: [/\b(usps|u\.?s\.? post(al)?( service)?|fedex|ups|dhl|royal mail|evri|hermes|dpd|canada post|auspost|australia post|parcel|package|shipment|courier|delivery|postal|(your|the) item|depot)\b/, /\b((missing|wrong|incorrect|incomplete) (street|house|zip|door|unit|apartment)|address (is |was )?(incomplete|incorrect|invalid|wrong|missing|error)|(incomplete|incorrect|invalid|wrong|missing|incorrect|update|confirm|correct|verify) (your )?(delivery |shipping |house |street |zip |postal )*(address|number|code|information|details)|re-?deliver\w*|unable to (be )?deliver\w*|could ?n[o']t (be )?deliver\w*|cannot be delivered|failed (delivery|to deliver)|delivery (attempt )?(has )?failed|missed (your |a )?(delivery|parcel|package)|on hold|(being |is |been )?held|warehouse|customs|(delivery|shipping|handling|small|unpaid|outstanding) (fee|charge|cost)|suspended|returned to (the )?sender|reschedule)\b/],
    why: "Fake delivery texts are the most common kind. The small fee or address form is there to take your card details.", todo: "Check the tracking number in the delivery company's own app." },
  { id: "toll", name: "a fake toll or parking bill",
    need: [/\b(tolls?|toll ?way|turnpike|e-?z ?-?pass|sun ?pass|fas ?trak|tx ?tag|i-?pass|peach ?pass|good to go|express ?lane|parking (charge|ticket|violation|fine|penalty|notice)|traffic (ticket|violation|fine)|dmv|dvla)\b/, /\b(unpaid|outstanding|overdue|past due|balance|owe|late (fee|charge)s?|penalt(y|ies)|settle|pay|suspen\w+|final (notice|reminder)|avoid)\b/],
    why: "Toll agencies don't text strangers a link to pay a few dollars.", todo: "Look up your toll account yourself and check there." },
  { id: "bank", name: "a fake account warning",
    need: [/\b(bank|account|card|zelle|venmo|cash ?app|paypal|chase|wells ?fargo|bank ?of ?america|citi(bank)?|capital one|hsbc|barclays|lloyds|natwest|santander|monzo|revolut|coinbase|binance|metamask|wallet|netflix|amazon|apple( id| pay)?|icloud|microsoft|google|facebook|instagram|meta|steam|discord|roblox|spotify|e-?mail|mailbox|password)\b/,
      /\b((is |was |has been |been |will be |be |temporarily |permanently )(suspend\w*|lock\w*|limited|restrict\w*|disabled?|deactivat\w*|terminat\w*|closed?|deleted?|on hold|flagged|compromised)|suspension|unusual (activity|sign.?in|login|transaction)|suspicious (activity|sign.?in|login|transaction|charge)|unauthori[sz]ed|verify your (account|identity|information|details|card|payment|wallet)|confirm your (account|identity|information|details|card|payment|password)|update your (payment|billing|account|card)( (details|information|method|info))?|payment (was |has |has been )?(declined|failed|unsuccessful)|(copyright|community) (violation|infringement|guidelines)|validate|re-?activate|storage (is )?(almost )?full|password (will |has )?(expire\w*))\b/],
    links: true, why: "It wants you worried enough to sign in through its link.", todo: NOTE },
  { id: "alert", name: "a fake bank alert",
    need: [/\b(did you|have you|if you did(n'?t| not)|was this you|wasn'?t you|not you|do you recogni[sz]e|to (approve|confirm|decline|cancel|stop|dispute))\b/, /([$£€]\s?\d[\d,.]*)|\b(transaction|transfer|purchase|payment|charge|withdrawal|payee|device)\b/, /\b(reply|respond|text|answer|press) (with )?["']?(yes|no|y|n|1|2|stop)\b|\b(call|contact|dial|phone)\b[^\n]{0,40}\d[\d\s().-]{8,}\d/],
    why: "Banks do send alerts like this, but so do scammers. If you answer, they call and pretend to be the bank.", todo: "Don't answer it. Call the number on the back of your card and ask." },
  { id: "power", name: "a fake shut-off warning", strong: true,
    need: [/\b(power|electric(ity|al)?|energy|gas|water|internet|utility|utilities|service|phone line|heating)\b/, /\b(cut off|shut.?off|shut down|disconnect\w*|interrupt\w*|turned off|terminat\w*)\b/, /\b(\d+ ?(minutes?|mins?|hours?|hrs?)|today|immediately|avoid|urgent\w*|final|last)\b/, /\b(pay|call|card|zelle|click|bitcoin|link|balance|overdue|contact|press)\b/],
    why: "Utility companies send letters first and don't take gift cards or Zelle.", todo: "Call the number on your last bill and ask." },
  { id: "tax", name: "a fake message from the government",
    need: [/\b(irs|hmrc|internal revenue|social security|ssa|medicare|medicaid|tax (refund|rebate|return)|stimulus|economic impact|benefits? (office|department)|immigration|uscis|court|jury duty|warrant|federal|cra|centrelink|mygov|council tax)\b/, /\b(refund|rebate|eligible|claim|arrest\w*|warrant|legal action|lawsuit|suspended|unpaid|owe|overdue|fine|penalty|verify|approved|pending|missed|confirm your|new card)\b/],
    links: true, why: "Government offices write letters. They don't text a link or threaten arrest.", todo: "Find the office's real number yourself and ask." },
  { id: "job", name: "a fake job offer", strong: true,
    need: [/\b(job|position|part.?time|full.?time|remote(ly)?|work from home|wfh|hiring|recruit\w*|vacanc\w*|mystery shopp\w*|assignment|resume|cv|hr (manager|department|team)|online (work|tasks?|merchants?)|opportunity|side (hustle|income)|flexible hours?)\b/, /(([$£€]\s?\d[\d,.]*k?|\b\d[\d,.]*\s?(usd|dollars|gbp|eur|usdt)\b)[^.\n]{0,30}\b(day|daily|week|weekly|hour|hourly|month|task|assignment)|\b(earn|make|paid|salary|pay|income|commission)[^.\n]{0,30}([$£€]\s?\d|\b\d[\d,]{2,}))/, /\b(whats ?app|telegram|signal|text (me|us|back)|reply|contact (me|us)|add (me|us)|message (me|us)|interested|no experience|minutes? (a|per) day|\d+.?\d* ?(minutes|mins|hours) (a|per|each) day|like (videos|youtube)|review|rate|optimi[sz]\w+|gift ?cards?|deposit)\b/],
    why: "Real recruiters don't text strangers big pay for easy work. Later you're asked to pay in.", todo: "Never pay to get a job or to get your earnings out. Look the company up and apply there." },
  { id: "invest", name: "an investment scam", strong: true,
    need: [/\b(invest\w*|crypto\w*|bitcoin|btc|ethereum|eth|forex|trading|trader|signals?|usdt|stocks?|mining|airdrop|token)\b/, /\b(guarantee\w*|risk.?free|no risk|profits?|doubl(e|ed|ing)|returns?|(\d+)\s?%|\d+x|(receive|get|send) [^.\n]{0,20}\bback\b|passive income|financial freedom|get rich|\d+k? (a|per) (day|week|month)|mentor|my (teacher|uncle|analyst|assistant)|withdraw\w*|vip|insider|seed phrase|recovery phrase|connect (your )?wallet|claim)\b/, /\b(join|group|whats ?app|telegram|dm|message|text|click|link|sign ?up|register|start|contact|teach|show you|help you|deposit|send|claim|connect)\b|https?:/],
    why: "Nobody can promise profit. The gains on the screen are made up.", todo: "Don't send money or connect a wallet. Never share your recovery phrase." },
  { id: "prize", name: "a fake prize",
    need: [/\b(you('ve| have)?( been)? (won|win|selected|chosen)|won (a|an|the|our|yourself) (free |brand |new |[$£€])|you are (a |the |our )?(lucky )?winner|lucky (draw|winner)|free ([\d,]+k? )?(nitro|robux|v-?bucks|skins?|iphone|ipad|gift ?card|ps5|giveaway|steam|money)|giveaway|rewards? (points|is waiting|expires?)|survey [^.\n]{0,60}(reward|gift|win|\$)|unclaimed|jackpot|lottery|sweepstakes?|expiring points|points (will |are |is )?expir\w*)\b/, /\b(claim|click|link|collect|redeem|reply|confirm|fee|shipping|verify|survey|here|enter|go to|visit|text|contact|login|log in|http)\b|https?:|\.(com|net|xyz|gg|top|shop|ru|info|site|online)\b/],
    why: "You can't win something you never entered.", todo: "Don't pay a fee or sign in to collect it." },
  { id: "invoice", name: "a fake invoice", strong: true,
    need: [/\b(norton|mc ?afee|geek ?squad|best ?buy|paypal|amazon|microsoft|windows defender|subscription|membership|invoice|order|purchase|auto.?renew\w*|renewal|iphone)\b/, /\b(charged|debited|renewed|renew(al)?|deducted|billed|payment of|total|amount)\b/, /\b(call|contact|dial|phone|toll.?free|helpline|help ?desk|customer (care|support|service)|billing (department|team))\b[^\n]{0,60}(\+?\d[\d\s().-]{8,}\d)/],
    why: "The charge isn't real. It's there so you call their number.", todo: "Don't call. Check your bank or the real app: the charge won't be there." },
  { id: "support", name: "a fake virus warning", strong: true,
    need: [/\b(your (computer|pc|device|phone|iphone|windows|system)|virus(es)?|trojan|malware|infected|hacked|spyware)\b/, /\b(infected|virus(es)?|trojan|blocked|locked|at risk|compromised|damaged|expired)\b/, /\b(call|contact|dial|microsoft|apple support|technician|support|remote|any ?desk|team ?viewer)\b/],
    why: "Microsoft and Apple don't warn you with a phone number.", todo: "Close it. Never let a stranger connect to your PC." },
  { id: "games", name: "a stolen-account scam from Discord or Steam", strong: true,
    need: [/\b((accident(al)?ly|mistaken(ly)?|by mistake) (report|ban)\w*|report(ed)? (you|your account)( by)? (accident|mistake)|(try|test|play)( out)? (my|our|this|a) (new )?(game|demo)|(playtest|beta test)\w*|vote for (my|our|me)|(my|our) (team|friend'?s?|csgo|cs2) [^.\n]{0,20}(vote|tournament)|(steam|discord|this|the|that|an?) ([a-z]+ )?(admin|support|staff|employee|moderator)|(steam|discord|ur|your) (account )?[^.\n]{0,30}(flagged|ban(ned)?|report(ed)?))\b/, /\b(appeal|link|vote|login|log in|dm|banned|terminated|disabled|illegal|fix (it|this)|skins?|knife|feedback|download)\b/],
    why: "The friend's account is often stolen, and the \"game\" or page steals yours.", todo: "Ask your friend another way. Don't run the file or talk to an \"admin\" they send you to." },
  { id: "boss", name: "a fake message from your boss", strong: true,
    need: [/\b(are you (available|free|at your desk|busy|in the office)|i'?m in a (meeting|conference)|can'?t (talk|call|take calls)|need (you to )?(a |handle )?(quick |urgent )?(favou?r|task|errand)|quick (favou?r|task))\b/, /\b(urgent\w*|asap|discreet\w*|confidential|gift|wire|transfer|payment|invoice|vendor|don'?t (call|tell)|reimburse|personal number|right away|immediately)\b/],
    why: "Scammers use your boss's name and hurry you so you won't check.", todo: "Call them or walk over before you do anything." },
  { id: "charity", name: "a money request you can't undo", strong: true,
    need: [/\b(send|transfer|pay|wire|lend|loan|borrow|needs?)\b[^.\n]{0,60}([$£€]\s?\d|\b\d{2,}\s?(usd|dollars|pounds|euros?|bucks)|money|cash|\d{2,} (on|via|by|through) (zelle|cash ?app|venmo|paypal))/, /\b(urgent\w*|emergency|asap|stuck|stranded|hospital|bail|jail|arrested|customs|locked out|(lost|stole\w*) (my )?(wallet|bag|passport|purse|cards?)|(wallet|bag|purse|phone) (was|got|is) (stolen|lost))\b/],
    softer: true, why: "A rushed story and a money request are how most of these start.", todo: "Call the person on a number you already have before you send anything." },
  { id: "fortune", name: "an inheritance scam", strong: true,
    need: [/\b(million|dear winner|[\d,]+,000,000|inheritance|next of kin|beneficiary|donat\w+|widow|lottery fund|compensation fund|late (client|husband|father))\b/, /([$£€]\s?\d|\bmillion|\bfunds?\b|\b\d[\d,]* ?(usd|dollars|gbp|euros?)\b)/, /\b(bank (details|account)|reply|contact|e-?mail me|send (me )?your|claim|transfer|full name)\b/],
    why: "There is no money. You'd be asked to pay fees to get it.", todo: "Delete it. Answering gets you more of them." },
  { id: "overpay", name: "an overpayment scam", strong: true,
    need: [/\b(che(ck|que)s?|overpa\w+)\b/, /\b(difference|the rest|remaining|forward|leftover)\b/, /\b(send|zelle|wire|transfer|refund|return|give)\b/, /([$£€]\s?\d)|\b(pay|check|cheque|zelle|money|cash)\b/],
    why: "The check bounces days later, and the money you sent on is gone.", todo: "Never send part of a payment back or on to someone else." },
  { id: "safe", name: "a fake bank call or text", strong: true,
    need: [/\b(safe|secure|protected|new|temporary|holding) account\b/, /\b(move|transfer|send|protect)\b/, /\b(bank|fraud|money|funds|savings|investigat\w+|police)\b/],
    why: "No bank asks you to move your money to keep it safe.", todo: "Stop talking to them. Call the number on the back of your card." },
  { id: "upgrade", name: "a fake payment message", strong: true,
    need: [/\b(zelle|venmo|cash ?app|paypal|payment)\b/, /\b(business account|upgrade|increase (your |the )?limit|pending until|on hold until|expand)\b/, /\b(send|refund|\$\s?\d+)\b/],
    why: "The buyer hasn't paid. Payment apps don't make you send money to receive money.", todo: "Check your real balance in the app. If it isn't there, they didn't pay." },
  { id: "loan", name: "a fake loan or grant", strong: true,
    need: [/\b(loans?|grant|credit line|line of credit|debt relief|funding)\b/, /\b(approved|pre-?approved|guaranteed|eligible|qualif\w+)\b/, /\b((processing|upfront|release|insurance|application|activation|transfer) (fee|payment)|deposit|gift ?cards?|bank (details|login)|pay the)\b/],
    why: "Real lenders don't ask for a fee before they lend.", todo: "Don't pay to get a loan or grant." },
  { id: "verify", name: "a fake safety check", strong: true,
    need: [/\b(prove|verif\w+|safe(ty)? (id|badge|check)|background check|age check)\b/, /\b(meet|date|dating|tinder|bumble|hinge|escort|buyer|seller|listing|marketplace|craigslist)\b/, /\b(credit card|debit card|card|register|link|site|id)\b/],
    why: "These \"verification\" pages sign your card up for payments.", todo: "Don't enter your card. Real dating and selling apps verify inside the app." },
  { id: "rent", name: "a fake rental", strong: true,
    need: [/\b(rent(al|ing)?|apartment|house|lease|landlord|room|property|airbnb)\b/, /\b(deposit|application fee|holding fee|first month)\b/, /\b(out of (town|state|the country)|overseas|abroad|can'?t (show|view|see|meet)|cannot (show|view|see|meet)|mail (you )?the keys|zelle|cash ?app|wire|western union|gift ?cards?|bitcoin)\b/],
    why: "The ad is copied and the \"landlord\" doesn't own the place.", todo: "Don't pay before you've been inside and met the owner." },
  { id: "sale", name: "a fake sale", strong: true,
    need: [/\b(deposit|zelle|cash ?app|gift ?cards?|wire|western union|bitcoin|friends (and|&) family)\b/, /\b(ship\w*|deliver\w*|sale|sell\w*|puppy|puppies|kitten\w*|tickets?|car|truck|item)\b/, /\b((can'?t|cannot|no|don'?t) [a-z ]{0,14}(visits?|see|view|meet|show|refunds?)|out of town|military|deployed|others are (asking|interested))\b/],
    why: "They want money before you can see it.", todo: "See it and get it before you pay, or pay in a way that can be refunded." },
  { id: "details", name: "a changed bank details trick", strong: true,
    need: [/\b(bank(ing)? (account|details|info\w*)|account (number|details)|payment details|direct deposit)\b/, /\b(ha(s|ve) changed|changed|new (bank|account|details|payment)|updated)\b/, /\b(invoice|payment|pay|transfer|supplier|vendor|payroll|salary|wire)\b/],
    why: "Scammers break into email and swap in their own account.", todo: "Call the company on a number you already have before you pay." },
  { id: "wrong", name: "a \"wrong number\" chat", soft: true,
    need: [/\b(wrong (number|person)|is this|are you|remember me|long time no (see|talk)|did you forget|dating (app|site)|tinder|hinge|bumble|got your (number|contact)|saved (your )?(number|contact)|we met|sorry to bother)\b/, /\b(nice to meet|friends?|fate|destiny|chat|coffee|dinner|golf|yoga|get to know|where are you from|you seem (nice|kind|friendly)|how have you been|my (assistant|secretary)|introduce myself|whats ?app|telegram)\b/],
    why: "Many of these are friendly for weeks, then talk about crypto.", todo: "You don't have to answer. Never send money to someone you've only texted." },
];

// Signs that turn up in every kind
const SIGNS = [
  ["rush", /\b(urgent\w*|immediately|asap|act now|right away|within (the next )?\d+ ?(hours?|hrs?|minutes?|mins?|days?)|within (24|48|12|a day|one day)|(before|by) (midnight|tonight|today|tomorrow)|last (chance|warning)|final (notice|warning|reminder)|expires? (today|soon|in|tonight)|today only|limited time|hurry|as soon as possible)\b/, "It rushes you."],
  ["threat", /\b(legal action|lawsuit|arrest\w*|police|prosecut\w*|credit (score|report|record)|permanent(ly)? (closed|deleted|suspended|banned|deletion|suspension|closure|ban)|will be (suspended|terminated|closed|deleted|disabled|locked|revoked)|additional (fees|charges|penalt\w+)|collections?( agency)?|licen[sc]e (will|may)|consequences)\b/, "It threatens you."],
  ["pay", /\b(gift ?cards?|bitcoin|btc|usdt|crypto(currency)?|western union|moneygram|wire transfer|zelle|cash ?app)\b/, "It wants payment you can't get back."],
  ["ff", /\bfriends (and|&|n) family\b|\bf ?& ?f only\b/, "\"Friends and family\" payments can't be refunded."],
  ["secret", /\b(your|the|ur) ([a-z]+ ){0,2}(password|passcode|pin( number)?|ssn|social security number|card (number|details|info\w*)|cvv|account (number|details)|bank details|login details|credentials|recovery phrase|seed phrase|date of birth)\b/, "It asks for private details."],
  ["move", /\b(whats ?app|telegram|(on|to|via) signal)\b/, "It wants to move to another app."],
  ["quiet", /\b(don'?t (tell|call|talk to|inform|mention)|do not (tell|call|inform|discuss)|keep (this|it) (a secret|between us|quiet|confidential)|between us|discreet\w*)\b/, "It tells you to keep quiet or not to call."],
  ["reply", /\b(reply|respond|text|type) (with )?["'“”‘’]?(y|yes|1)["'“”‘’]?\b[^.\n]{0,80}\b(link|activate|open|copy|safari|browser|exit)|(copy|paste) (the |this )?link (in)?to (your )?(safari|browser)/, "It asks you to reply so your phone unlocks its link."],
  ["dear", /\bdear (customer|user|sir|madam|sir\/madam|account holder|valued (customer|member)|client|beneficiary|friend|cardholder|member)\b|\bkindly\b/, "It doesn't know your name."],
];
const NEVER_SHARE = /\b(is|code:?|otp:?|pin:?)\s*[:#]?\s*[a-z]?-?\d{3}[ -]?\d{3,5}\b|\b\d{4,8}\b is your|\buse (code )?\d{4,8}\b/;
const LINKS = /(?:https?:\/\/|hxxps?:\/\/|www\.)[^\s<>"')\]]+|\b(?:[a-z0-9-]+(?:\.|\[\.\]))+(?:com|net|org|info|biz|xyz|top|shop|site|online|club|vip|icu|cc|ru|cn|gg|io|co|us|uk|me|app|dev|live|link|click|store|pro|help|support|today|world|life|cfd|sbs|bond|buzz|win|xin|bid|quest|cyou|lat|gift|ly|at|tk|ml|ga|cf|gq|pw|ws|in|eu|de|fr|ca|au|gov|edu|xin|mobi|fun|space|website|tech|cloud|page|digital|asia|network|center|email|finance|money|bid|loan|men|rest|quest|autos|nl|es|pl|ch|br|mx|jp|kr|sg|hk|nz|za|ie|pt|se|dk|fi)\b(?:\/[^\s<>"')\]]*)?/gi;
const ODD_ENDINGS = /\.(xyz|top|shop|site|online|club|vip|icu|cc|ru|cn|click|cfd|sbs|bond|buzz|win|xin|bid|quest|cyou|lat|gift|tk|ml|ga|cf|gq|pw|ws|life|live|world|help|today)$/;
const VERY_ODD = /\.(top|cfd|sbs|bond|buzz|xin|bid|quest|icu|cyou|vip|win|xyz|click|cc|lat|tk|ml|ga|cf|gq)$/;
const isOf = (h, d) => h === d || h.endsWith("." + d);
// companies whose name in a message should come with their own address
const OWNERS = [
  [/\b(usps|u\.?s\.? post(al service)?)\b/, "USPS", ["usps.com"]], [/\bfedex\b/, "FedEx", ["fedex.com"]], [/\bups\b/, "UPS", ["ups.com"]],
  [/\bdhl\b/, "DHL", ["dhl.com", "dhl.de", "dhl.co.uk"]], [/\broyal mail\b/, "Royal Mail", ["royalmail.com"]], [/\bevri\b/, "Evri", ["evri.com"]],
  [/\bmeta (business|support|ads?)\b/, "Meta", ["meta.com", "facebook.com", "fb.com"]], [/\b(irs|internal revenue)\b/, "the IRS", ["irs.gov"]], [/\bhmrc\b/, "HMRC", ["gov.uk"]], [/\bsocial security\b/, "Social Security", ["ssa.gov"]],
  [/\bchase\b/, "Chase", ["chase.com"]], [/\bwells ?fargo\b/, "Wells Fargo", ["wellsfargo.com", "wf.com"]], [/\bbank ?of ?america\b/, "Bank of America", ["bankofamerica.com", "bofa.com"]],
  [/\bciti(bank)?\b/, "Citi", ["citi.com", "citibank.com"]], [/\bcapital one\b/, "Capital One", ["capitalone.com"]], [/\bvenmo\b/, "Venmo", ["venmo.com"]], [/\bcash ?app\b/, "Cash App", ["cash.app", "cash.me"]], [/\bzelle\b/, "Zelle", ["zellepay.com", "zelle.com"]],
  [/\bverizon\b/, "Verizon", ["verizon.com", "vzw.com", "vz.to"]], [/\bat&t\b/, "AT&T", ["att.com", "att.net"]], [/\bt-?mobile\b/, "T-Mobile", ["t-mobile.com", "tmobile.com", "t-mo.co"]],
  [/\bwal-?mart\b/, "Walmart", ["walmart.com", "walmart.ca"]], [/\bcostco\b/, "Costco", ["costco.com", "costco.ca", "costco.co.uk"]], [/\bbest ?buy\b/, "Best Buy", ["bestbuy.com", "bestbuy.ca"]],
  [/\bcanada post\b/, "Canada Post", ["canadapost.ca", "canadapost-postescanada.ca"]], [/\baus(tralia )?post\b/, "Australia Post", ["auspost.com.au"]], [/\bdpd\b/, "DPD", ["dpd.com", "dpd.co.uk", "dpd.de"]],
  [/\bmc ?afee\b/, "McAfee", ["mcafee.com"]], [/\bnorton\b/, "Norton", ["norton.com"]], [/\btrust ?wallet\b/, "Trust Wallet", ["trustwallet.com"]], [/\bspotify\b/, "Spotify", ["spotify.com", "spotify.link"]],
  [/\bwhats ?app\b/, "WhatsApp", ["whatsapp.com", "wa.me"]], [/\btik ?tok\b/, "TikTok", ["tiktok.com"]], [/\bsnap ?chat\b/, "Snapchat", ["snapchat.com"]], [/\btelegram\b/, "Telegram", ["telegram.org", "t.me"]],
  [/\bebay\b/, "eBay", ["ebay.com", "ebay.co.uk", "ebay.de", "ebay.ca", "ebay.com.au"]], [/\bhsbc\b/, "HSBC", ["hsbc.com", "hsbc.co.uk"]], [/\bbarclays\b/, "Barclays", ["barclays.co.uk", "barclays.com"]],
  [/\blloyds\b/, "Lloyds", ["lloydsbank.com", "lloydsbank.co.uk"]], [/\bsantander\b/, "Santander", ["santander.co.uk", "santander.com", "santanderbank.com"]], [/\brevolut\b/, "Revolut", ["revolut.com"]],
  [/\be-?z ?-?pass\b/, "E-ZPass", []], [/\bdmv\b/, "the DMV", []],
];
// other big names' real addresses, so an ordinary notice isn't taken for a scam
const KNOWN = ["uber.com", "ubereats.com", "lyft.com", "doordash.com", "grubhub.com", "instacart.com", "airbnb.com", "booking.com", "expedia.com", "hulu.com", "disneyplus.com", "max.com", "paramountplus.com", "youtube.com",
  "youtu.be", "target.com", "etsy.com", "homedepot.com", "lowes.com", "ikea.com", "nike.com", "wayfair.com", "shein.com", "temu.com", "aliexpress.com", "macys.com", "cvs.com", "walgreens.com", "starbucks.com",
  "united.com", "delta.com", "southwest.com", "aa.com", "jetblue.com", "zoom.us", "slack.com", "dropbox.com", "adobe.com", "linkedin.com", "lnkd.in", "indeed.com", "reddit.com", "redd.it", "x.com", "twitter.com",
  "pinterest.com", "imdb.com", "wikipedia.org", "nytimes.com", "bbc.co.uk", "bbc.com", "cnn.com", "zillow.com", "eventbrite.com", "ticketmaster.com", "stubhub.com", "openai.com", "chatgpt.com", "claude.ai",
  "calendly.com", "opentable.com", "xfinity.com", "comcast.com", "spectrum.com", "vodafone.co.uk", "ee.co.uk", "o2.co.uk", "americanexpress.com", "discover.com", "usbank.com", "pnc.com", "highkeeplabs.com"];
const ANYONES = /^(sites|docs|forms|drive|storage)\.google(apis)?\.com$|\.sharepoint\.com$|\.blob\.core\.windows\.net$|amazonaws\.com$/;       // real companies' addresses where anyone can put a page
const official = (h) => !ANYONES.test(h) && (Object.values(BRANDS).some((b) => b.real.some((d) => isOf(h, d))) || OWNERS.some((o) => o[2].some((d) => isOf(h, d)))
  || KNOWN.some((d) => isOf(h, d)) || /\.(gov|mil)(\.[a-z]{2})?$|\.edu$/.test(h));
const tidy = (t) => t.normalize("NFKC").replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "").replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/\s+\n/g, "\n");


// ---------- the small model: 40-odd yes/no questions about the message, weighed by what 6,000 reported scam texts have in common ----------
const WORDS = {
  // what it's about
  t_bank: /\b(bank\w*|account|a\/?c|acct?|card|debit|credit|zelle|venmo|cash ?app|paypal|wallet|payee|kyc|pan ?card|net ?banking|i?mobile banking|upi|otp|funds|chase|wells ?fargo|citi|hsbc|barclays|lloyds|natwest|santander|monzo|revolut|sbi|hdfc|icici|coinbase|binance|credit union)\b/,
  t_parcel: /\b(usps|post(al)? ?(office|service)?|fedex|ups|dhl|royal mail|evri|hermes|dpd|gls|parcel|package|shipment|courier|deliver\w*|(our|the|local) depot|customs|tracking)\b/,
  t_gov: /\b(irs|hmrc|gov(ernment|t)?|mygov\w*|tax|social security|medicare|medicaid|unemployment|dmv|dvla|council|benefits?|stimulus|federal|court|fine|toll\w*|e-?z ?-?pass|parking|driver'?s? licen[sc]e|licen[sc]e|covid|nhs|department|dept)\b/,
  t_phone: /\b(sim|mobile (number|plan)|network|data plan|plan|bill|verizon|at&t|t-?mobile|vodafone|o2|ee|optus|telstra|airtel|jio|vi|three|broadband|voicemail|recharge)\b/,
  t_online: /\b(netflix|amazon|prime|apple|icloud|microsoft|google|facebook|instagram|meta|whats ?app|steam|discord|roblox|spotify|e-?mail|mailbox|password|profile|subscription|membership|storage)\b/,
  t_job: /\b(job|hiring|recruit\w*|part.?time|remote|work from home|salary|vacanc\w*|resume|cv|position|hr)\b/,
  t_invest: /\b(invest\w*|crypto\w*|bitcoin|btc|usdt|forex|trading|trader|signals?|stocks?|profits?|casino|bet(ting)?|loan|bonus)\b/,
  // what went wrong
  p_block: /\b(block\w*|suspen\w*|lock\w*|froze\w*|restrict\w*|de-?activat\w*|terminat\w*|clos(ed|ure|ing)|disabled?|on hold|placed on|limited|cancel(led|lation)?|avoid|paused|interrupt\w*|revoked?|discontinu\w*)\b/,
  p_expire: /\b(expir\w*|last day|will lapse|deadline|before it'?s)\b/,
  p_pay: /\b(unpaid|outstanding|overdue|past due|owe|owing|declined|unsuccessful|failed|unable to|could ?n[o']t|cannot|not (been )?(paid|received|processed)|fee|charges?|penalt\w+|insufficient|problem|issue|error|incomplete|incorrect|invalid|missing)\b/,
  p_strange: /\b(unusual|suspicious|un-?auth\w*|unrecogni[sz]ed|unknown|new (device|payee|login|sign.?in)|attempt\w*|irregular|fraud\w*|security (alert|reasons|notice)|alert|detected|compromised)\b/,
  p_notyou: /\b((if|was) (this|it|that) (was|is|wasn'?t|isn'?t|not)( not)? ?(you)?|not you|wasn'?t you|didn'?t (make|request|authori[sz]e|do this)|did not (make|request|authori[sz]e)|not (made|requested|authori[sz]ed) by you|don'?t recogni[sz]e)\b/,
  p_gain: /\b(refund\w*|rebate|entitled|eligible|credited|w[oi]n|won|winner|prize|reward\w*|points|free|gift\w*|offer|claim\w*|redeem\w*|lucky|selected|chosen|congrat\w*|approved|pre-?approved|compensation|grant|payout|cash ?back|voucher|giveaway)\b/,
  // what it wants
  a_click: /\b(click\w*|tap|press|follow (the|this|our)|(the|this|via|below|secure|following|provided) (link|url|website|site)|link (below|provided|here)|here|visit|go to|log ?-?in|log ?on|sign ?in|check now|open)\b/,
  a_update: /\b(update\w*|verif\w*|confirm\w*|validat\w*|complete|submit|re-?activat\w*|regist\w*|unlock|restore|review|secure your|re-?schedul\w*|re-?deliver\w*|provide|settle|resolve|authenticat\w*|link your|re-?new)\b/,
  a_call: /\bpress \d\b|\b(call|contact|dial|phone|ring|reach)\b[^\n]{0,50}\d[\d\s().-]{6,}\d/,
  a_pay: /\b(pay|send|transfer|deposit|wire)\b/,
  a_reply: /\b(reply|respond|text|answer)\b/,
  a_app: /\b(whats ?app|telegram|signal|install|download|any ?desk|apk)\b/,
  // how it says it
  h_dear: /\bdear ?\w*\b|\bkindly\b|\bvalued\b/,
  h_rush: /\b(urgent\w*|immediate\w*|asap|now|today|tonight|within|hours?|hrs?|soon|final|last|act|important|attention|action required|quickly|instantly)\b/,
  h_threat: /\b(legal|lawsuit|arrest\w*|police|prosecut\w*|credit (score|report)|permanent\w*|additional|collections?|consequences|warrant|bailiffs?)\b/,
  h_your: /\byour\b/,
  h_stop: /\b(reply|text|send) stop\b|\bopt.?out\b|\bunsubscribe\b/,
  h_amount: /([$£€₹]|\b(rs|inr|usd|gbp|eur|ngn))\.? ?\d/,
  // what real messages have
  g_i: /\b(i|i'?m|i'?ll|i'?ve|me|my|we'?re|she|he|lol|haha|ok|okay|yeah|hey|u|ur|gonna|wanna|love|mom|dad|babe|bro)\b/,
  g_done: /\b(delivered|arriv\w+|on its way|shipped|ready|confirmed|received|thank(s| you)|scheduled|appointment|see you|picked up|has been processed|successful(ly)?|booking|reservation|order)\b/,
  g_code: /\b(code|otp|pin|passcode)\b[^\n]{0,20}\b[a-z]?-?\d{3}[ -]?\d{1,5}\b|\b\d{4,8}\b is (your|the)|\bdo(n'?t| not) share\b|\bnever share\b/,
  g_last4: /\b(ending|ends) (in |with )?\*?x?\d{3,4}\b|\bx{2,}\d{3,4}|\*{2,}\d{3,4}/,
};
const ODD_LETTERS = { "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "і": "i", "ѕ": "s", "к": "k", "м": "m", "т": "t", "в": "b", "н": "h", "ο": "o", "α": "a", "ι": "i", "ν": "v", "ı": "i", "ɑ": "a", "ӏ": "l", "ԁ": "d", "ո": "n" };
const TELLS = /\b(account|acct|application|login|verify|verified|paypal|bank|suspended|security|update|click|locked|blocked|amazon|apple|netflix|package|parcel|delivery|card|confirm|payment|claim|customer|kyc|reward|refund|support|wallet|online|mobile|service|invoice|office)\b/g;
/** Scammers write acc0unt, KC'Y or аccount (Cyrillic a) to slip past filters. Undo it, and remember that they did. */
function undisguise(low) {
  const plain = low.replace(/[^\x00-\x7f]/g, (c) => ODD_LETTERS[c] || c)
    .replace(/[a-z0-9@$'"|!.-]{4,}/g, (w) => (/[a-z]/.test(w) && /[a-z][0-9@$'"|!.-]+[a-z]/.test(w) ? w.replace(/0/g, "o").replace(/1|\||!/g, "l").replace(/3/g, "e").replace(/4|@/g, "a").replace(/5|\$/g, "s").replace(/(?<=[a-z])['".-](?=[a-z])/g, "") : w));
  const count = (t) => (t.match(TELLS) || []).length;
  return count(plain) > count(low) ? [plain, true] : [low, false];
}
const GROUPS = { problem: ["p_block", "p_expire", "p_pay", "p_strange", "p_notyou"], topic: ["t_bank", "t_parcel", "t_gov", "t_phone", "t_online"], act: ["a_click", "a_update"] };
/** The answers, as {name: 1}. */
function ask(clean, low, links) {
  const [t, disguised] = undisguise(clean);
  const f = {};
  for (const [k, r] of Object.entries(WORDS)) if (r.test(t)) f[k] = 1;
  for (const [g, list] of Object.entries(GROUPS)) if (list.some((k) => f[k])) f[g] = 1;
  if (disguised) f.disguised = 1;
  const own = links.some((l) => l.official), other = links.some((l) => !l.official && !l.short), short = links.some((l) => l.short);
  if (own) f.l_own = 1;
  if (other) f.l_other = 1;
  if (short) f.l_short = 1;
  if (links.some((l) => ODD_ENDINGS.test(l.host))) f.l_odd = 1;
  const way = other || short || f.a_call;
  if (!way && !own && !f.a_app && !(f.a_reply && !f.h_stop)) f.x_nothing = 1;      // nothing to tap, call or answer
  if (way && f.problem) f.x_problem_way = 1;
  if (way && f.p_gain) f.x_gain_way = 1;
  if (way && f.a_update) f.x_update_way = 1;
  if (way && f.act && f.topic) f.x_topic_way = 1;
  if (f.problem && f.act && f.topic) f.x_problem_act = 1;
  if (f.p_block && f.a_update) f.x_block_update = 1;
  if (f.p_strange && f.p_notyou && way) f.x_notyou_way = 1;
  if (f.p_gain && f.act) f.x_gain_act = 1;
  if (f.g_i && !f.topic && !way) f.x_chat = 1;
  if (f.g_done && !f.problem) f.x_fine = 1;
  if (t.split(/\s+/).length < 9) f.brief = 1;
  return f;
}
const WEIGHTS = /*W*/{"a_app":0.9,"a_call":2.43,"a_click":0.93,"a_pay":0.72,"a_reply":1.0,"a_update":0.33,"act":-0.16,"brief":-0.59,"g_code":-0.31,"g_done":-0.65,"g_i":-0.19,"g_last4":0.18,"h_amount":0.65,"h_dear":2.05,"h_rush":0.8,"h_stop":-0.41,"h_threat":0.36,"h_your":-0.27,"l_other":2.91,"l_own":-2.12,"l_short":0.06,"p_block":0.42,"p_expire":0.16,"p_gain":0.79,"p_notyou":0.32,"p_pay":-0.1,"p_strange":0.63,"problem":0.55,"t_bank":0.75,"t_gov":-0.45,"t_invest":0.85,"t_job":0.07,"t_online":-0.35,"t_parcel":0.6,"t_phone":0.91,"topic":1.96,"x_block_update":-0.17,"x_chat":-0.92,"x_fine":-0.7,"x_gain_act":0.52,"x_gain_way":1.05,"x_nothing":-4.16,"x_notyou_way":0.13,"x_problem_act":-0.27,"x_problem_way":1.37,"x_topic_way":0.96,"x_update_way":0.67,"base":-3.0}/*W*/;
const chance = (f) => { let z = WEIGHTS.base || 0; for (const k in f) z += WEIGHTS[k] || 0; return 1 / (1 + Math.exp(-z)); };

const SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "is.gd", "v.gd", "cutt.ly", "rb.gy", "rebrand.ly", "ow.ly", "buff.ly", "shorturl.at", "t.ly", "tiny.cc", "bl.ink", "s.id", "goo.gl", "adf.ly", "bit.do"]);
/** Every address in the message: [{host, fake, brand, short, official}] */
function linksIn(raw) {
  const hosts = new Set();
  for (const m of tidy(raw).replace(/hxxp/gi, "http").replace(/\[\.\]/g, ".").match(LINKS) || []) {
    try { hosts.add(new URL(/^https?:\/\//i.test(m) ? m : "http://" + m).hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "")); } catch { /* not an address */ }
  }
  return [...hosts].filter((h) => h.includes(".")).slice(0, 12).map((host) => {
    const f = lookalike(host);
    return { host, fake: !!f, brand: f && f.brand, short: SHORTENERS.has(host), official: official(host) };
  });
}
const CAREFUL = .75, SURE = .93;
/** Which kind it is when only the model noticed. */
function guess(f) {
  const id = f.t_parcel ? "parcel" : f.t_gov ? "tax" : f.t_job ? "job" : f.t_bank || f.t_online || f.t_phone ? "bank" : f.p_gain ? "prize" : "";
  return KINDS.find((k) => k.id === id) || null;
}
/** In plain words, what the model saw. */
function reasons(f, links) {
  const out = [];
  if (f.disguised) out.push("It uses odd letters or symbols to get past spam filters.");
  const l = links.find((x) => !x.official && !x.short);
  if (f.problem && f.act && l) out.push(["It says there's a problem and sends you to ", { b: l.host }, "."]);
  else if (f.p_gain && l) out.push(["It offers you something and sends you to ", { b: l.host }, "."]);
  else if (l) out.push(["It wants you to open ", { b: l.host }, "."]);
  if (f.a_call && f.problem) out.push("It gives its own phone number instead of telling you to look it up.");
  return out;
}

/** Reads a message. links: [{host, bad, fake, short}] as the link checker sees them. Gives {level, kind, why[], todo[]}. */
function readMessage(raw, links) {
  const text = tidy(raw), low = text.toLowerCase(), clean = low.replace(LINKS, " ");
  const hits = KINDS.filter((k) => k.need.every((r) => r.test(k.id === "prize" ? low : clean)) && !(k.not && k.not.test(clean)));
  const signs = SIGNS.filter(([id, r]) => r.test(clean));
  const has = (id) => signs.some((s) => s[0] === id);
  const why = [];
  let score = 0;
  const bad = links.find((l) => l.bad), fake = links.find((l) => l.fake && !l.bad);
  if (bad) { score += 10; why.push(["It links to a known scam site: ", { b: bad.host }]); }
  if (fake) { score += 8; why.push([fake.brand ? `Its link pretends to be ${fake.brand}: ` : "Its link copies a well-known site: ", { b: fake.host }]); }
  // the message says "USPS", the link goes somewhere else
  let off = null, copied = false;
  if (links.length && !bad && !fake) {
    const named = OWNERS.filter(([r]) => r.test(clean)).map(([, name, sites]) => [name, sites])
      .concat(Object.entries(BRANDS).filter(([n, b]) => new RegExp(`\\b${n.toLowerCase()}\\b`).test(clean)).map(([n, b]) => [n, b.real]));
    const own = (h) => named.some(([, sites]) => sites.some((d) => isOf(h, d))) || /\.gov(\.[a-z]{2})?$/.test(h);
    const copy = links.find((l) => !own(l.host) && named.some(([name]) => { const w = name.replace(/^the /, "").toLowerCase().replace(/[^a-z]/g, ""); return w.length > 3 && l.host.replace(/[^a-z]/g, "").includes(w); }));
    if (copy) { copied = true; score += 5; why.push(["The link uses the company's name but isn't theirs: ", { b: copy.host }]); }
    else if (named.length && !links.some((l) => own(l.host))) off = [named[0][0], links.find((l) => !l.short)?.host || links[0].host];
  }
  if (has("secret") && /\b(send|give|tell|reply with|provide|enter|text) (me |us )?(your|the)\b/.test(clean)) score += 2;
  const allReal = links.length > 0 && links.every((l) => l.official);
  const f = ask(clean, low, links), p = chance(f);
  const best = hits.find((k) => k.strong) || hits[0];
  const code = NEVER_SHARE.test(clean) && !(best && best.strong);
  if (best) {
    score += best.strong ? 5 : best.soft ? 3 : best.softer ? 3 : best.links ? 2 : 3;
    if (best.softer && best.id === "family" && /\b(whats ?app|(text|message|save|add|call) (me|this|it)|delete|pay|money|bill|urgent)\b/.test(clean)) score += 2;
    if (best.id === "prize" && /\b(pay|only|small|cover)\b[^.\n]{0,30}\b(shipping|fee|delivery)\b|\b(log ?in|sign in|enter)\b/.test(clean)) score += 2;
    if (best.id === "tax" && has("threat")) score += 2;
    if (best.links && /\b(call|contact|dial|phone)\b[^\n]{0,40}\d[\d\s().-]{8,}\d|\bpress \d\b/.test(clean)) score += 3;       // a warning with its own phone number
    why.push(best.why);
  }
  if (off && best) { score += 4; why.push([`It talks about ${off[0]}, but the link goes to `, { b: off[1] }, "."]); }
  else if (off) { score += signs.length ? 3 : 1; if (signs.length) why.push([`It talks about ${off[0]}, but the link goes to `, { b: off[1] }, "."]); }
  if (off && (ODD_ENDINGS.test(off[1]) || /\.info$/.test(off[1]))) { score += 2; if (!best && !signs.length) why.push([`It talks about ${off[0]}, but the link goes to `, { b: off[1] }, "."]); }
  if (!bad && !fake && !off) {
    const odd = links.find((l) => ODD_ENDINGS.test(l.host));
    if (odd && !odd.official) { score += best || VERY_ODD.test(odd.host) ? 3 : 2; if (!copied && (best || signs.length || VERY_ODD.test(odd.host))) why.push(["The link goes to an odd address: ", { b: odd.host }]); }
    else if (best && links.some((l) => !l.official && !l.short)) score += best.links ? 2 : 1;
  }
  if (links.some((l) => l.short) && !bad) { score += best ? 2 : 1; why.push("It hides where the link goes."); }
  for (const [id, , line] of signs) {
    score += { rush: 1, threat: 1, pay: 1, ff: 3, secret: 2, move: 1, quiet: 2, reply: 5, dear: 1 }[id];
    if (!(id === "pay" && best && best.id === "gift")) why.push(line);
  }
  if (allReal && !(best && best.strong)) score = Math.min(score, 2);
  if (best && !best.strong && !best.soft && !links.length && !f.a_call && (f.h_stop || (best.links && f.x_nothing)) && !has("reply")) score = Math.min(score, 2);
  if (!links.length && best && best.links && !has("reply") && !/\b(call|click|link|tap|log ?in|reply)\b/.test(clean)) score = Math.min(score, 3);
  let level = score >= 5 ? "bad" : score >= 3 ? "warn" : "none";
  // the model speaks up where the lists above don't know the wording
  if (!allReal && p >= CAREFUL) {
    const sure = p >= SURE && !f.x_nothing && !f.g_i;
    if (sure && level !== "bad") level = "bad"; else if (level === "none") level = "warn";
    if (!best) why.unshift(...reasons(f, links));
  }
  return { level, score, p, act: !f.x_nothing, kind: level === "none" ? null : best || guess(f), code: code && level === "none", why: level === "none" ? [] : why.slice(0, 4), todo: (best || (level !== "none" && guess(f)) || {}).todo || NOTE,
    signs: signs.map((s) => s[0]), short: clean.trim().split(/\s+/).length < 4 };
}
const KEEP = 10;
const pieces = new Map();
let fresh = null;
const FRESH_URL = "https://raw.githubusercontent.com/Wubbu/highkeep/data/threats/fresh.txt";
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

// ---------- the page ----------
const $ = (id) => document.getElementById(id);
function show(kind, title, ...parts) {
  const box = $("mcResult");
  box.className = "lc-result " + kind;
  const el = (tag, what, cls) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    for (const x of [].concat(what)) e.append(x && x.b ? Object.assign(document.createElement("b"), { textContent: x.b }) : x);
    return e;
  };
  box.replaceChildren(el("h2", title), ...parts.filter(Boolean).map((p) => {
    if (!p.list) return el("p", p.text || p, p.cls);
    const ul = document.createElement("ul");
    ul.append(...p.list.map((x) => el("li", x)));
    return ul;
  }));
  box.hidden = false;
  $("mcMore").hidden = kind === "ask";
  if (box.getBoundingClientRect().bottom > innerHeight) box.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
const ENGLISH = /\b(the|you|your|to|is|and|for|of|we|it|in|on|i|this|have|please|not|be|has|was|are|my|me|with|will)\b/gi;
const REPORT = "To report it, forward the text to 7726. That works in the US, UK and Canada.";
async function check(text) {
  if (text.trim().length < 12) return show("ask", "Paste the whole message", "The more of it you paste, the better the answer.");
  const links = linksIn(text);
  try {
    const now = await loadFresh();
    await Promise.all(links.map(async (l) => {
      const ds = parents(l.host);
      l.bad = !l.official && (ds.some((d) => now.has(d)) || (await Promise.all(ds.map(listed))).includes(true));
    }));
  } catch { /* the list didn't load: the words can still be checked */ }
  const r = readMessage(text, links);
  const named = r.kind && r.kind.name;
  if (r.level === "bad") return show("bad", "This looks like a scam", named && { text: ["It looks like ", { b: named }, "."] }, { list: r.why }, { text: [{ b: "What to do: " }, r.todo] }, { text: REPORT, cls: "lc-host" });
  if (r.level === "warn") return show("warn", "Be careful with this one", named && { text: ["It could be ", { b: named }, "."] }, r.why.length && { list: r.why }, { text: [{ b: "What to do: " }, r.todo] });
  if (r.code) return show("good", "This is a login code", "Someone, maybe you, just tried to sign in. Never give this code to anyone, whatever they say.", "Didn't ask for it? You can ignore it. Your account is only at risk if you share the code.");
  const words = text.trim().split(/\s+/).length;
  if (words > 5 && (text.match(ENGLISH) || []).length < words / 14) return show("ask", "This checker reads English", links.length ? "We checked the links in it, and none are on our list of dangerous sites. We couldn't check the words." : "We couldn't check the words in this message.");
  show("good", "No warning signs", links.length ? "The words and links look normal." : "The words look normal.",
    { text: [{ b: "That doesn't prove it's real. " }, "If it asks for money, a code or a login, contact them another way first."] });
}
$("mcForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = $("mcGo");
  b.disabled = true;
  try { await check($("mcInput").value); } finally { b.disabled = false; }
});
$("mcInput").addEventListener("focus", loadFresh, { once: true });
for (const b of document.querySelectorAll("[data-msg]")) b.addEventListener("click", () => {
  $("mcInput").value = b.dataset.msg;
  $("mcForm").requestSubmit();
});
})();

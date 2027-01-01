#!/usr/bin/env python3
"""Highkeep Autopilot: promotes Highkeep every day with no one at the keyboard. Runs on GitHub Actions (free).

Every day it:
  1. Reads the public HaGeZi threat lists and finds sites pretending to be Discord, Steam, Roblox, PayPal and others
     (the same look-alike check the Highkeep extension uses), and compares with the last run.
  2. Writes one short post from real numbers and real pages on highkeeplabs.com (scam alerts, safety tips, guides,
     safe-download pages, product highlights, install milestones). An AI key is optional: it only rewords the draft and
     its output is thrown away if it changes a number or a link.
  3. Posts it to Highkeep's OWN accounts that have a secret set: Bluesky, Mastodon, a Discord channel (webhook),
     a Telegram channel.
  4. Once a week, publishes a "Scam Watch" article on highkeeplabs.com/blog (search engines get told by IndexNow).
  5. Refreshes the lists of known fake sites on highkeeplabs.com/fake-sites (fakesites.py).
  6. Adds tomorrow's puzzles to the daily game highkeeplabs.com/scamdle (scamdle.py).

It never posts in other people's communities, never comments, follows, likes or messages anyone.
Secrets (Settings > Secrets and variables > Actions): BLUESKY_HANDLE + BLUESKY_APP_PASSWORD, MASTODON_URL + MASTODON_TOKEN,
DISCORD_WEBHOOK_URL, TELEGRAM_BOT_TOKEN + TELEGRAM_CHANNEL, GROQ_API_KEY (optional). Missing ones are skipped.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import html
import json
import os
import random
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import fakesites
import scamdle

ROOT = Path(__file__).resolve().parent.parent
STATE_DIR = Path(os.environ.get("AUTOPILOT_STATE", ROOT / ".autopilot-state"))
STATE_FILE = STATE_DIR / "state.json"
SITE = "https://highkeeplabs.com"
DOWNLOAD = "https://github.com/Wubbu/highkeep/releases/latest/download/HighkeepSetup.exe"
SEND = "mailto:?subject=Highkeep&amp;body=https%3A%2F%2Fhighkeeplabs.com"      # phones can't run a Windows program
DRY = os.environ.get("AUTOPILOT_DRY_RUN", "") == "1"
TODAY = dt.date.fromisoformat(os.environ["AUTOPILOT_DATE"]) if os.environ.get("AUTOPILOT_DATE") else dt.datetime.now(dt.timezone.utc).date()
LISTS = [
    "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/fake-onlydomains.txt",
    "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/tif.medium-onlydomains.txt",
]
UA = "HighkeepAutopilot/1.0 (+https://highkeeplabs.com)"
summary_lines: list[str] = []


def log(line: str):
    print(line, flush=True)
    summary_lines.append(line)


def http(url, data=None, headers=None, method=None, timeout=40):
    body = None
    hdrs = {"User-Agent": UA, **(headers or {})}
    if isinstance(data, (dict, list)):
        body = json.dumps(data).encode()
        hdrs.setdefault("Content-Type", "application/json")
    elif isinstance(data, str):
        body = data.encode()
    elif isinstance(data, bytes):
        body = data
    req = urllib.request.Request(url, data=body, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", errors="replace")


# ---------------------------------------------------------------- look-alike detection (same rules as the extension)
BRANDS = {
    "Discord": {"tokens": ["discord", "discordapp", "discordnitro"], "real": ["discord.com", "discord.gg", "discordapp.com", "discordapp.net", "discord.media", "discord.new", "discordstatus.com", "discord.dev"]},
    "Steam": {"tokens": ["steamcommunity", "steampowered"], "short": ["steam"], "real": ["steamcommunity.com", "steampowered.com", "steamstatic.com", "steamgames.com", "steam.tv", "steamchina.com"]},
    "Roblox": {"tokens": ["roblox"], "real": ["roblox.com", "rbxcdn.com", "roblox.qq.com", "robloxdev.com"]},
    "PayPal": {"tokens": ["paypal"], "real": ["paypal.com", "paypal.me", "paypalobjects.com", "paypal-community.com"]},
    "Epic Games": {"tokens": ["epicgames"], "real": ["epicgames.com", "unrealengine.com", "fortnite.com", "epicgames.dev"]},
    "Microsoft": {"tokens": ["microsoft", "microsoftonline"], "real": ["microsoft.com", "microsoftonline.com", "live.com", "office.com", "outlook.com", "xbox.com", "microsoft365.com", "windows.com", "bing.com", "msn.com", "azure.com", "github.com"]},
    "Apple": {"tokens": ["icloud"], "short": ["apple"], "real": ["apple.com", "icloud.com", "apple.news", "mzstatic.com"]},
    "Instagram": {"tokens": ["instagram"], "real": ["instagram.com", "cdninstagram.com", "ig.me"]},
    "Facebook": {"tokens": ["facebook"], "real": ["facebook.com", "fb.com", "fbcdn.net", "messenger.com", "meta.com", "fb.me"]},
    "Netflix": {"tokens": ["netflix"], "real": ["netflix.com", "nflxext.com", "nflximg.net", "nflxvideo.net"]},
    "Amazon": {"tokens": [], "short": ["amazon"], "real": ["amazon.com", "amazon.co.uk", "amazon.ca", "amazon.de", "amazon.com.au", "amazonaws.com", "media-amazon.com", "amazon.jobs", "a.co"]},
    "MetaMask": {"tokens": ["metamask"], "real": ["metamask.io"]},
    "Coinbase": {"tokens": ["coinbase"], "real": ["coinbase.com", "cb.com"]},
    "Binance": {"tokens": ["binance"], "real": ["binance.com", "binance.us", "bnbstatic.com"]},
    "Twitch": {"tokens": ["twitch"], "real": ["twitch.tv", "twitchcdn.net", "ttvnw.net", "twitchsvc.net"]},
    "Minecraft": {"tokens": ["minecraft"], "real": ["minecraft.net", "minecraft.wiki"]},
}
FAN_SITES = {"steamdb.info", "steamcharts.com", "steamgifts.com", "top.gg", "discord.me", "disboard.org", "rolimons.com",
             "minecraftforum.net", "planetminecraft.com", "curseforge.com", "modrinth.com", "twitchtracker.com"}
REAL_WORDS = {"ample", "apples", "applet", "apply", "dapple", "discard", "discoid", "steak", "steal", "stead", "stream",
              "streams", "switch", "witch", "papal", "steamy", "discordant", "discordance", "twitching", "twitcher", "steer",
              "cloud", "clouds", "finance", "finances", "paypay", "minance", "binary"}
SCAM_WORDS = {"gift", "gifts", "prize", "reward", "rewards", "free", "giveaway", "login", "signin", "verify", "verification",
              "secure", "security", "support", "account", "wallet", "refund", "billing", "update", "unlock", "recover",
              "claim", "bonus", "promo", "nitro", "skins", "help", "service", "auth"}
SWAPS = [("rn", "m"), ("vv", "w"), ("0", "o"), ("1", "l"), ("3", "e"), ("4", "a"), ("5", "s"), ("7", "t")]


def _parents(host):
    p = host.split(".")
    return [".".join(p[i:]) for i in range(len(p) - 1)]


def _squash(label):
    low = label.lower()
    for a, b in SWAPS:
        low = low.replace(a, b)
    return low.replace("-", "")


def _near(a, b):
    if abs(len(a) - len(b)) > 1:
        return False
    i = j = edits = 0
    while i < len(a) and j < len(b):
        if a[i] == b[j]:
            i += 1
            j += 1
            continue
        edits += 1
        if edits > 1:
            return False
        if len(a) > len(b):
            i += 1
        elif len(b) > len(a):
            j += 1
        else:
            i += 1
            j += 1
    return edits + (len(a) - i) + (len(b) - j) <= 1


def impersonates(host: str) -> str | None:
    chain = _parents(host)
    if any(d in FAN_SITES for d in chain):
        return None
    whole, parts = [], []
    for raw in host.split(".")[:-1]:
        if raw not in REAL_WORDS:
            whole.append((raw, _squash(raw)))
        for part in raw.split("-"):
            if len(part) >= 4 and part not in REAL_WORDS:
                parts.append((part, _squash(part)))
    for brand, b in BRANDS.items():
        if any(d in b["real"] for d in chain):
            return None
        for raw, sq in whole + parts:
            for t in b["tokens"]:
                if ("-" not in raw and t in sq) or (len(sq) >= len(t) and _near(sq, t)):
                    return brand
        for raw, sq in whole:
            for t in b.get("short", []):
                if sq == t or (len(sq) >= len(t) and _near(sq, t)):
                    return brand
        for t in b.get("short", []):
            if any(sq == t for _, sq in parts) and any(sq in SCAM_WORDS for _, sq in parts):
                return brand
    return None


def scan_lists() -> dict[str, list[str]]:
    found: dict[str, set[str]] = {}
    for url in LISTS:
        status, text = http(url, timeout=120)
        if status != 200:
            log(f"couldn't read {url.rsplit('/', 1)[-1]} ({status})")
            continue
        for line in text.splitlines():
            d = line.strip().lower().removeprefix("*.")
            if not d or d.startswith("#") or "." not in d:
                continue
            brand = impersonates(d)
            if brand:
                found.setdefault(brand, set()).add(d)
    return {b: sorted(v) for b, v in found.items()}


def pick_examples(domains: list[str], n: int) -> list[str]:
    """Clear, readable examples: short names with a scam word ("login", "gift", ...) first."""
    def score(d):
        words = re.split(r"[.-]", d)
        return (not any(w in SCAM_WORDS for w in words), d.count(".") > 2, any(c.isdigit() for c in d), len(d), d)
    return sorted(domains, key=score)[:n]


def defang(domain: str) -> str:
    return domain.replace(".", "[.]")


# ---------------------------------------------------------------- state
def load_state() -> dict:
    try:
        return json.loads(STATE_FILE.read_text())
    except (OSError, ValueError):
        return {}


def save_state(state: dict):
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(json.dumps(state))


# ---------------------------------------------------------------- what to say
TIPS = [
    "Real Discord Nitro gifts show up inside Discord as a gift card with an Accept button. A link that asks you to log in is a fake.",
    "Browsers update themselves. A web page saying \"your browser needs an update\" is trying to install something else.",
    "Microsoft will never pop up a phone number or call you about a virus. Close the page; don't call.",
    "Before you click, read the address right before the first single slash. That's the site you're really on.",
    "Free Robux, V-Bucks and skin generators don't exist. They collect logins or install password stealers.",
    "A friend asking you to \"test my game\" with a download? Check with them another way first. Their account may be stolen.",
    "Never scan a Discord QR code someone sends you to \"verify\". It logs them in as you.",
    "Never paste code someone gives you into your browser's developer console. That's how accounts get stolen.",
    "The top search results for a download are often ads. Scroll past the \"Sponsored\" ones to the real site.",
    "Turn on two-factor login for your email first. Whoever controls your email can reset every other password.",
    "Keep Microsoft Defender on. A second layer is fine, but don't run two real-time antiviruses at once.",
    "\"I accidentally reported you\" messages on Discord are a scam. Real staff don't DM you to fix it.",
    "Cracked games and \"free\" paid software are the most common way password stealers get onto gaming PCs.",
    "Scam sites copy real logos perfectly. The address bar is the one thing they can't fake.",
    "If a site makes you hurry (\"offer ends in 2:00\", \"your account will be closed\"), slow down. Pressure is the trick.",
    "Got a file you're not sure about? Don't open it to see what it does. Delete it, or check it first.",
    "A .scr, .bat or .exe sent as a \"photo\" or \"document\" is a program, not a picture.",
    "Change one password? Use a password manager so every site gets a different one.",
    "Steam will never ask you to log in through a link someone sends you in chat. Open Steam yourself instead.",
    "Gift card payments for \"tech support\", taxes or fines are always a scam. Real companies don't take them.",
    "If your account starts sending scam links, change the password right away. That signs out the scammer too.",
    "Download apps from the developer's own site or the Microsoft Store, not from \"free download\" mirror sites.",
]
PRODUCT = [
    "Highkeep blocks known scam, phishing and fake download sites before they load. Free for Windows 10 and 11.",
    "Highkeep's browser extension marks links safe or dangerous before you click, right in search results and chats.",
    "Highkeep hides sponsored search results, where most fake download sites hide. Free for Windows 10 and 11.",
    "Highkeep's antivirus stops programs by what they do, so brand-new password stealers get caught too. Free for Windows.",
    "Highkeep works alongside Microsoft Defender instead of replacing it: an extra layer for scam sites and fake downloads.",
]
BRAND_TIPS = {
    "Discord": "Real Nitro gifts appear inside Discord with an Accept button and never ask you to log in.",
    "Steam": "Steam never asks you to log in through a link in chat. Open the Steam app yourself.",
    "Roblox": "Free Robux sites don't exist; Robux only come from Roblox itself.",
    "PayPal": "Open PayPal by typing paypal.com yourself instead of tapping a link in an email or text.",
    "Microsoft": "Microsoft login pages are on microsoft.com, live.com or microsoftonline.com, nothing else.",
    "Epic Games": "Free V-Bucks sites don't exist; V-Bucks only come from Epic.",
    "Apple": "Apple ID pages live on apple.com or icloud.com. Anything else asking for your Apple ID is fake.",
    "Instagram": "\"Copyright violation, verify your account\" messages are fake. Instagram warns you inside the app.",
    "Netflix": "Netflix payment problems show up in your account at netflix.com, not in a text with a link.",
    "Amazon": "Check orders and refunds in the Amazon app or by typing amazon.com, not through links in messages.",
    "MetaMask": "MetaMask will never ask for your secret recovery phrase. Anyone who does is stealing your wallet.",
    "Coinbase": "Coinbase support never asks for your password or 2FA codes.",
    "Binance": "Binance support never asks for your password or 2FA codes.",
    "Twitch": "Twitch account messages come inside Twitch; links promising free subs or bits are bait.",
    "Minecraft": "Download Minecraft only from minecraft.net or the Microsoft Store.",
    "Facebook": "Facebook \"your page will be deleted\" messages with a login link are scams.",
}


def site_pages(prefix: str) -> list[tuple[str, str]]:
    """(url path, title) of pages on the site, read from the repo itself."""
    out = []
    for page in sorted((ROOT / prefix).glob("*/index.html")):
        m = re.search(r"<title>([^<]+)</title>", page.read_text(encoding="utf-8", errors="ignore"))
        if m:
            out.append((f"/{prefix}/{page.parent.name}/", html.unescape(m.group(1)).split(" | ")[0].strip()))
    return out


def installs() -> int | None:
    token = os.environ.get("GH_TOKEN", "")
    repo = os.environ.get("GITHUB_REPOSITORY", "Wubbu/highkeep")
    status, body = http(f"https://api.github.com/repos/{repo}/releases/tags/usage",
                        headers={"Authorization": f"Bearer {token}"} if token else {})
    if status != 200:
        return None
    for a in json.loads(body).get("assets", []):
        if a.get("name") == "installs.txt":
            return int(a.get("download_count", 0))
    return None


MILESTONES = [25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000]


def choose_post(state: dict, data: dict, new: dict, blog_url: str | None) -> dict:
    """{"text", "link"} for today. Facts come from code; nothing here is invented."""
    rnd = random.Random(TODAY.toordinal())
    count = installs()
    reached = [m for m in MILESTONES if count and count >= m and m not in state.get("milestones", [])]
    if reached and state.get("milestones") is not None:
        m = max(reached)
        state.setdefault("milestones", []).extend(reached)
        return {"text": f"Highkeep has now been installed on more than {m:,} PCs. Thank you to everyone who gave it a try.",
                "link": SITE + "/"}
    if count and "milestones" not in state:              # first run: remember what's already been passed
        state["milestones"] = [m for m in MILESTONES if count >= m]
    day = TODAY.weekday()                                # 0 = Monday
    total_new = sum(len(v) for v in new.values())
    if blog_url:
        top = max(new.items(), key=lambda kv: len(kv[1]))[0] if total_new else max(data.items(), key=lambda kv: len(kv[1]))[0]
        n = len(new.get(top, [])) or len(data.get(top, []))
        what = "new" if new.get(top) else "known"
        when = "showed up on public threat lists this week" if what == "new" else "are on public threat lists right now"
        return {"text": f"Scam Watch: {n:,} sites pretending to be {top} {when}. What they look like and how to spot them:",
                "link": blog_url}
    if day == 4 and total_new:
        brand, sites = max(new.items(), key=lambda kv: len(kv[1]))
        example = defang(sites[0])
        return {"text": f"{len(sites):,} new sites pretending to be {brand} showed up on public threat lists since yesterday, like {example}. "
                        f"{BRAND_TIPS.get(brand, '')}".strip(), "link": SITE + "/guides/is-this-link-safe/"}
    if day == 2:
        guides = site_pages("guides")
        if guides:
            path, title = guides[(TODAY.toordinal() // 7) % len(guides)]
            return {"text": title if title[-1] in ".?!" else title + ".", "link": SITE + path}
    if day == 5:
        apps = site_pages("safe-download")
        if apps:
            path, title = apps[rnd.randrange(len(apps))]
            name = re.sub(r"^(How to )?(Safely )?Download\s+", "", title, flags=re.I).split(" Safely")[0].split(":")[0].strip()
            return {"text": f"Downloading {name}? Fake copies are everywhere in search results. Here's the real download link:",
                    "link": SITE + path}
    if day == 6:
        return {"text": PRODUCT[(TODAY.toordinal() // 7) % len(PRODUCT)], "link": SITE + "/"}
    tip = TIPS[state.get("tip", 0) % len(TIPS)]
    state["tip"] = state.get("tip", 0) + 1
    return {"text": tip, "link": None}


def numbers(text: str) -> set[str]:
    return set(re.findall(r"\d[\d,.]*", text))


def polish(post: dict) -> dict:
    """Optional AI rewording. Kept only if every number survives and it stays short."""
    key = os.environ.get("GROQ_API_KEY", "").strip()
    if not key:
        return post
    prompt = ("Rewrite this social media post for a free Windows security app's own account so it reads naturally, "
              "like a person wrote it. Keep every number and fact exactly. No hashtags, no emojis, no hype, no questions "
              "to the reader, at most 220 characters. Return only the post.\n\n" + post["text"])
    status, body = http("https://api.groq.com/openai/v1/chat/completions", headers={"Authorization": f"Bearer {key}"},
                        data={"model": os.environ.get("AI_MODEL", "openai/gpt-oss-120b"), "temperature": 0.6, "max_tokens": 300,
                              "messages": [{"role": "user", "content": prompt}]})
    try:
        text = json.loads(body)["choices"][0]["message"]["content"].strip().strip('"')
    except (ValueError, KeyError, IndexError):
        return post
    if status == 200 and 20 <= len(text) <= 230 and numbers(text) >= numbers(post["text"]) and "http" not in text \
            and "#" not in text and ("highkeep" in text.lower()) == ("highkeep" in post["text"].lower()):
        return {**post, "text": text}
    return post


# ---------------------------------------------------------------- publishing to Highkeep's own accounts
def full_text(post: dict) -> str:
    return post["text"] + (f" {post['link']}" if post.get("link") else "")


def post_bluesky(post: dict) -> str:
    handle, pw = os.environ.get("BLUESKY_HANDLE", "").strip(), os.environ.get("BLUESKY_APP_PASSWORD", "").strip()
    if not (handle and pw):
        return "skipped (no secret)"
    status, body = http("https://bsky.social/xrpc/com.atproto.server.createSession", data={"identifier": handle, "password": pw})
    if status != 200:
        return f"login failed ({status})"
    session = json.loads(body)
    text = full_text(post)
    record = {"$type": "app.bsky.feed.post", "text": text, "createdAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"), "langs": ["en"]}
    if post.get("link"):
        start = len(text.encode()) - len(post["link"].encode())
        record["facets"] = [{"index": {"byteStart": start, "byteEnd": len(text.encode())},
                             "features": [{"$type": "app.bsky.richtext.facet#link", "uri": post["link"]}]}]
    status, body = http("https://bsky.social/xrpc/com.atproto.repo.createRecord",
                        headers={"Authorization": f"Bearer {session['accessJwt']}"},
                        data={"repo": session["did"], "collection": "app.bsky.feed.post", "record": record})
    return "posted" if status == 200 else f"failed ({status}: {body[:120]})"


def post_mastodon(post: dict) -> str:
    base, token = os.environ.get("MASTODON_URL", "").strip().rstrip("/"), os.environ.get("MASTODON_TOKEN", "").strip()
    if not (base and token):
        return "skipped (no secret)"
    status, body = http(f"{base}/api/v1/statuses", headers={"Authorization": f"Bearer {token}",
                                                             "Idempotency-Key": hashlib.sha1(full_text(post).encode()).hexdigest()},
                        data={"status": full_text(post), "visibility": "public", "language": "en"})
    return "posted" if status == 200 else f"failed ({status})"


def post_discord(post: dict) -> str:
    hook = os.environ.get("DISCORD_WEBHOOK_URL", "").strip()
    if not hook:
        return "skipped (no secret)"
    status, _ = http(hook + ("&" if "?" in hook else "?") + "wait=true",
                     data={"content": full_text(post), "username": "Highkeep", "allowed_mentions": {"parse": []}})
    return "posted" if status in (200, 204) else f"failed ({status})"


def post_telegram(post: dict) -> str:
    token, chat = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip(), os.environ.get("TELEGRAM_CHANNEL", "").strip()
    if not (token and chat):
        return "skipped (no secret)"
    status, _ = http(f"https://api.telegram.org/bot{token}/sendMessage", data={"chat_id": chat, "text": full_text(post)})
    return "posted" if status == 200 else f"failed ({status})"


CHANNELS = {"Bluesky": post_bluesky, "Mastodon": post_mastodon, "Discord": post_discord, "Telegram": post_telegram}


# ---------------------------------------------------------------- weekly Scam Watch article
def page_shell() -> tuple[str, str, str]:
    """Head-to-<main> and </main>-to-end of an existing guide page, so the article matches the site exactly."""
    src = (ROOT / "guides" / "discord-scams" / "index.html").read_text(encoding="utf-8")
    body_start = src.index("<body>")
    return src[:body_start], src[body_start:src.index("<main>")], src[src.index("</main>"):]


def write_article(data: dict, new: dict, week_new_known: bool) -> tuple[str, str]:
    head, top, bottom = page_shell()
    slug = f"scam-watch-{TODAY.isoformat()}"
    url = f"{SITE}/blog/{slug}/"
    nice_date = f"{TODAY:%B} {TODAY.day}, {TODAY.year}"
    rows = sorted(data.items(), key=lambda kv: (-len(new.get(kv[0], [])), -len(kv[1])))
    total = sum(len(v) for v in data.values())
    total_new = sum(len(v) for v in new.values())
    lead_brand = rows[0][0]
    title = f"Scam Watch, {nice_date}: Fake {lead_brand} Sites and More"
    desc = (f"{total_new:,} new look-alike sites impersonating {lead_brand} and other brands were added to public blocklists this week. "
            f"What they look like and how to spot them." if week_new_known and total_new else
            f"{total:,} sites impersonating {lead_brand} and other brands are on public blocklists right now. What they look like and how to spot them.")
    e = html.escape
    parts = [f'<p class="crumbs"><a href="/">Home</a> / <a href="/blog/">Scam Watch</a> / <span>{e(nice_date)}</span></p>',
             "<article>", f"<h1>{e(title)}</h1>", f'<p class="updated">Published {e(nice_date)}</p>']
    if week_new_known and total_new:
        parts.append(f"<p>This week {total_new:,} new sites pretending to be well-known brands were added to the public HaGeZi "
                     f"threat lists. Most target <b>{e(lead_brand)}</b> accounts. In total, {total:,} look-alike sites are on "
                     f"those lists right now.</p>")
    else:
        parts.append(f"<p>Right now {total:,} sites pretending to be well-known brands are on the public HaGeZi threat lists. "
                     f"The most copied brand is <b>{e(lead_brand)}</b>.</p>")
    parts.append("<h2>Brands being copied</h2><ul>")
    for brand, sites in rows[:10]:
        extra = f" ({len(new[brand]):,} new this week)" if week_new_known and new.get(brand) else ""
        page = ROOT / "fake-sites" / fakesites.slug(brand) / "index.html"
        name = f'<a href="/fake-sites/{fakesites.slug(brand)}/"><b>{e(brand)}</b></a>' if page.exists() else f"<b>{e(brand)}</b>"
        parts.append(f"<li>{name}: {len(sites):,} look-alike sites{e(extra)}</li>")
    parts.append("</ul>")
    examples = [d for b, _ in rows[:4] for d in pick_examples(new.get(b) or data[b], 3)][:9]
    if examples:
        parts.append("<h2>What the addresses look like</h2><p>A few real examples, written so they can't be clicked. "
                     "Don't visit them.</p><ul>" + "".join(f"<li><code>{e(defang(d))}</code></li>" for d in examples) + "</ul>")
    parts.append("<h2>How to spot them</h2><ul>")
    for brand, _ in rows[:4]:
        if brand in BRAND_TIPS:
            parts.append(f"<li><b>{e(brand)}:</b> {e(BRAND_TIPS[brand])}</li>")
    parts.append("<li>Read the address right before the first single slash. That's the site you're really on, "
                 "and it's the one thing a copy can't fake.</li></ul>")
    parts.append('<aside class="cta-box"><h2>Let your PC catch the fakes for you</h2><p>Highkeep blocks scam and fake '
                 'download sites, hides sponsored search results, and shows which links are safe before you click. '
                 'Free for Windows 10 and 11.</p>'
                 f'<a class="btn btn-main only-pc" href="{DOWNLOAD}">Download Highkeep free</a>'
                 f'<a class="btn btn-main only-phone" href="{SEND}">Send it to my PC</a></aside>')
    parts.append('<p class="fine">Numbers come from the public <a href="https://github.com/hagezi/dns-blocklists">HaGeZi '
                 'DNS blocklists</a>, checked with the same look-alike rules the Highkeep extension uses. A site is counted when its address uses a brand\'s name or a near copy of it and it isn\'t one of that brand\'s real domains. "New" means added to '
                 'the lists since last week, not necessarily created this week.</p>')
    parts.append('<h2>More</h2><ul class="rel"><li><a href="/guides/is-this-link-safe/">Is This Link Safe? How to Check '
                 'Before You Click</a></li><li><a href="/blog/">All Scam Watch reports</a></li></ul></article>')
    new_head = re.sub(r"<title>[^<]*</title>", f"<title>{e(title)} | Highkeep</title>", head)
    new_head = re.sub(r'(<meta name="description" content=")[^"]*', lambda m: m.group(1) + e(desc), new_head)
    new_head = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m.group(1) + e(desc), new_head)
    new_head = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + e(title), new_head)
    new_head = re.sub(r'(<link rel="canonical" href=")[^"]*', lambda m: m.group(1) + url, new_head)
    new_head = re.sub(r'(<meta property="og:url" content=")[^"]*', lambda m: m.group(1) + url, new_head)
    new_head = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', "", new_head, flags=re.S)
    ld = {"@context": "https://schema.org", "@type": "Article", "headline": title, "description": desc,
          "datePublished": TODAY.isoformat(), "dateModified": TODAY.isoformat(), "mainEntityOfPage": url,
          "image": f"{SITE}/assets/og.png",
          "author": {"@type": "Organization", "name": "Highkeep Labs", "url": SITE + "/"},
          "publisher": {"@type": "Organization", "name": "Highkeep Labs", "url": SITE + "/",
                        "logo": {"@type": "ImageObject", "url": f"{SITE}/assets/icon-512.png"}}}
    new_head = new_head.replace("</head>", f'<script type="application/ld+json">{json.dumps(ld)}</script>\n</head>')
    page = new_head + top + "<main>\n" + "\n".join(parts) + "\n" + bottom
    out = ROOT / "blog" / slug / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page, encoding="utf-8")
    return url, title


def rebuild_blog_index():
    head, top, bottom = page_shell()
    posts = []
    for page in sorted((ROOT / "blog").glob("scam-watch-*/index.html"), reverse=True):
        text = page.read_text(encoding="utf-8")
        title = html.unescape(re.search(r"<h1>([^<]+)</h1>", text).group(1))
        desc = html.unescape(re.search(r'<meta name="description" content="([^"]*)', text).group(1))
        posts.append((page.parent.name, title, desc))
    e = html.escape
    url = f"{SITE}/blog/"
    title = "Scam Watch: Weekly Reports on Fake Sites"
    desc = "Every week: which brands scammers are copying, what the fake addresses look like, and how to spot them."
    items = "".join(f'<li><a href="/blog/{s}/"><b>{e(t)}</b><span>{e(d)}</span></a></li>' for s, t, d in posts)
    body = (f'<p class="crumbs"><a href="/">Home</a> / <span>Scam Watch</span></p><article><h1>{e(title)}</h1>'
            f'<p>{e(desc)}</p><ul class="topics">{items}</ul><p><a href="/blog/feed.xml">RSS feed</a></p></article>')
    h = re.sub(r"<title>[^<]*</title>", f"<title>{e(title)} | Highkeep</title>", head)
    for pat, val in ((r'(<meta name="description" content=")[^"]*', desc), (r'(<meta property="og:description" content=")[^"]*', desc),
                     (r'(<meta property="og:title" content=")[^"]*', title), (r'(<link rel="canonical" href=")[^"]*', url),
                     (r'(<meta property="og:url" content=")[^"]*', url)):
        h = re.sub(pat, lambda m, v=val: m.group(1) + e(v) if not v.startswith("http") else m.group(1) + v, h)
    h = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', "", h, flags=re.S)
    h = h.replace("</head>", f'<link rel="alternate" type="application/rss+xml" title="Highkeep Scam Watch" href="{SITE}/blog/feed.xml">\n</head>')
    (ROOT / "blog" / "index.html").write_text(h + top + "<main>\n" + body + "\n" + bottom, encoding="utf-8")
    rss_items = "".join(
        f"<item><title>{e(t)}</title><link>{SITE}/blog/{s}/</link><guid>{SITE}/blog/{s}/</guid>"
        f"<pubDate>{dt.date.fromisoformat(s[-10:]):%a, %d %b %Y} 15:00:00 +0000</pubDate><description>{e(d)}</description></item>"
        for s, t, d in posts[:30])
    (ROOT / "blog" / "feed.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Highkeep Scam Watch</title>'
        f"<link>{SITE}/blog/</link><description>{e(desc)}</description><language>en</language>{rss_items}</channel></rss>\n",
        encoding="utf-8")
    return [f"{SITE}/blog/"] + [f"{SITE}/blog/{s}/" for s, _, _ in posts]


def ensure_sitemap(urls: list[str]):
    """Site releases rewrite sitemap.xml, so the blog pages are added back every run."""
    path = ROOT / "sitemap.xml"
    text = path.read_text(encoding="utf-8")
    missing = [u for u in dict.fromkeys(urls) if f"<loc>{u}</loc>" not in text]
    if missing:
        add = "".join(f"  <url><loc>{u}</loc><lastmod>{TODAY.isoformat()}</lastmod></url>\n" for u in missing)
        path.write_text(text.replace("</urlset>", add + "</urlset>"), encoding="utf-8")


def ensure_guides_link():
    """A link to Scam Watch on the guides page (also re-added after site releases)."""
    path = ROOT / "guides" / "index.html"
    text = path.read_text(encoding="utf-8")
    if 'href="/blog/"' not in text and "<h1>Safety guides</h1>" in text:
        text = text.replace("<h1>Safety guides</h1>", '<h1>Safety guides</h1>\n<p><a href="/blog/"><b>Scam Watch</b></a>: '
                            "a new report every week on which brands scammers are copying.</p>", 1)
        path.write_text(text, encoding="utf-8")


def indexnow(urls: list[str]):
    keys = [p.stem for p in ROOT.glob("*.txt") if re.fullmatch(r"[0-9a-f]{32}", p.stem)]
    if not keys or not urls:
        return
    status, _ = http("https://api.indexnow.org/indexnow", data={"host": "highkeeplabs.com", "key": keys[0],
                                                                  "keyLocation": f"{SITE}/{keys[0]}.txt", "urlList": urls})
    log(f"IndexNow: {status} for {len(urls)} page(s)")


# ---------------------------------------------------------------- main
def main():
    if len(sys.argv) > 2 and sys.argv[1] == "--indexnow":
        indexnow([u for u in Path(sys.argv[2]).read_text().split() if u.startswith("http")])
        return
    state = load_state()
    if state.get("last_run") == TODAY.isoformat() and not os.environ.get("AUTOPILOT_FORCE"):
        log(f"Already ran today ({TODAY}). Nothing to do.")
        return
    data = scan_lists()
    if not data:
        log("No list data today; skipping (nothing is posted without real numbers).")
        return
    prev_day = {b: set(v) for b, v in state.get("day", {}).items()}
    prev_week = {b: set(v) for b, v in state.get("week", {}).items()}
    new_today = {b: [d for d in v if d not in prev_day.get(b, set())] for b, v in data.items()} if prev_day else {}
    new_today = {b: v for b, v in new_today.items() if v}
    week_known = bool(prev_week)
    new_week = {b: [d for d in v if d not in prev_week.get(b, set())] for b, v in data.items()} if week_known else {}
    new_week = {b: v for b, v in new_week.items() if v}
    log(f"Look-alike sites on the lists: {sum(len(v) for v in data.values()):,} "
        f"({', '.join(f'{b} {len(v)}' for b, v in sorted(data.items(), key=lambda kv: -len(kv[1]))[:5])})")
    log(f"New since last run: {sum(len(v) for v in new_today.values()):,}; new this week: "
        f"{sum(len(v) for v in new_week.values()):,}" if week_known else "First week: no weekly comparison yet.")

    changed_urls: list[str] = []
    blog_url = None
    first_report = not list((ROOT / "blog").glob("scam-watch-*/index.html"))
    enough_news = not week_known or sum(len(v) for v in new_week.values()) >= 10
    is_blog_day = first_report or (TODAY.weekday() == 0 and enough_news)
    if TODAY.weekday() == 0 and not is_blog_day:
        log("Lists barely changed this week; no report (no near-duplicate pages).")
    if is_blog_day:
        blog_url, title = write_article(data, new_week, week_known)
        log(f"Article: {title} -> {blog_url}")
        changed_urls.append(blog_url)
        state["week"] = data
    try:
        fresh_pages = fakesites.build(ROOT, data, BRANDS, _near, page_shell, TODAY, SITE, DOWNLOAD)
        ensure_sitemap(fakesites.urls(ROOT, SITE))
        changed_urls += fresh_pages
        log(f"Fake site lists: {len(fresh_pages)} page(s) changed")
    except Exception as exc:                             # the rest of the day's work goes on without them
        log(f"Fake site lists: error {type(exc).__name__}: {exc}")
    try:
        log("Scamdle: " + ("new puzzles added" if scamdle.refill(ROOT, TODAY) else "nothing to do"))
    except Exception as exc:                             # the game has puzzles for weeks, so a bad day doesn't matter
        log(f"Scamdle: error {type(exc).__name__}: {exc}")
    if (ROOT / "blog").is_dir():
        changed_urls += rebuild_blog_index()
        ensure_sitemap(changed_urls)
        ensure_guides_link()

    post = polish(choose_post(state, data, new_today, blog_url))
    log(f"Post: {full_text(post)}")
    if DRY:
        log("Dry run: nothing posted.")
    else:
        for name, fn in CHANNELS.items():
            try:
                log(f"{name}: {fn(post)}")
            except Exception as exc:                     # one channel failing never stops the others
                log(f"{name}: error {type(exc).__name__}")
    state["day"] = data
    state["last_run"] = TODAY.isoformat()
    if not DRY:
        save_state(state)
    (ROOT / ".autopilot-urls.txt").write_text("\n".join(dict.fromkeys(changed_urls)))
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write("## Highkeep Autopilot\n\n" + "\n".join(f"- {html.escape(line)}" for line in summary_lines) + "\n")


if __name__ == "__main__":
    main()

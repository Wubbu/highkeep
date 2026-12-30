"""highkeeplabs.com/fake-sites/: known fake Discord, Steam, PayPal... addresses, refreshed every day by the Autopilot.

Only clear cases are named: the address is on HaGeZi's public threat lists AND it either copies the brand's spelling
(dlscord.net, stearncommunity.com) or puts the brand next to a scam word (discord-gift.com). Everything that might be a
fan page, a shop or the brand's own address in another country stays off the page.
"""
from __future__ import annotations

import datetime as dt
import html
import json
import re
from pathlib import Path

BAIT = set("""login signin logins verify verified verification verif secure secured security support account wallet refund billing
update updates unlock recover recovery restore reset password claim claims bonus promo giveaway giveaways gift gifts gifting giftcard
prize prizes reward rewards nitro help helpdesk helpcenter auth authentication authenticate confirm confirmation suspended locked legal
airdrop airdrops redeem ticket case alert alerts appeal copyright violation tradeoffer validate""".split())
NOT = re.compile(r"clone|download|follower|casino|seo|blog|buy|seller|review|tutorial|theme|plugin|analytic|tracker|market|kyc|marketing|rohingya|macrosoft|inkstagram")
TWO_PART = {"com", "co", "net", "org", "ru", "eu", "my", "in", "us", "uk", "de"}         # com.co, co.uk, ru.com, eu.org
MIN_SITES = 15
PAGES = {   # brand: (what it's for, how the real thing behaves)
    "Discord": "Real Nitro gifts open inside Discord with an Accept button. They never send you to a login page.",
    "Steam": "Steam never asks you to log in through a link in a chat. Open the Steam app yourself.",
    "Roblox": "Robux only come from Roblox itself. A site that gives them away wants your login.",
    "PayPal": "Got a message about a payment? Type paypal.com yourself. If it's real, you'll see it in your account.",
    "Microsoft": "Microsoft login pages are on microsoft.com, live.com or microsoftonline.com. Microsoft never calls you about a virus.",
    "Facebook": "Messages saying your page will be deleted are fake. Facebook shows real warnings inside your account.",
    "Instagram": "Real copyright warnings show up in the Instagram app, not in a message with a login link.",
    "Apple": "Apple ID pages are on apple.com or icloud.com. A text about a \"found iPhone\" with another address is a trap.",
    "Netflix": "Payment problems show up in your account on netflix.com, not in a text with a link.",
    "Coinbase": "Coinbase never asks for your password, codes or recovery phrase, and never tells you to move money to a \"safe wallet\".",
    "Binance": "Binance never asks for your password or codes in a chat or a call.",
    "Twitch": "Twitch doesn't send copyright or legal notices through links in chat or Discord. Check your account on twitch.tv.",
    "Amazon": "Check orders and refunds in the Amazon app or on amazon.com, never through a link in a message.",
    "MetaMask": "Nobody from MetaMask ever needs your secret recovery phrase. Whoever asks for it is stealing your wallet.",
}


def look(s: str) -> str:
    """The same letters to the eye: l, i and 1 / rn and m / vv and w / 0 and o."""
    s = s.lower()
    for a, b in (("rn", "m"), ("vv", "w"), ("0", "o"), ("1", "l"), ("3", "e"), ("4", "a"), ("5", "s"), ("7", "t"), ("i", "l")):
        s = s.replace(a, b)
    return s


BAIT_LOOK = {look(w) for w in BAIT}


def clear_fake(domain: str, tokens: list[str], near) -> str | None:
    """The part of the address to show (without subdomains), or None if it isn't a clear fake."""
    labels = domain.split(".")
    if len(domain) > 60 or domain.endswith(".ph") or "xn--" in domain or NOT.search(domain):
        return None
    for i, label in enumerate(labels[:-1]):
        rest = labels[i + 1:]
        if len(rest) > 2 or (len(rest) == 2 and rest[0] not in TWO_PART):
            continue                                        # the name sits on someone else's site: not listed
        words = [w for w in label.split("-") if w]
        bait = any(w in BAIT for w in words)
        for t in tokens:
            for w in words:
                left = [r for r in w.split(t) if r]
                hit = (w == t and bait) or (t in w and w != t and any(r in BAIT for r in left))
                if not hit and t not in w and len(t) >= 6:
                    lw, lt = look(w), look(t)
                    hit = (lw == lt or (lt in lw and (bait or any(r in BAIT_LOOK for r in lw.split(lt) if r)))
                           or (near(w, t) and (bait or len(t) >= 9)))
                if hit:
                    return ".".join(labels[i:])
    return None


def slug(brand: str) -> str:
    return brand.lower().replace(" ", "-")


def build(root: Path, data: dict[str, list[str]], brands: dict, near, shell, today: dt.date, site: str, download: str) -> list[str]:
    """Writes the pages, returns the addresses that changed. data = everything on the lists that looks like a brand."""
    folder = root / "fake-sites"
    folder.mkdir(exist_ok=True)
    memory = folder / "seen.json"                           # {brand: {address: first day we saw it}}
    try:
        seen = json.loads(memory.read_text(encoding="utf-8"))
        first = False
    except (OSError, ValueError):
        seen, first = {}, True
    now: dict[str, dict[str, str]] = {}
    for brand in PAGES:
        tokens = brands[brand]["tokens"] + brands[brand].get("short", [])
        found = {c for d in data.get(brand, []) if (c := clear_fake(d, tokens, near))}
        old = seen.get(brand, {})
        now[brand] = {d: old.get(d, "" if first else today.isoformat()) for d in sorted(found)}
    memory.write_text(json.dumps(now, indent=0, ensure_ascii=False) + "\n", encoding="utf-8")
    listed = {b: v for b, v in now.items() if len(v) >= MIN_SITES or (folder / slug(b)).is_dir() and len(v) >= 5}

    e = lambda s: html.escape(s, quote=False)
    nice = f"{today:%B} {today.day}, {today.year}"
    week = (today - dt.timedelta(days=7)).isoformat()
    changed = []
    show = lambda ds: '<ul class="fakes">' + "".join(f"<li><code>{e(d.rsplit('.', 1)[0])}[.]{e(d.rsplit('.', 1)[1])}</code></li>" for d in ds) + "</ul>"
    cta = (f'<aside class="cta-box"><h2>Block them all</h2><p>Highkeep stops scam sites before they load, and shows which links are '
           f'fake before you click. Free for Windows 10 and 11.</p><a class="btn btn-main only-pc" href="{download}">Download Highkeep free</a>'
           '<a class="btn btn-main only-phone" href="mailto:?subject=Highkeep&amp;body=https%3A%2F%2Fhighkeeplabs.com">Send it to my PC</a></aside>')

    def write(path: str, title: str, desc: str, body: str):
        head, top, bottom = shell()
        url = f"{site}/{path}/"
        for pat, val in ((r"(<title>)[^<]*", f"{title} | Highkeep"), (r'(<meta name="description" content=")[^"]*', desc),
                         (r'(<meta property="og:title" content=")[^"]*', title), (r'(<meta property="og:description" content=")[^"]*', desc),
                         (r'(<link rel="canonical" href=")[^"]*', url), (r'(<meta property="og:url" content=")[^"]*', url),
                         (r'(<meta property="og:type" content=")[^"]*', "website")):
            head = re.sub(pat, lambda m, v=val: m.group(1) + html.escape(v), head, count=1)
        head = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', "", head, flags=re.S)
        crumbs = [("Home", site + "/"), ("Fake sites", f"{site}/fake-sites/")] + ([(title, url)] if path != "fake-sites" else [])
        ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(crumbs)]}
        head = head.replace("</head>", '<link rel="stylesheet" href="/assets/fake-sites.css">\n'
                            f'<script type="application/ld+json">{json.dumps(ld)}</script>\n</head>')
        page = head + top + "<main>\n" + body + "\n" + bottom
        out = root / path / "index.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        # a new date alone isn't news: leave the file as it is unless an address came or went
        plain = lambda s: re.sub(r'<p class="updated">.*?</p>', "", s)
        if out.exists() and plain(out.read_text(encoding="utf-8")) == plain(page):
            return
        out.write_text(page, encoding="utf-8")
        changed.append(url)

    for brand, sites in listed.items():
        real = brands[brand]["real"][0]
        fresh = sorted(d for d, day in sites.items() if day > week)
        rest = [d for d in sites if d not in fresh]
        parts = [f'<p class="crumbs"><a href="/">Home</a> / <a href="/fake-sites/">Fake sites</a> / <span>{e(brand)}</span></p>', "<article>",
                 f"<h1>Fake {e(brand)} sites</h1>", f'<p class="updated">Updated {nice}</p>',
                 f"<p>These {len(sites)} addresses copy {e(brand)}'s name, and public threat lists report them as dangerous. "
                 f"Don't open them. The real one is <b>{e(real)}</b>.</p>",
                 f'<p>Got a link that isn\'t here? <a href="/link-check/">Check it for free</a>.</p>']
        if fresh:
            parts.append(f"<h2>New this week</h2>{show(fresh)}")
        parts.append(f"<h2>{'All others' if fresh else 'The list'}</h2>{show(rest)}")
        parts.append(f"<h2>How to tell a fake</h2><p>{e(PAGES[brand])}</p><p>Read the address right before the first single slash, "
                     "letter by letter. Swapped letters (<code>rn</code> for <code>m</code>, <code>l</code> for <code>i</code>) and extra words "
                     "like \"login\" or \"gift\" give most fakes away.</p>")
        parts.append("<h2>Typed your password there?</h2><p>Change it now on the real site, and everywhere else you use it. "
                     "Turn on two-factor login. If you downloaded something, scan your PC.</p>")
        parts.append(cta)
        others = "".join(f'<li><a href="/fake-sites/{slug(b)}/">Fake {e(b)} sites</a></li>' for b in listed if b != brand)
        parts.append(f'<h2>More</h2><ul class="rel">{others}<li><a href="/guides/is-this-link-safe/">How to check a link before you click</a></li></ul>')
        parts.append('<p class="fine">Source: the public <a href="https://github.com/hagezi/dns-blocklists">HaGeZi blocklists</a>, sorted with '
                     'Highkeep\'s look-alike rules. The addresses are written with [.] so they can\'t be clicked by accident. '
                     'Is one here by mistake? <a href="/report/">Tell us</a> and we\'ll fix it.</p></article>')
        write(f"fake-sites/{slug(brand)}", f"Fake {brand} Sites: Full List of Scam Addresses",
              f"Known fake {brand} websites, updated daily. Look up an address before you log in, and see how to tell a fake {brand} site from the real one.",
              "\n".join(parts))
    for old in folder.iterdir():                            # a brand that dropped out keeps no stale page
        if old.is_dir() and old.name not in {slug(b) for b in listed}:
            for f in old.iterdir():
                f.unlink()
            old.rmdir()
    total = sum(len(v) for v in listed.values())
    rows = "".join(f'<li><a href="/fake-sites/{slug(b)}/"><b>Fake {e(b)} sites</b><span>{len(v)} addresses'
                   + (f", {n} new this week" if (n := sum(day > week for day in v.values())) else "") + "</span></a></li>"
                   for b, v in sorted(listed.items(), key=lambda kv: -len(kv[1])))
    write("fake-sites", "Fake Sites List: Scam Copies of Discord, Steam, PayPal and More",
          "Known scam copies of Discord, Steam, Roblox, PayPal, Microsoft and other sites, updated daily. Look up an address before you log in.",
          f'<p class="crumbs"><a href="/">Home</a> / <span>Fake sites</span></p><article><h1>Fake sites</h1><p class="updated">Updated {nice}</p>'
          f"<p>{total} scam copies of well-known sites, from public threat lists. Pick a name to see the addresses.</p>"
          f'<ul class="topics">{rows}</ul><p>Got a link that isn\'t here? <a href="/link-check/">Check it for free</a>.</p>{cta}</article>')
    return changed


def urls(root: Path, site: str) -> list[str]:
    return [f"{site}/fake-sites/"] + [f"{site}/fake-sites/{p.parent.name}/" for p in sorted((root / "fake-sites").glob("*/index.html"))]

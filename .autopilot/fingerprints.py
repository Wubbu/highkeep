"""
Builds Highkeep's malware fingerprint lists. Runs every two hours in GitHub Actions and is published on the "data" branch:
  fingerprints/recent.txt   reported in the last week (fetched every couple of hours by the app)
  fingerprints/full.txt     the last year, plus older well-known ones (fetched once a day)

Sources, both free for any use:
  TweetFeed (CC0), github.com/0xDanielLopez/TweetFeed: files security researchers reported as malware
  signature-base (Detection Rule License 1.1), github.com/Neo23x0/signature-base, by Florian Roth and contributors

Anyone can report a file, so a report isn't proof. Every new fingerprint is looked up at CIRCL's hashlookup (a public
database of files from known, legitimate software) and dropped if it's in there. Highkeep itself also ignores reports about
digitally signed programs and Windows' own files.

  python3 fingerprints.py <folder with the lists published last time> <output folder>
"""
import csv
import io
import json
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

FEED = "https://raw.githubusercontent.com/0xDanielLopez/TweetFeed/master/{}.csv"
BASE = "https://raw.githubusercontent.com/Neo23x0/signature-base/master/iocs/hash-iocs.txt"
LOOKUP = "https://hashlookup.circl.lu/lookup/sha256/"
LOOKUPS_PER_RUN = 1500         # a free service: don't hammer it. What's left waits for the next run, newest first
SHA = re.compile(r"^[0-9a-f]{64}$")
LABEL = "reported malware"
EMPTY = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
HEAD = """# Highkeep malware fingerprints (SHA-256), {kind}, updated {when} UTC. Rebuilt automatically every two hours.
# Sources: TweetFeed (CC0) and signature-base by Florian Roth and contributors (Detection Rule License 1.1,
# https://github.com/Neo23x0/signature-base/blob/master/LICENSE). Known legitimate files removed with CIRCL hashlookup
# (CC-BY, https://www.circl.lu/services/hashlookup/).
"""


def get(url: str, tries: int = 3) -> bytes:
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Highkeep-feed (support@highkeeplabs.com)"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404 or i == tries - 1:
                raise
        except OSError:
            if i == tries - 1:
                raise
        time.sleep(3 * (i + 1))


def tweetfeed(span: str) -> dict:
    out = {}
    for row in csv.reader(io.StringIO(get(FEED.format(span)).decode("utf-8", "replace"))):
        if len(row) >= 4 and row[2] == "sha256" and SHA.match(row[3].strip().lower()):
            out[row[3].strip().lower()] = LABEL
    return out


def signature_base() -> dict:
    out = {}
    for line in get(BASE).decode("utf-8", "replace").splitlines():
        sha, _, what = line.strip().partition(";")
        if SHA.match(sha.lower()):
            what = re.sub(r"[^\w .,()/&+-]", " ", what.split(" http")[0]).strip()
            out[sha.lower()] = f"{LABEL}: {what[:55].strip()}" if what else LABEL
    return out


def read(f: Path) -> dict:
    try:
        rows = (x.split(None, 1) for x in f.read_text(encoding="utf-8").splitlines() if x and x[0] != "#")
        return {r[0]: r[1] if len(r) > 1 else LABEL for r in rows}
    except OSError:
        return {}


def verdict(sha: str) -> str:
    """"legit" = part of known software, "new" = nobody knows it as something good, "?" = no answer."""
    try:
        r = json.loads(get(LOOKUP + sha))
        return "new" if r.get("KnownMalicious") or int(r.get("hashlookup:trust", 50)) < 50 else "legit"
    except urllib.error.HTTPError as e:
        return "new" if e.code == 404 else "?"
    except (OSError, ValueError, TypeError):
        return "?"


def main(old: Path, out: Path):
    published, dropped = read(old / "full.txt"), set(read(old / "dropped.txt"))
    recent = tweetfeed("week")
    full = {**signature_base(), **tweetfeed("year"), **recent}
    if len(full) < 3000:
        sys.exit(f"Only {len(full)} fingerprints: a source looks broken, keeping the old lists.")
    new = [h for h in {**recent, **full} if h not in published and h not in dropped]
    ask, wait = new[:LOOKUPS_PER_RUN], set(new[LOOKUPS_PER_RUN:])
    with ThreadPoolExecutor(6) as pool:
        got = dict(zip(ask, pool.map(verdict, ask)))
    legit = {h for h, v in got.items() if v == "legit"}
    wait |= {h for h, v in got.items() if v == "?"}
    print(f"{len(new)} new: {len(legit)} belong to legitimate software, {len(wait)} wait for the next run")
    dropped |= legit
    recent = {h: v for h, v in recent.items() if h not in wait}
    full = {h: v for h, v in full.items() if h not in wait}
    if not any(h not in dropped for h in full):
        sys.exit("Nothing to publish.")
    dropped |= {EMPTY}
    out.mkdir(parents=True, exist_ok=True)
    when = time.strftime("%Y-%m-%d %H:%M", time.gmtime())
    for name, kind, rows in (("recent", "last 7 days", recent), ("full", "last 12 months and older well-known ones", full)):
        rows = {h: v for h, v in rows.items() if h not in dropped}
        (out / f"{name}.txt").write_text(HEAD.format(kind=kind, when=when) + "".join(f"{h} {rows[h]}\n" for h in sorted(rows)), encoding="utf-8")
        print(name, len(rows))
    (out / "dropped.txt").write_text("# Reported, but these belong to legitimate software\n" + "".join(f"{h}\n" for h in sorted(dropped)), encoding="utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))

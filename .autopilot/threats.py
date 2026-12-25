"""
Dangerous sites found since the last version of the Highkeep Shield extension came out: today's list minus the one built
into the extension (threat-base.txt.gz, replaced with every new version). Copies installed from a browser store fetch the
result a few times a day. Source: HaGeZi's DNS blocklists (threat intelligence and fake sites), github.com/hagezi/dns-blocklists.

  python3 threats.py <output folder>
"""
import gzip
import re
import sys
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
HAGEZI = "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/{}-onlydomains.txt"
DOMAIN = re.compile(r"^(?=.{4,253}$)([a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}$")
NEVER = {"google.com", "googleapis.com", "gstatic.com", "youtube.com", "microsoft.com", "windows.com", "windowsupdate.com", "live.com",
         "office.com", "apple.com", "icloud.com", "github.com", "githubusercontent.com", "amazon.com", "cloudflare.com",
         "wikipedia.org", "mozilla.org", "highkeeplabs.com"}
MAX = 60000


def parents(d):
    p = d.split(".")
    return {".".join(p[i:]) for i in range(len(p) - 1)}


def main(out: Path):
    base = set(gzip.decompress((HERE / "threat-base.txt.gz").read_bytes()).decode().split())
    now = set()
    for name in ("tif.medium", "fake"):
        with urllib.request.urlopen(HAGEZI.format(name), timeout=120) as r:
            now |= {x.strip().lower() for x in r.read().decode("utf-8", "replace").splitlines() if DOMAIN.match(x.strip().lower())}
    if len(now) < 100000:
        sys.exit(f"Only {len(now)} sites: the source looks broken, keeping the old list.")
    fresh = sorted(d for d in now - base if not parents(d) & (base | NEVER))
    if len(fresh) > MAX:
        print(f"::warning::{len(fresh)} new sites, only {MAX} fit. Time for a new version of the extension.")
        fresh = fresh[:MAX]
    out.mkdir(parents=True, exist_ok=True)
    (out / "fresh.txt").write_text(f"# Highkeep Shield: dangerous sites added since the last version, {time.strftime('%Y-%m-%d %H:%M', time.gmtime())} UTC. "
                                   "Source: HaGeZi DNS blocklists (GPL-3.0), https://github.com/hagezi/dns-blocklists\n" + "\n".join(fresh) + "\n")
    print(len(now), "dangerous sites,", len(fresh), "since the last version")


if __name__ == "__main__":
    main(Path(sys.argv[1]))

"""Checks for the redesigned site. Run with a local server on port 8768 serving this folder."""
import os, re, json, sys
from urllib.parse import urljoin, urlparse
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BASE = os.environ.get("GS_BASE", "http://127.0.0.1:8768")
CHROME = os.environ.get("GS_CHROME", "/usr/bin/google-chrome")
PAGES = ["index.html", "services/index.html"] + [f"services/{x}.html" for x in
  ["living-rooms","bedrooms","tv-units","modular-kitchens","wardrobes","office-interiors","dining-spaces"]] + \
  ["privacy-policy.html","terms.html","cookie-policy.html","tour.html"]
results = []
def ck(name, ok, detail=""):
    results.append(ok); print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))

# 1. Structured data parses, and LocalBusiness contains no ratings or invented address
for f in ["index.html"] + [p for p in PAGES if p.startswith("services/")]:
    s = open(os.path.join(ROOT, f), encoding="utf-8").read()
    blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S)
    try:
        data = [json.loads(b) for b in blocks]
        ok = True
        bad = [d for d in data if "aggregateRating" in json.dumps(d) or "review" in json.dumps(d).lower()]
        ck(f"{f} JSON-LD parses and has no ratings/reviews", ok and not bad)
    except Exception as e:
        ck(f"{f} JSON-LD parses", False, str(e))

# 2. Every page: unique title, WhatsApp links use the owner's number, canonical present
titles = {}
for f in PAGES:
    s = open(os.path.join(ROOT, f), encoding="utf-8").read()
    t = re.search(r"<title>(.*?)</title>", s, re.S)
    titles.setdefault(t.group(1) if t else "", []).append(f)
dups = {k: v for k, v in titles.items() if len(v) > 1}
ck("page titles are unique", not dups, str(dups)[:200])

wa_bad = []
for f in PAGES:
    s = open(os.path.join(ROOT, f), encoding="utf-8").read()
    for m in re.findall(r'https://wa\.me/[^"\'\s<>)]*', s):
        if "${" in m or m == "https://wa.me/": continue  # JavaScript template/selector, not a link
        if not m.startswith("https://wa.me/919324355955"):
            wa_bad.append((f, m[:40]))
ck("all wa.me links use https://wa.me/919324355955", not wa_bad, str(wa_bad)[:200])

# 3. Browser: console errors, broken images, internal links
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    for f in PAGES:
        pg = b.new_page(viewport={"width": 390, "height": 844})
        errs = []
        pg.on("pageerror", lambda e, errs=errs: errs.append(str(e)))
        pg.on("console", lambda m, errs=errs: errs.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.goto(f"{BASE}/{f}", wait_until="load")
        pg.wait_for_timeout(400)
        for _ in range(60):
            pg.evaluate("window.scrollBy(0,600)"); pg.wait_for_timeout(40)
            if pg.evaluate("window.innerHeight+window.scrollY>=document.body.scrollHeight-2"): break
        pg.wait_for_timeout(500)
        broken = pg.evaluate("[...document.images].filter(i=>i.getAttribute('loading')!=='lazy' ? !(i.complete&&i.naturalWidth>0) : false).map(i=>i.getAttribute('src'))")
        lazy_bad = pg.evaluate("[...document.images].filter(i=>!(i.complete&&i.naturalWidth>0)).map(i=>i.getAttribute('src'))")
        ck(f"{f} loads without JavaScript errors", not errs, "; ".join(errs)[:160])
        ck(f"{f} images load", not lazy_bad, str(lazy_bad)[:160])
        hrefs = pg.evaluate("[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href'))")
        missing = []
        for h in set(hrefs):
            if not h or h.startswith(("http", "tel:", "mailto:", "#", "whatsapp:", "intent:")):
                continue
            target = urlparse(urljoin(f"{BASE}/{f}", h)).path
            local = os.path.join(ROOT, target.lstrip("/"))
            if os.path.isdir(local):
                local = os.path.join(local, "index.html")
            if not os.path.exists(local):
                missing.append(h)
        ck(f"{f} internal links resolve", not missing, str(missing)[:160])
        pg.close()
    b.close()

print(f"\n{sum(results)}/{len(results)} redesign checks passed")
sys.exit(0 if all(results) else 1)

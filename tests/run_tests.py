import json, os, re, sys
from playwright.sync_api import sync_playwright

SITE = os.environ.get("GS_SITE", os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")))
BASE = os.environ.get("GS_BASE", "http://127.0.0.1:8765")
CHROME = os.environ.get("GS_CHROME", "/usr/bin/google-chrome")  # set GS_CHROME to your Chrome path, or use Playwright's bundled browser by editing launch()
URL = lambda f: f"{BASE}/{f}"
results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    # 1. Load every page and collect console / page errors
    for f in ["index.html", "404.html", "privacy-policy.html", "terms.html", "cookie-policy.html"]:
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        errors, failed = [], []
        page.on("pageerror", lambda e, errors=errors: errors.append(str(e)))
        page.on("console", lambda m, errors=errors: errors.append("console: " + m.text) if m.type == "error" else None)
        page.on("requestfailed", lambda r, failed=failed: failed.append(r.url[:90]))
        page.goto(URL(f), wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(1500)
        title = page.title()
        check(f"{f} loads with title", title.strip() != "", title)
        ext_failed = [u for u in failed if not u.startswith("file://")]
        js_errors = [e for e in errors if "Failed to load resource" not in e]
        check(f"{f} has no JavaScript errors", len(js_errors) == 0, "; ".join(js_errors)[:300])
        if ext_failed:
            print("     note: external requests blocked in sandbox (expected offline):", ext_failed)
        page.close()

    # 2. Index: nav anchors resolve to real sections
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto(URL("index.html"), wait_until="domcontentloaded")
    page.wait_for_timeout(800)
    hrefs = page.eval_on_selector_all("nav ul a", "els => els.map(e => e.getAttribute('href'))")
    anchors = [h for h in hrefs if h.startswith("#")]
    pagelinks = [h for h in hrefs if not h.startswith("#")]
    missing = [h for h in anchors if page.query_selector(h) is None]
    import os as _os
    def _page_exists(h):
        if h.endswith(".html"):
            return _os.path.exists(_os.path.join(SITE, h))
        return _os.path.exists(_os.path.join(SITE, h.rstrip("/") or "index.html", "index.html"))
    badpages = [h for h in pagelinks if not _page_exists(h)]
    check("nav anchors all resolve", not missing and len(anchors) == 7, f"checked {len(anchors)} anchors, missing={missing}")
    check("nav page links resolve", not badpages, f"page links={pagelinks} missing={badpages}")

    # 3. Footer legal links point to files that exist
    flinks = page.eval_on_selector_all("footer a", "els => els.map(e => e.getAttribute('href'))")
    local = [h for h in flinks if h and not h.startswith(("tel:", "http"))]
    bad = [h for h in local if not os.path.exists(os.path.join(SITE, h))]
    check("footer links point to existing files", not bad and len(local) >= 4, f"links={local} missing={bad}")

    # 3b. Graceful 3D fallback when three.js CDN is unavailable (sandbox blocks CDN)
    fallback = page.evaluate("typeof THREE === 'undefined'")
    if fallback:
        check("3D fallback message shown when three.js unavailable", "could not load" in page.inner_text(".pv"))
    else:
        check("three.js loaded from CDN (3D path active)", True)

    # 3c. Every gallery / furniture image loads (files under images/)
    for y in range(0, 14000, 700):
        page.evaluate(f"window.scrollTo(0,{y})"); page.wait_for_timeout(100)
    page.wait_for_timeout(800)
    imgs = page.evaluate("Array.from(document.images).map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0}))")
    broken = [i["src"] for i in imgs if not i["ok"]]
    check("all images load", len(imgs) > 0 and not broken, f"{len(imgs)} images, broken={broken}")

    # 4. WhatsApp links use the owner's number
    w1 = page.get_attribute("#w1", "href")
    check("WhatsApp link uses 919324355955", "wa.me/919324355955" in w1, w1[:80])

    # 5. Contact form validation shows errors and blocks submit
    page.fill("#n", "A")
    page.fill("#p", "12345")
    page.fill("#m", "hi")
    page.click("#cf button[type=submit]")
    err = page.inner_text("#er")
    check("contact form rejects short name", "name" in err.lower(), err)
    page.fill("#n", "Test Person")
    page.click("#cf button[type=submit]")
    check("contact form rejects bad phone", "10-digit" in page.inner_text("#er"), page.inner_text("#er"))
    page.fill("#p", "9324355955")
    page.click("#cf button[type=submit]")
    check("contact form rejects short requirement", "describe" in page.inner_text("#er"), page.inner_text("#er"))

    # 6. Compare limit: the 4th design must trigger the alert
    keys = page.evaluate("DS.map(x => x[0])")
    dialogs = []
    page.on("dialog", lambda d: (dialogs.append(d.message), d.accept()))
    for k in keys[:4]:
        page.evaluate(f"pd('{k}')")
        page.click("#cb")
    check("compare limit shows message on 4th design", any("up to 3" in m for m in dialogs), str(dialogs))
    page.evaluate("ov('')")

    # 7. Mobile menu toggles aria-expanded
    m = browser.new_page(viewport={"width": 390, "height": 844})
    m.goto(URL("index.html"), wait_until="domcontentloaded")
    m.wait_for_timeout(500)
    m.click("#bg")
    expanded = m.get_attribute("#bg", "aria-expanded")
    check("mobile menu sets aria-expanded=true when opened", expanded == "true", str(expanded))
    m.click("#bg")
    check("mobile menu sets aria-expanded=false when closed", m.get_attribute("#bg", "aria-expanded") == "false")
    m.close()

    # 8. Horizontal overflow check on mobile
    m = browser.new_page(viewport={"width": 390, "height": 844})
    m.goto(URL("index.html"), wait_until="domcontentloaded")
    m.wait_for_timeout(500)
    overflow = m.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check("no horizontal overflow at 390px width", overflow <= 1, f"overflow={overflow}px")
    m.close()

    browser.close()

# Static file checks
xml_ok = os.system(f"xmllint --noout {SITE}/sitemap.xml >/dev/null 2>&1") == 0
check("sitemap.xml is well-formed XML", xml_ok)
robots = open(os.path.join(SITE, "robots.txt")).read()
check("robots.txt references sitemap", "Sitemap:" in robots)

failed = [r for r in results if not r[1]]
print(f"\n{len(results)-len(failed)}/{len(results)} checks passed")
json.dump(results, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "results.json"), "w"), indent=1)

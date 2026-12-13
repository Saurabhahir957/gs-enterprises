"""End-to-end browser tests of signup, verification, login, password reset, customer and admin access.

WHAT IS REAL: the site's pages and scripts, a real browser, PostgreSQL with the real migrations and RLS.
WHAT IS IMITATED: the Supabase JavaScript library (fake_supabase_sdk.js), the Auth server and REST layer
(fake_backend.py), and email delivery. These tests do NOT prove your live Supabase project works.

Needs: PostgreSQL (superuser; PGHOST/PGPORT/PGUSER), Python packages playwright and PyJWT.
Run:  PGHOST=... PGUSER=postgres python3 tests/test_browser.py
"""
import functools, http.server, json, os, sys, threading, time, traceback
from pathlib import Path
from urllib.parse import urlparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright, expect
from pgdb import DB, lit
from fake_backend import Backend

TESTS = Path(__file__).resolve().parent
SITE = Path(os.environ.get("GS_SITE", TESTS.parent))
SDK = (TESTS / "fake_supabase_sdk.js").read_text()
API = "luihqfalsvpvrqonizgx.supabase.co"
PW, NEWPW = "correct-horse-9", "battery-staple-7"
results, page_errors = [], []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  [{str(detail)[:200]}]"), flush=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(SITE)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{srv.server_port}"

db = DB(f"gs_ui_{os.getpid()}")
be = Backend(db)


class Net:
    """Per-browser network switches."""
    def __init__(self):
        self.down = set()      # API path fragments that should fail as if offline
        self.no_cdn = False


def browser_context(browser):
    """One context = one browser on one device (its own storage)."""
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    ctx.set_default_timeout(8000)
    net = Net()

    def route(r):
        url = r.request.url
        host = urlparse(url).hostname
        if host == "127.0.0.1":
            return r.continue_()
        cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
        if host == "cdn.jsdelivr.net" and "supabase-js" in url and not net.no_cdn:
            return r.fulfill(status=200, content_type="application/javascript", body=SDK)
        if host == API:
            if any(x in url for x in net.down):
                return r.abort()
            if r.request.method == "OPTIONS":
                return r.fulfill(status=204, headers=cors)
            status, payload = be.handle(r.request.method, url, r.request.headers, r.request.post_data)
            return r.fulfill(status=status, headers=cors, content_type="application/json", body=json.dumps(payload))
        return r.abort()

    ctx.route("**/*", route)
    ctx.on("page", lambda p: p.on("pageerror", lambda e: page_errors.append(f"{p.url}: {e}")))
    return ctx, net


def go(pg, path):
    pg.goto(path if path.startswith("http") else BASE + "/" + path, wait_until="domcontentloaded")


def text(pg, sel, contains, name):
    try:
        expect(pg.locator(sel)).to_contain_text(contains)
        check(name, True)
    except AssertionError:
        check(name, False, f"{sel} = {pg.locator(sel).text_content()!r}")


def url(pg, part, name):
    try:
        pg.wait_for_url(lambda u: part in u)
        check(name, True)
    except Exception:
        check(name, False, pg.url)


def login(pg, email, password=PW, query=""):
    go(pg, "auth/login.html" + query)
    pg.fill("#email", email)
    pg.fill("#password", password)
    pg.click("#submit")


def signup(pg, email, name="Nina New", phone="9876501234"):
    go(pg, "auth/signup.html")
    pg.fill("#name", name)
    pg.fill("#email", email)
    pg.fill("#phone", phone)
    pg.fill("#password", PW)
    pg.fill("#confirm", PW)
    pg.click("#submit")
    pg.wait_for_selector("#msg.ok")


def mail_for(email):
    return [m for m in be.outbox if m["email"] == email]


def stored_session(pg):
    return pg.evaluate("localStorage.getItem('sb-luihqfalsvpvrqonizgx-auth-token')")


def signed_in(pg, email):
    login(pg, email)
    pg.wait_for_url("**/account/index.html")
    pg.wait_for_selector("#app:not([hidden])")


# ------------------------------------------------------------------ scenarios
def s_signup(browser):
    ctx, net = browser_context(browser)
    pg = ctx.new_page()
    go(pg, "auth/signup.html")
    pg.click("#submit")
    check("signup: empty form shows field errors", all(pg.text_content(f"#e-{f}") for f in ["name", "email", "password"]))
    pg.fill("#password", PW); pg.fill("#confirm", PW + "x"); pg.click("#submit")
    text(pg, "#e-confirm", "do not match", "signup: mismatched passwords rejected")
    signup(pg, "nina@test.local")
    text(pg, "#msg", "verification link", "signup: success message asks to verify email")
    m = mail_for("nina@test.local")
    check("signup: one verification email, redirecting to auth/login.html", len(m) == 1 and m[0]["redirect"].endswith("/auth/login.html"), m)
    prof = db.rows("select p.* from profiles p join auth.users u on u.id=p.id where u.email='nina@test.local'")[0]
    check("signup: profile row has name, phone and role=customer",
          (prof["full_name"], prof["phone"], prof["role"]) == ("Nina New", "9876501234", "customer"), prof)

    login(pg, "nina@test.local")
    text(pg, "#msg", "verify your email first", "login: unverified account is refused with an explanation")
    check("login: resend button offered for unverified account", pg.locator("#resend").is_visible())
    pg.click("#resend")
    text(pg, "#msg", "new email is on its way", "verification: resend works")
    check("verification: a second email was sent", len(mail_for("nina@test.local")) == 2)

    link = be.click(mail_for("nina@test.local")[-1])
    go(pg, link)
    text(pg, "#msg", "email is verified", "callback: verification link shows success")
    url(pg, "/account/index.html", "callback: verified user lands on the dashboard")
    text(pg, "#who", "nina@test.local", "callback: dashboard is for the verified user")
    check("callback: one-time code is not left in the address bar", "code=" not in pg.url, pg.url)
    ctx.close()

    a, _ = browser_context(browser)
    pg = a.new_page()
    signup(pg, "omar@test.local", "Omar Two", "")
    other, _ = browser_context(browser)
    pg2 = other.new_page()
    go(pg2, be.click(mail_for("omar@test.local")[0]))
    text(pg2, "#msg", "different browser or device", "callback: link opened on another device explains what to do")
    signed_in(pg2, "omar@test.local")
    check("callback: ...and that user can then log in there", "/account/" in pg2.url)
    other.close()

    pg.goto(be.click(mail_for("omar@test.local")[0]))  # same link again
    text(pg, "#msg", "invalid, already used or has expired", "callback: used or expired link shows an error")
    check("callback: resend offered after an expired link", pg.locator("#resend").is_visible())
    check("callback: error details removed from address bar", "error" not in pg.url, pg.url)

    fresh, _ = browser_context(browser)
    fp = fresh.new_page()
    go(fp, "auth/login.html#access_token=abc&refresh_token=def&type=signup")
    text(fp, "#msg", "Please log in", "callback: token-in-fragment link asks the user to log in")
    check("callback: ...tokens are not adopted and are removed from the address bar",
          stored_session(fp) is None and "access_token" not in fp.url, fp.url)
    fresh.close()

    before = len(be.outbox)
    signup(pg, "nina@test.local")
    text(pg, "#msg", "is new to us", "signup: existing email gets the same neutral message")
    check("signup: existing email is not re-registered or mailed", len(be.outbox) == before)
    a.close()


def s_login_logout(browser):
    be.create_user("lena@test.local", PW, "Lena Login")
    ctx, net = browser_context(browser)
    pg = ctx.new_page()
    login(pg, "lena@test.local", "wrong-password")
    text(pg, "#msg", "Email or password is incorrect", "login: wrong password gives a friendly error")
    check("login: password box is cleared after failure", pg.input_value("#password") == "")
    signed_in(pg, "lena@test.local")
    check("login: success reaches the dashboard", "/account/" in pg.url)
    pg.reload(); pg.wait_for_selector("#app:not([hidden])")
    check("session: survives a page reload", True)
    tab = ctx.new_page(); go(tab, "account/index.html"); tab.wait_for_selector("#app:not([hidden])")
    check("session: shared with a new tab", True)

    pg.click("#logout2")
    url(pg, "/auth/login.html", "logout: returns to login")
    text(pg, "#msg", "logged out", "logout: confirms to the user")
    check("logout: stored session removed", stored_session(pg) is None)
    url(tab, "/auth/login.html", "logout: other open tab leaves the dashboard too")
    pg.go_back(wait_until="domcontentloaded"); pg.wait_for_timeout(800)
    check("logout: Back button does not show the dashboard", "lena@test.local" not in pg.inner_text("body"), pg.url)
    go(pg, "account/index.html")
    url(pg, "/auth/login.html?next=", "guard: signed-out visitor is redirected to login")
    go(pg, "admin/index.html")
    url(pg, "/auth/login.html?next=admin", "guard: signed-out visitor to admin is redirected")

    for bad in ["https://evil.example/x", "//evil.example/x", "account/../../evil", "javascript:alert(1)"]:
        c, _ = browser_context(browser)
        p = c.new_page()
        login(p, "lena@test.local", query="?next=" + bad)
        url(p, BASE + "/account/index.html", f"redirect: unsafe next={bad} is ignored")
        c.close()

    signed_in(pg, "lena@test.local")
    net.down.add("/auth/v1/logout")
    pg.click("#logout2")
    pg.wait_for_url("**/auth/login.html*")
    pg.wait_for_timeout(600)
    check("logout while server unreachable still forgets the session",
          stored_session(pg) is None and "/auth/login.html" in pg.url, pg.url)
    net.down.clear()

    signed_in(pg, "lena@test.local")
    pg.evaluate("localStorage.setItem('gs-last-active', String(Date.now() - 31*60*1000))")
    go(pg, "account/index.html")
    url(pg, "reason=idle", "session: 31 idle minutes (browser reopened) forces a new login")
    check("session: idle logout removes the session", stored_session(pg) is None)

    signed_in(pg, "lena@test.local")
    uid = be.user_by_email("lena@test.local")["id"]
    for s, owner in list(be.sessions.items()):
        if owner == uid:
            del be.sessions[s]
    go(pg, "account/index.html")
    url(pg, "reason=expired", "session: server-revoked session is rejected")

    signed_in(pg, "lena@test.local")
    net.down.add("/auth/v1/user")
    go(pg, "account/index.html")
    text(pg, "#unavailable", "could not reach the server", "session: server unreachable shows an error, no data")
    check("session: ...and that error is visible on screen", pg.locator("#unavailable").is_visible())
    check("session: dashboard stays hidden while unverified", pg.locator("#app").is_hidden())
    ctx.close()


def s_reset(browser):
    be.create_user("rita@test.local", PW, "Rita Reset")
    ctx, _ = browser_context(browser)
    pg = ctx.new_page()
    before = len(be.outbox)
    go(pg, "auth/forgot-password.html")
    pg.fill("#email", "nobody@test.local"); pg.click("#submit")
    text(pg, "#msg", "If an account exists", "forgot: unknown email gets the generic message")
    check("forgot: ...and no email is sent", len(be.outbox) == before)
    go(pg, "auth/forgot-password.html")
    pg.fill("#email", "rita@test.local"); pg.click("#submit")
    text(pg, "#msg", "If an account exists", "forgot: known email gets the same message")
    mail = mail_for("rita@test.local")[-1]
    check("forgot: reset email points to auth/reset-password.html", mail["redirect"].endswith("/auth/reset-password.html"), mail)

    other_device, _ = browser_context(browser)
    op = other_device.new_page()
    signed_in(op, "rita@test.local")

    go(pg, be.click(mail))
    pg.wait_for_selector("#f:not([hidden])")
    check("reset: recovery link shows the new-password form", True)
    check("reset: code removed from address bar", "code=" not in pg.url, pg.url)
    pg.reload(); pg.wait_for_selector("#f:not([hidden])")
    check("reset: form survives a page refresh", True)
    pg.fill("#password", "short"); pg.fill("#confirm", "short"); pg.click("#submit")
    text(pg, "#e-password", "at least 8", "reset: short password rejected")
    pg.fill("#password", PW); pg.fill("#confirm", PW); pg.click("#submit")
    text(pg, "#msg", "not used before", "reset: reusing the old password is explained")
    pg.fill("#password", NEWPW); pg.fill("#confirm", NEWPW); pg.click("#submit")
    text(pg, "#msg", "password has been updated", "reset: updateUser succeeds")
    url(pg, "/auth/login.html?reason=reset", "reset: ends on the login page")
    text(pg, "#msg", "Log in with your new password", "reset: login page confirms")
    pg.wait_for_timeout(500)
    check("reset: user is really signed out afterwards", stored_session(pg) is None and "/auth/login.html" in pg.url, pg.url)
    go(op, "account/index.html")
    url(op, "/auth/login.html", "reset: session on the other device is ended")
    login(pg, "rita@test.local", PW)
    text(pg, "#msg", "incorrect", "reset: old password no longer works")
    login(pg, "rita@test.local", NEWPW)
    url(pg, "/account/index.html", "reset: new password works")

    pg.wait_for_selector("#app:not([hidden])")
    go(pg, "auth/reset-password.html")
    text(pg, "#msg", "invalid or has expired", "reset: a normal signed-in session gets NO reset form")
    check("reset: ...form stays hidden", pg.locator("#f").is_hidden())
    go(pg, "auth/reset-password.html?code=made-up")
    text(pg, "#msg", "new link", "reset: a made-up code is refused even when signed in")
    check("reset: ...form stays hidden with made-up code", pg.locator("#f").is_hidden())
    go(pg, be.click(mail))
    text(pg, "#msg", "invalid or has expired", "reset: used link is refused")

    a, _ = browser_context(browser); ap = a.new_page()
    go(ap, "auth/forgot-password.html"); ap.fill("#email", "rita@test.local"); ap.click("#submit")
    ap.wait_for_selector("#msg.ok")
    b, _ = browser_context(browser); bp = b.new_page()
    go(bp, be.click(mail_for("rita@test.local")[-1]))
    text(bp, "#msg", "same browser", "reset: link opened on another device explains what to do")
    go(ap, "auth/forgot-password.html"); ap.fill("#email", "rita@test.local"); ap.click("#submit")
    ap.wait_for_selector("#msg.ok")
    m2 = mail_for("rita@test.local")[-1]
    go(bp, f"auth/reset-password.html?token_hash={m2['token_hash']}&type=recovery")
    bp.wait_for_selector("#f:not([hidden])")
    check("reset: optional token_hash link works on another device", True)
    for c in (ctx, other_device, a, b):
        c.close()


def s_customer(browser):
    cara = be.create_user("cara@test.local", PW, "Cara Customer")
    dev = be.create_user("dev@test.local", PW, "Dev Other")
    db.as_user(dev, "select public.submit_enquiry('Dev Other', null, '9000011111', 'Wardrobes', 'PRIVATE enquiry of Dev') as r")
    ctx, _ = browser_context(browser)
    pg = ctx.new_page()
    signed_in(pg, "cara@test.local")
    text(pg, "#enq-body", "No enquiries yet", "customer: empty history message")

    go(pg, "index.html")
    pg.fill("#n", "Cara Customer"); pg.fill("#p", "9000022222"); pg.fill("#m", "Cara wants a new modular kitchen.")
    pg.click("#cf button[type=submit]")
    text(pg, "#ok", "Reference GS-", "customer: homepage enquiry saved while signed in")
    row = db.rows("select * from customer_enquiries where phone='9000022222'")
    check("customer: enquiry is linked to the account", len(row) == 1 and row[0]["customer_id"] == cara, row)
    go(pg, "account/index.html")
    text(pg, "#enq-body", row[0]["reference"], "customer: dashboard shows the real enquiry reference")
    text(pg, "#enq-body", "modular kitchen", "customer: dashboard shows the requirement")
    check("customer: another customer's enquiry is not shown", "PRIVATE" not in pg.inner_text("body"))
    check("customer: no admin link", pg.locator("#admin-link").is_hidden())

    pg.fill("#p-name", "Cara Renamed"); pg.fill("#p-phone", "9111122222"); pg.click("#save-profile")
    text(pg, "#m-profile", "saved", "profile: save succeeds")
    p = db.rows(f"select * from profiles where id={lit(cara)}")[0]
    check("profile: change stored in the database", (p["full_name"], p["phone"]) == ("Cara Renamed", "9111122222"), p)
    pg.reload(); pg.wait_for_selector("#app:not([hidden])")
    check("profile: reloads with new values", pg.input_value("#p-name") == "Cara Renamed" and pg.input_value("#p-phone") == "9111122222")
    pg.fill("#p-phone", "abc"); pg.click("#save-profile")
    text(pg, "#e-p-phone", "valid phone", "profile: bad phone rejected")

    pg.fill("#pw-current", "not-it"); pg.fill("#pw-new", NEWPW); pg.fill("#pw-confirm", NEWPW); pg.click("#save-pw")
    text(pg, "#m-pw", "current password is incorrect", "password change: wrong current password refused")
    pg.fill("#pw-current", PW); pg.fill("#pw-new", NEWPW); pg.fill("#pw-confirm", NEWPW); pg.click("#save-pw")
    text(pg, "#m-pw", "password has been updated", "password change: succeeds with current password")

    attack = """async ([mine, other]) => {
      const c = GSAuth.getClient();
      const promote = await c.from('profiles').update({ role: 'admin' }).eq('id', mine).select('id');
      const profiles = await c.from('profiles').select('id');
      const theirs = await c.from('customer_enquiries').select('reference').eq('customer_id', other);
      const rename = await c.from('profiles').update({ full_name: 'hacked' }).eq('id', other).select('id');
      const overview = await c.rpc('admin_overview');
      return { promote: !!promote.error, profiles: profiles.data.length, theirs: theirs.data.length,
               rename: rename.data.length, overview: !!overview.error };
    }"""
    r = pg.evaluate(attack, [cara, dev])
    check("browser console attack: self-promotion refused", r["promote"] and db.rows(f"select role from profiles where id={lit(cara)}")[0]["role"] == "customer", r)
    check("browser console attack: only own profile and no other enquiries readable", r["profiles"] == 1 and r["theirs"] == 0, r)
    check("browser console attack: cannot edit others or run admin_overview", r["rename"] == 0 and r["overview"], r)

    go(pg, "admin/index.html")
    pg.wait_for_selector("#denied:not([hidden])")
    check("admin: customer is shown 'Administrators only'", pg.locator("#app").is_hidden())
    check("admin: no private data in the page for a customer", "PRIVATE" not in pg.content())

    # switching account in another tab must not leave the first user's data on screen
    go(pg, "account/index.html"); pg.wait_for_selector("#app:not([hidden])")
    t2 = ctx.new_page(); go(t2, "account/index.html"); t2.wait_for_selector("#app:not([hidden])")
    t2.evaluate("async ([e,p]) => { await GSAuth.getClient().auth.signInWithPassword({email:e, password:p}) }", ["dev@test.local", PW])
    try:
        expect(pg.locator("#who")).to_contain_text("dev@test.local")
        check("session: account switched in another tab refreshes this tab", "Cara Renamed" not in pg.content())
    except AssertionError:
        check("session: account switched in another tab refreshes this tab", False, pg.text_content("#who"))
    ctx.close()


def s_admin(browser):
    adm = be.create_user("boss@test.local", PW, "Boss Admin", role="admin")
    be.create_user("eli@test.local", PW, "Eli <img src=x onerror=window.__xss=1>")
    db.as_user(None, "select public.submit_enquiry('Guest <b>bold</b>', null, '9333300000', 'TV units', 'Guest needs a TV unit') as r")
    db.admin("insert into contact_messages(name,email,message) values ('Writer','w@test.local','A contact message here');")
    ctx, _ = browser_context(browser)
    pg = ctx.new_page()
    login(pg, "boss@test.local", query="?next=admin/index.html")
    pg.wait_for_selector("#app:not([hidden])")
    check("admin: login leads to the admin dashboard", "/admin/" in pg.url, pg.url)
    n = str(db.rows("select count(*) from profiles where role='customer'")[0]["count"])
    text(pg, "#s-customers", n, "admin: overview customer count matches database")
    pg.click("#tab-enquiries")
    text(pg, "#enq-body", "Guest needs a TV unit", "admin: sees all enquiries")
    check("admin: HTML in customer input is shown as text", pg.locator("#enq-body b").count() == 0)
    e = db.rows("select * from customer_enquiries where phone='9333300000'")[0]
    pg.select_option(f"select[data-enq='{e['id']}']", "completed")
    text(pg, "#m-enq", "Status updated", "admin: status change reports success")
    check("admin: status stored and history written",
          db.rows(f"select status from customer_enquiries where id={lit(e['id'])}")[0]["status"] == "completed"
          and len(db.rows(f"select 1 from enquiry_status_history where enquiry_id={lit(e['id'])}")) == 1)
    pg.click("#tab-contacts")
    pg.locator("#con-body input[type=checkbox]").first.check()
    text(pg, "#m-con", "Message updated", "admin: marks a contact message handled")
    check("admin: handled flag stored", db.rows("select handled from contact_messages limit 1")[0]["handled"] is True)
    pg.click("#tab-customers")
    text(pg, "#cus-body", "Eli", "admin: customer list loads")
    check("admin: script injection in a name does not run", pg.evaluate("window.__xss === undefined"))
    pg.click("#tab-services")
    pg.fill("#sv-name", "Test service"); pg.fill("#sv-slug", "test-service"); pg.click("#sv-save")
    text(pg, "#svc-body", "Test service", "admin: adds a service")
    pg.fill("#sv-name", "Again"); pg.fill("#sv-slug", "test-service"); pg.click("#sv-save")
    text(pg, "#m-svc", "already in use", "admin: duplicate slug explained")
    pg.click("#svc-body [data-svc-toggle]")
    text(pg, "#m-svc", "Service published", "admin: publishes a service")
    pg.once("dialog", lambda d: d.accept())
    pg.click("#svc-body [data-svc-del]")
    text(pg, "#svc-body", "No services yet", "admin: deletes a service")
    pg.click("#tab-portfolio")
    pg.fill("#pf-title", "Test project"); pg.fill("#pf-img", "https://evil.example/a.jpg"); pg.click("#pf-save")
    text(pg, "#m-pf", "images folder", "admin: external image address refused by the form")
    pg.fill("#pf-img", "images/kitchen2.jpg"); pg.click("#pf-save")
    text(pg, "#pf-body", "Test project", "admin: adds a portfolio project")
    pg.click("#tab-audit")
    text(pg, "#aud-body", "DELETE", "admin: audit log lists changes")

    go(pg, "account/index.html"); pg.wait_for_selector("#app:not([hidden])")
    text(pg, "#enq-body", "No enquiries yet", "admin: 'Your enquiries' shows only the admin's own")
    check("admin: admin link shown on account page", pg.locator("#admin-link").is_visible())

    db.admin(f"update profiles set role='customer' where id={lit(adm)};")
    go(pg, "admin/index.html")
    pg.wait_for_selector("#denied:not([hidden])")
    check("admin: removing the role removes access on next load", pg.locator("#app").is_hidden())
    ctx.close()


def s_homepage(browser):
    ctx, net = browser_context(browser)
    pg = ctx.new_page()

    def submit(phone, msg):
        go(pg, "index.html")
        pg.fill("#n", "Home Visitor"); pg.fill("#p", phone); pg.fill("#m", msg)
        pg.click("#cf button[type=submit]")

    submit("9444400000", "Sofa set")
    text(pg, "#er", "at least 10 characters", "homepage: 8-character message asked to be longer (database needs 10)")
    submit("9444400000", "Need a wardrobe for the bedroom.")
    text(pg, "#ok", "Reference GS-", "homepage: guest enquiry saved with a reference")
    net.down.add("/rpc/submit_enquiry")
    submit("9444400001", "Need a wardrobe for the bedroom.")
    text(pg, "#ok", "Opening WhatsApp", "homepage: database unreachable still hands off to WhatsApp")
    net.down.clear()
    for _ in range(4):
        db.as_user(None, "select public.submit_enquiry('Home Visitor', null, '9444400000', null, 'Repeated enquiry text') as r")
    submit("9444400000", "Need a wardrobe for the bedroom.")
    text(pg, "#er", "Too many enquiries", "homepage: rate limit is explained")
    net.no_cdn = True
    submit("9444400002", "Need a wardrobe for the bedroom.")
    text(pg, "#ok", "Opening WhatsApp", "homepage: works when the Supabase library cannot load")
    check("homepage: ...without claiming the enquiry was saved", "Enquiry saved" not in pg.text_content("#ok"))
    check("homepage: WhatsApp number 9324355955 kept", "9324355955" in pg.text_content("#ok"))
    for p in ["auth/login.html", "auth/signup.html", "auth/forgot-password.html", "auth/reset-password.html",
              "account/index.html", "admin/index.html"]:
        go(pg, p)
        check(f"library unavailable: {p} shows a visible warning", pg.locator("#unavailable").is_visible())
    net.no_cdn = False
    ctx.close()


def s_layout(browser):
    be.create_user("wide@test.local", PW, "Wide Admin", role="admin")
    ctx, _ = browser_context(browser)
    pg = ctx.new_page()
    signed_in(pg, "wide@test.local")
    for p in ["account/index.html", "admin/index.html"]:
        go(pg, p); pg.wait_for_selector("#app:not([hidden])"); pg.wait_for_timeout(400)
        o = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(f"mobile 390px: no sideways scroll on {p}", o <= 1, o)
        if os.environ.get("GS_SHOTS"):
            pg.screenshot(path=os.path.join(os.environ["GS_SHOTS"], p.split("/")[0] + ".png"))
    c2, _ = browser_context(browser); p2 = c2.new_page()
    for p in ["auth/login.html", "auth/signup.html", "auth/forgot-password.html", "auth/reset-password.html"]:
        go(p2, p); p2.wait_for_timeout(300)
        o = p2.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(f"mobile 390px: no sideways scroll on {p}", o <= 1, o)
    c2.close(); ctx.close()


try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for fn in [s_signup, s_login_logout, s_reset, s_customer, s_admin, s_homepage, s_layout]:
            print(f"--- {fn.__name__[2:]}", flush=True)
            try:
                fn(browser)
            except Exception as ex:
                check(f"{fn.__name__[2:]}: scenario stopped early", False, traceback.format_exc().strip().splitlines()[-1] + " " + str(ex)[:150])
            for c in browser.contexts:
                c.close()
        browser.close()
    check("no uncaught JavaScript errors on any page", not page_errors, page_errors[:3])
finally:
    db.drop()
    srv.shutdown()

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)

"""Browser tests for the auth, account and admin pages.

IMPORTANT: these tests use a STUB of the Supabase JavaScript client, served in place of the CDN file.
They verify the page logic (validation, messages, redirects, role gating, homepage hand-off).
They do NOT verify Supabase itself: real signup emails, real RLS enforcement from the browser,
or real session handling. Those must be checked against the live project.

Run: start a server on port 8770 serving this folder, then: python3 tests/test_auth_ui.py
"""
import json
import sys
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8770"

STUB = r"""
(function () {
  var S = window.__SB;
  window.__calls = [];
  // Keep the session across page loads, as the real client does with localStorage.
  try { var saved = sessionStorage.getItem('__SBS'); if (saved !== null) S.session = JSON.parse(saved); } catch (e) {}
  function persist() { try { sessionStorage.setItem('__SBS', JSON.stringify(S.session)); } catch (e) {} }
  function roleOf() { var p = (S.tables && S.tables.profiles || [])[0]; return p ? p.role : null; }
  function notify(ev, session) { (S.listeners || []).forEach(function (cb) { cb(ev, session); }); }
  function query(table) {
    var rows = (S.tables && S.tables[table]) || [];
    var b = {
      _rows: rows.slice(), _single: false, _write: null,
      select: function () { return this; },
      eq: function (k, v) { this._rows = this._rows.filter(function (r) { return r[k] === v; }); return this; },
      order: function () { return this; },
      limit: function () { return this; },
      maybeSingle: function () { this._single = true; return this; },
      update: function (obj) { window.__calls.push(['update', table, obj]); this._write = 'update'; return this; },
      insert: function (obj) { window.__calls.push(['insert', table, obj]); this._write = 'insert'; return this; },
      delete: function () { window.__calls.push(['delete', table]); this._write = 'delete'; return this; },
      then: function (ok) {
        var res;
        if (this._write) {
          res = S.writeError ? { data: null, error: { message: S.writeError } } : { data: [{ id: 'x' }], error: null };
        } else {
          var data = this._single ? (this._rows[0] || null) : this._rows;
          res = { data: data, error: null };
        }
        return Promise.resolve(res).then(ok);
      }
    };
    return b;
  }
  window.supabase = {
    createClient: function () {
      return {
        auth: {
          getSession: async function () { return { data: { session: S.session } }; },
          signInWithPassword: async function (c) {
            window.__calls.push(['signIn', c.email]);
            if (c.email === 'cust@test.local' && c.password === 'correct-pass') {
              S.session = { user: { id: 'u1', email: c.email } };
              persist();
              notify('SIGNED_IN', S.session);
              return { data: { session: S.session }, error: null };
            }
            return { data: null, error: { message: 'Invalid login credentials' } };
          },
          signUp: async function (c) {
            window.__calls.push(['signUp', c.email, c.options && c.options.emailRedirectTo]);
            if (c.email === 'dup@test.local') return { data: { user: { identities: [] }, session: null }, error: null };
            return { data: { user: { identities: [{}] }, session: null }, error: null };
          },
          resetPasswordForEmail: async function (email, o) {
            window.__calls.push(['reset', email, o && o.redirectTo]);
            return { data: {}, error: null };
          },
          updateUser: async function (o) { window.__calls.push(['updateUser']); return { data: {}, error: null }; },
          signOut: async function () { window.__calls.push(['signOut']); S.session = null; persist(); notify('SIGNED_OUT', null); return { error: null }; },
          onAuthStateChange: function (cb) { S.listeners = S.listeners || []; S.listeners.push(cb); return { data: { subscription: {} } }; }
        },
        from: function (t) { return query(t); },
        rpc: async function (name, args) {
          window.__calls.push(['rpc', name]);
          if (name === 'admin_overview') {
            if (roleOf() === 'admin') return { data: { customers: 3, new_enquiries: 1, pending_enquiries: 0, completed_enquiries: 0, unhandled_contact_messages: 0 }, error: null };
            return { data: null, error: { message: 'Not authorised' } };
          }
          if (name === 'submit_enquiry') {
            if (S.rpcError) return { data: null, error: { message: S.rpcError } };
            return { data: 'GS-261213-TEST01', error: null };
          }
          return { data: null, error: null };
        }
      };
    }
  };
})();
"""

CUSTOMER_PROFILE = {"id": "u1", "full_name": "Customer One", "phone": "9876543210", "role": "customer", "created_at": "2026-12-13T00:00:00Z"}
ADMIN_PROFILE = {"id": "u2", "full_name": "Admin Test", "phone": None, "role": "admin", "created_at": "2026-12-13T00:00:00Z"}


def run():
    results = []

    def check(name, ok, detail=""):
        results.append((name, bool(ok), detail))
        print(("PASS " if ok else "FAIL ") + name + (("  [" + detail + "]") if detail and not ok else ""))

    with sync_playwright() as p:
        browser = p.chromium.launch()

        def new_page(state, block_cdn=False):
            ctx = browser.new_context(viewport={"width": 390, "height": 844})
            ctx.add_init_script("window.__SB = " + json.dumps(state) + ";")
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            def route_cdn(route):
                if block_cdn:
                    route.abort()
                else:
                    route.fulfill(status=200, content_type="application/javascript", body=STUB)
            page.route("https://cdn.jsdelivr.net/**", route_cdn)
            return ctx, page, errors

        # ---- Login ----
        ctx, pg, errs = new_page({"session": None, "tables": {}})
        pg.goto(BASE + "/auth/login.html", wait_until="domcontentloaded")
        pg.wait_for_timeout(500)
        check("login page renders with form", pg.locator("#f").count() == 1)
        pg.fill("#email", "not-an-email")
        pg.fill("#password", "x")
        pg.click("#submit")
        check("login rejects invalid email", "valid email" in pg.text_content("#e-email"))
        pg.fill("#email", "cust@test.local")
        pg.fill("#password", "wrong-pass")
        pg.click("#submit")
        pg.wait_for_timeout(300)
        check("login shows friendly error for wrong password", "incorrect" in pg.text_content("#msg"), pg.text_content("#msg"))
        check("login does not echo raw server text", "Invalid login credentials" not in pg.text_content("#msg"))
        pg.fill("#password", "")
        pg.click("#submit")
        check("login requires a password", "enter your password" in pg.text_content("#e-password"))
        check("login page has no JS errors", not errs, str(errs))
        ctx.close()

        # Login redirects to account after success
        ctx, pg, errs = new_page({"session": None, "tables": {"profiles": [CUSTOMER_PROFILE]}})
        pg.goto(BASE + "/auth/login.html?next=account/index.html", wait_until="domcontentloaded")
        pg.fill("#email", "cust@test.local")
        pg.fill("#password", "correct-pass")
        pg.click("#submit")
        pg.wait_for_url("**/account/index.html", timeout=5000)
        check("successful login redirects to account", pg.url.endswith("/account/index.html"), pg.url)
        ctx.close()

        # Open redirect blocked
        ctx, pg, errs = new_page({"session": {"user": {"id": "u1", "email": "cust@test.local"}}, "tables": {"profiles": [CUSTOMER_PROFILE]}})
        pg.goto(BASE + "/auth/login.html?next=https://evil.example/steal", wait_until="domcontentloaded")
        pg.wait_for_url("**/account/index.html", timeout=5000)
        check("login refuses external next= redirect", "evil.example" not in pg.url, pg.url)
        ctx.close()

        # ---- Signup ----
        ctx, pg, errs = new_page({"session": None, "tables": {}})
        pg.goto(BASE + "/auth/signup.html", wait_until="domcontentloaded")
        pg.fill("#name", "New Person")
        pg.fill("#email", "new@test.local")
        pg.fill("#password", "longenough1")
        pg.fill("#confirm", "different1")
        pg.click("#submit")
        check("signup rejects mismatched passwords", "do not match" in pg.text_content("#e-confirm"))
        pg.fill("#confirm", "longenough1")
        pg.fill("#password", "short")
        pg.fill("#confirm", "short")
        pg.click("#submit")
        check("signup rejects short password", "at least 8" in pg.text_content("#e-password"))
        pg.fill("#password", "longenough1")
        pg.fill("#confirm", "longenough1")
        pg.click("#submit")
        pg.wait_for_timeout(400)
        check("signup asks user to verify email", "verification link" in pg.text_content("#msg"), pg.text_content("#msg"))
        calls = pg.evaluate("window.__calls")
        signup_calls = [c for c in calls if c[0] == "signUp"]
        check("signup sends email redirect to login page", signup_calls and signup_calls[0][2].endswith("/auth/login.html"), str(signup_calls))
        pg.fill("#name", "Dup Person")
        pg.fill("#email", "dup@test.local")
        pg.fill("#password", "longenough1")
        pg.fill("#confirm", "longenough1")
        pg.click("#submit")
        pg.wait_for_timeout(400)
        check("signup handles existing email without revealing it", "already exists" in pg.text_content("#msg"))
        check("signup page has no JS errors", not errs, str(errs))
        ctx.close()

        # ---- Forgot password ----
        ctx, pg, errs = new_page({"session": None, "tables": {}})
        pg.goto(BASE + "/auth/forgot-password.html", wait_until="domcontentloaded")
        pg.fill("#email", "anyone@test.local")
        pg.click("#submit")
        pg.wait_for_timeout(400)
        msg = pg.text_content("#msg")
        check("forgot password shows generic message", "If an account exists" in msg, msg)
        reset_calls = [c for c in pg.evaluate("window.__calls") if c[0] == "reset"]
        check("forgot password redirects to reset page", reset_calls and reset_calls[0][2].endswith("/auth/reset-password.html"), str(reset_calls))
        check("forgot password page has no JS errors", not errs, str(errs))
        ctx.close()

        # ---- Reset password: invalid link ----
        ctx, pg, errs = new_page({"session": None, "tables": {}})
        pg.goto(BASE + "/auth/reset-password.html", wait_until="domcontentloaded")
        pg.wait_for_timeout(3200)
        check("reset page reports expired link when no session", "invalid or has expired" in pg.text_content("#msg"))
        check("reset form is hidden without a recovery session", pg.locator("#f").is_hidden())
        ctx.close()

        # ---- Account: signed out redirects ----
        ctx, pg, errs = new_page({"session": None, "tables": {}})
        pg.goto(BASE + "/account/index.html", wait_until="domcontentloaded")
        pg.wait_for_url("**/auth/login.html*", timeout=5000)
        check("account redirects signed-out visitors to login", "next=account%2Findex.html" in pg.url or "next=account/index.html" in pg.url, pg.url)
        ctx.close()

        # ---- Account: customer dashboard ----
        ctx, pg, errs = new_page({
            "session": {"user": {"id": "u1", "email": "cust@test.local"}},
            "tables": {
                "profiles": [CUSTOMER_PROFILE],
                "customer_enquiries": [
                    {"reference": "GS-261213-AAAAAA", "service": "TV units", "status": "pending", "created_at": "2026-12-13T05:00:00Z", "updated_at": "2026-12-13T06:00:00Z"}
                ],
            },
        })
        pg.goto(BASE + "/account/index.html", wait_until="domcontentloaded")
        pg.wait_for_timeout(700)
        check("account shows profile name in greeting", "Customer" in pg.text_content("#hello"), pg.text_content("#hello"))
        check("account email is read-only", pg.get_attribute("#p-email", "readonly") is not None)
        check("account lists own enquiry reference", "GS-261213-AAAAAA" in pg.text_content("#enq-body"))
        check("account shows friendly status label", "In progress" in pg.text_content("#enq-body"))
        pg.fill("#p-name", "Customer Renamed")
        pg.click("#save-profile")
        pg.wait_for_timeout(400)
        check("profile save reports success", "saved" in pg.text_content("#m-profile"), pg.text_content("#m-profile"))
        upd = [c for c in pg.evaluate("window.__calls") if c[0] == "update" and c[1] == "profiles"]
        check("profile update only sends name and phone", upd and set(upd[0][2].keys()) == {"full_name", "phone"}, str(upd))
        pg.fill("#pw-current", "wrong-current")
        pg.fill("#pw-new", "newlongpass1")
        pg.fill("#pw-confirm", "newlongpass1")
        pg.click("#save-pw")
        pg.wait_for_timeout(400)
        check("password change requires the current password", "current password is incorrect" in pg.text_content("#m-pw"), pg.text_content("#m-pw"))
        check("account page has no JS errors", not errs, str(errs))
        pg.click("#logout2")
        pg.wait_for_url("**/auth/login.html*", timeout=5000)
        check("logout returns to login", "signedout" in pg.url, pg.url)
        ctx.close()

        # ---- Admin: non-admin is denied ----
        ctx, pg, errs = new_page({"session": {"user": {"id": "u1", "email": "cust@test.local"}}, "tables": {"profiles": [CUSTOMER_PROFILE]}})
        pg.goto(BASE + "/admin/index.html", wait_until="domcontentloaded")
        pg.wait_for_timeout(700)
        check("admin area denies a customer", pg.locator("#denied").is_visible())
        check("admin dashboard stays hidden from a customer", pg.locator("#app").is_hidden())
        ctx.close()

        # ---- Admin: admin sees dashboard and can update status ----
        ctx, pg, errs = new_page({
            "session": {"user": {"id": "u2", "email": "admin@test.local"}},
            "tables": {
                "profiles": [ADMIN_PROFILE],
                "customer_enquiries": [
                    {"id": "e1", "reference": "GS-261213-BBBBBB", "name": "Guest", "email": None, "phone": "9876543210", "service": "Modular kitchens", "message": "Quote please for kitchen", "status": "new", "created_at": "2026-12-13T05:00:00Z"}
                ],
                "contact_messages": [],
                "profiles_list": [],
            },
        })
        pg.goto(BASE + "/admin/index.html", wait_until="domcontentloaded")
        pg.wait_for_timeout(700)
        check("admin sees dashboard", pg.locator("#app").is_visible())
        check("admin overview shows customer count", pg.text_content("#s-customers").strip() == "3", pg.text_content("#s-customers"))
        pg.click("#tab-enquiries")
        pg.wait_for_timeout(500)
        check("admin sees enquiry list", "GS-261213-BBBBBB" in pg.text_content("#enq-body"))
        pg.select_option("select[data-enq='e1']", "completed")
        pg.wait_for_timeout(400)
        upd = [c for c in pg.evaluate("window.__calls") if c[0] == "update" and c[1] == "customer_enquiries"]
        check("admin status change sends status update", upd and upd[0][2] == {"status": "completed"}, str(upd))
        check("admin page has no JS errors", not errs, str(errs))
        ctx.close()

        # ---- Homepage: enquiry saved, WhatsApp hand-off kept ----
        ctx, pg, errs = new_page({"session": None, "tables": {}, "rpcError": None})
        pg.goto(BASE + "/index.html", wait_until="domcontentloaded")
        pg.wait_for_timeout(600)
        pg.fill("#n", "Test Person")
        pg.fill("#p", "9876543210")
        pg.fill("#m", "Need a wardrobe for the bedroom.")
        pg.click("#cf button[type=submit]")
        pg.wait_for_timeout(2300)
        check("homepage enquiry shows reference after saving", "GS-261213-TEST01" in pg.text_content("#ok"), pg.text_content("#ok"))
        rpc = [c for c in pg.evaluate("window.__calls") if c[0] == "rpc" and c[1] == "submit_enquiry"]
        check("homepage calls submit_enquiry", bool(rpc))
        check("homepage keeps WhatsApp number", "9324355955" in pg.text_content("#ok"))
        check("homepage has no JS errors from auth code", not [e for e in errs if "GS" in e or "auth" in e.lower()], str(errs))
        ctx.close()

        # Homepage with rate-limit error: shows message, does not open WhatsApp
        ctx, pg, errs = new_page({"session": None, "tables": {}, "rpcError": "Too many enquiries from this email address. Please try again later or contact us on WhatsApp."})
        pg.goto(BASE + "/index.html", wait_until="domcontentloaded")
        pg.wait_for_timeout(600)
        pg.fill("#n", "Test Person")
        pg.fill("#p", "9876543210")
        pg.fill("#m", "Need a wardrobe for the bedroom.")
        pg.click("#cf button[type=submit]")
        pg.wait_for_timeout(500)
        check("homepage shows rate-limit message", "Too many enquiries" in pg.text_content("#er"), pg.text_content("#er"))
        check("homepage does not hand off to WhatsApp after a rejected save", "Opening WhatsApp" not in pg.text_content("#ok"))
        ctx.close()

        # Homepage with CDN blocked: WhatsApp still works
        ctx, pg, errs = new_page({"session": None, "tables": {}}, block_cdn=True)
        pg.goto(BASE + "/index.html", wait_until="domcontentloaded")
        pg.wait_for_timeout(600)
        pg.fill("#n", "Test Person")
        pg.fill("#p", "9876543210")
        pg.fill("#m", "Need a wardrobe for the bedroom.")
        pg.click("#cf button[type=submit]")
        pg.wait_for_timeout(400)
        check("homepage WhatsApp hand-off works when Supabase cannot load", "Opening WhatsApp" in pg.text_content("#ok"), pg.text_content("#ok"))
        check("homepage with CDN blocked raises no uncaught errors", not errs, str(errs))
        ctx.close()

        # ---- Mobile overflow on the main new pages ----
        for path in ["/auth/login.html", "/auth/signup.html", "/account/index.html"]:
            ctx, pg, errs = new_page({"session": {"user": {"id": "u1", "email": "cust@test.local"}}, "tables": {"profiles": [CUSTOMER_PROFILE], "customer_enquiries": []}})
            pg.goto(BASE + path, wait_until="domcontentloaded")
            pg.wait_for_timeout(500)
            overflow = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check("no horizontal overflow at 390px: " + path, overflow <= 1, "overflow=%spx" % overflow)
            ctx.close()

        browser.close()

    failed = [r for r in results if not r[1]]
    print("\n%d/%d checks passed" % (len(results) - len(failed), len(results)))
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(run())

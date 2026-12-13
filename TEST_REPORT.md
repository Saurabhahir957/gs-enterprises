# TEST_REPORT.md

Test date: 2026-12-13.

## Read this first

**Nothing was tested against your live Supabase project, and no real email was sent.** The test machine could not reach Supabase or the CDN that serves the Supabase JavaScript library.

| Part | In these tests |
|---|---|
| Site pages and scripts, in Chromium | Real |
| Database: your migrations and row-level security, on PostgreSQL 16 | Real SQL, with a small imitation of Supabase's `auth` schema and roles |
| Supabase JavaScript library | **Imitation** (`tests/fake_supabase_sdk.js`) |
| Supabase Auth and REST server, email delivery | **Imitation** (`tests/fake_backend.py`) |

So the database security results are strong evidence. The signup, login, verification and reset results show that the page logic works against our model of Supabase, **not** that they work on your live site.

## Results

| Check set | Result |
|---|---|
| Database security, `tests/test_rls.py` | 57/57 checks passed |
| Browser flows, `tests/test_browser.py` | 127/127 checks passed |
| Existing `tests/run_tests.py` | 25/25 passed |
| Existing `tests/test_redesign.py` | 50/50 passed |
| Existing `tests/test_tour_math.js` | 14/14 passed |

## Failed checks

None in the final run. Failures found along the way, now fixed:
- First browser run (115/120): account-page warnings were invisible on three pages (existing CSS bug); logout raced two redirects; one test expected the wrong wording.
- The new suite run against the **original** pages: 68 of 90 reached checks passed (some scenarios stopped early). Some of those failures come from the imitation library behaving unlike the real one, so only the bugs listed in `CHANGELOG.md` are claimed.

## Not tested (treat as unverified)

- Real signup, verification, login, logout and password reset on Supabase.
- Real email delivery, spam filtering, sender limits and redirect URL settings.
- Whether your live database matches the migration files. The new migration has not been applied to it.
- The real `supabase-js` library. The pages rely on `exchangeCodeForSession`, `verifyOtp`, `resend`, `getUser` and `signOut` behaving as modelled.
- Real Android and iPhone devices, email-app browsers, Firefox and Safari.
- WhatsApp opening on a device.
- The 3D showroom with three.js loaded (CDN blocked; its files were not changed).
- A professional security audit.

## Live checklist (about 10 minutes, after deploying)

1. Run `supabase/migrations/20261214000000_signup_phone.sql`, then `tests/live_rls_check.sql` in the SQL editor. All rows PASS.
2. Check the Site URL and the two redirect URLs (`SUPABASE_SETUP.md`).
3. Sign up with a real address. Open the email link in the same browser: you should reach the dashboard.
4. Log out, log in, try a wrong password.
5. Forgot password: open the link, set a new password, log in with it. The old one must fail.
6. Open a verification link on a second device and check the message.
7. Send a homepage enquiry while logged in; it should appear on your dashboard.
8. Make one account admin; check the admin page. With a second, normal account, `admin/index.html` must say "Administrators only".

## How to rerun

Needs PostgreSQL (superuser), Python with `playwright` and `PyJWT`. The tests create and drop their own database.

```
PGHOST=... PGUSER=postgres python3 tests/test_rls.py
PGHOST=... PGUSER=postgres python3 tests/test_browser.py
```

## Every database check
- PASS all migrations apply cleanly in order
- PASS sign-up creates a customer profile even if metadata claims role=admin
- PASS sign-up phone is saved
- PASS invalid sign-up phone is dropped, account still created
- PASS first admin can be set from the SQL editor
- PASS guest cannot read profiles
- PASS guest cannot read customer_enquiries
- PASS guest cannot read contact_messages
- PASS guest cannot read admin_audit_logs
- PASS guest cannot read enquiry_status_history
- PASS guest cannot run admin_overview()
- PASS guest can submit an enquiry
- PASS customer can submit an enquiry
- PASS second customer can submit an enquiry
- PASS enquiry without email or phone is rejected
- PASS enquiry is linked to the signed-in caller, guest is unlinked
- PASS customer sees only own profile
- PASS customer sees only own enquiries
- PASS customer cannot fetch another customer's enquiry by filter
- PASS customer can update own name and phone
- PASS customer cannot update another profile
- PASS customer cannot promote self to admin
- PASS customer cannot change profile id
- PASS customer cannot insert a profile
- PASS customer cannot delete profiles
- PASS customer cannot insert an enquiry directly
- PASS customer cannot edit enquiry text
- PASS customer cannot reassign an enquiry
- PASS customer cannot change enquiry status
- PASS customer cannot read contact messages
- PASS customer cannot read the audit log
- PASS customer cannot write the audit log
- PASS customer cannot run admin_overview()
- PASS customer cannot add a service
- PASS customer cannot add a portfolio project
- PASS trigger functions cannot be called by clients
- PASS admin sees all profiles
- PASS admin sees all enquiries
- PASS admin sees contact messages
- PASS admin can change enquiry status
- PASS status change is recorded with the admin id
- PASS owner can read own status history
- PASS other customer cannot read that history
- PASS admin can mark a message handled
- PASS admin cannot change roles through the API
- PASS admin cannot edit another user's profile
- PASS admin can add a service
- PASS guest cannot see an unpublished service
- PASS customer cannot delete a service
- PASS admin can publish it
- PASS guest sees a published service
- PASS admin can delete a service
- PASS service insert, update and delete are audited
- PASS admin_overview() returns correct counts
- PASS role trigger still blocks promotion if a grant is added by mistake
- PASS sixth enquiry in an hour from one email is refused
- PASS tests/live_rls_check.sql passes and leaves no data behind

## Every browser check

**signup**

- PASS signup: empty form shows field errors
- PASS signup: mismatched passwords rejected
- PASS signup: success message asks to verify email
- PASS signup: one verification email, redirecting to auth/login.html
- PASS signup: profile row has name, phone and role=customer
- PASS login: unverified account is refused with an explanation
- PASS login: resend button offered for unverified account
- PASS verification: resend works
- PASS verification: a second email was sent
- PASS callback: verification link shows success
- PASS callback: verified user lands on the dashboard
- PASS callback: dashboard is for the verified user
- PASS callback: one-time code is not left in the address bar
- PASS callback: link opened on another device explains what to do
- PASS callback: ...and that user can then log in there
- PASS callback: used or expired link shows an error
- PASS callback: resend offered after an expired link
- PASS callback: error details removed from address bar
- PASS callback: token-in-fragment link asks the user to log in
- PASS callback: ...tokens are not adopted and are removed from the address bar
- PASS signup: existing email gets the same neutral message
- PASS signup: existing email is not re-registered or mailed

**login and logout**

- PASS login: wrong password gives a friendly error
- PASS login: password box is cleared after failure
- PASS login: success reaches the dashboard
- PASS session: survives a page reload
- PASS session: shared with a new tab
- PASS logout: returns to login
- PASS logout: confirms to the user
- PASS logout: stored session removed
- PASS logout: other open tab leaves the dashboard too
- PASS logout: Back button does not show the dashboard
- PASS guard: signed-out visitor is redirected to login
- PASS guard: signed-out visitor to admin is redirected
- PASS redirect: unsafe next=https://evil.example/x is ignored
- PASS redirect: unsafe next=//evil.example/x is ignored
- PASS redirect: unsafe next=account/../../evil is ignored
- PASS redirect: unsafe next=javascript:alert(1) is ignored
- PASS logout while server unreachable still forgets the session
- PASS session: 31 idle minutes (browser reopened) forces a new login
- PASS session: idle logout removes the session
- PASS session: server-revoked session is rejected
- PASS session: server unreachable shows an error, no data
- PASS session: ...and that error is visible on screen
- PASS session: dashboard stays hidden while unverified

**reset**

- PASS forgot: unknown email gets the generic message
- PASS forgot: ...and no email is sent
- PASS forgot: known email gets the same message
- PASS forgot: reset email points to auth/reset-password.html
- PASS reset: recovery link shows the new-password form
- PASS reset: code removed from address bar
- PASS reset: form survives a page refresh
- PASS reset: short password rejected
- PASS reset: reusing the old password is explained
- PASS reset: updateUser succeeds
- PASS reset: ends on the login page
- PASS reset: login page confirms
- PASS reset: user is really signed out afterwards
- PASS reset: session on the other device is ended
- PASS reset: old password no longer works
- PASS reset: new password works
- PASS reset: a normal signed-in session gets NO reset form
- PASS reset: ...form stays hidden
- PASS reset: a made-up code is refused even when signed in
- PASS reset: ...form stays hidden with made-up code
- PASS reset: used link is refused
- PASS reset: link opened on another device explains what to do
- PASS reset: optional token_hash link works on another device

**customer**

- PASS customer: empty history message
- PASS customer: homepage enquiry saved while signed in
- PASS customer: enquiry is linked to the account
- PASS customer: dashboard shows the real enquiry reference
- PASS customer: dashboard shows the requirement
- PASS customer: another customer's enquiry is not shown
- PASS customer: no admin link
- PASS profile: save succeeds
- PASS profile: change stored in the database
- PASS profile: reloads with new values
- PASS profile: bad phone rejected
- PASS password change: wrong current password refused
- PASS password change: succeeds with current password
- PASS browser console attack: self-promotion refused
- PASS browser console attack: only own profile and no other enquiries readable
- PASS browser console attack: cannot edit others or run admin_overview
- PASS admin: customer is shown 'Administrators only'
- PASS admin: no private data in the page for a customer
- PASS session: account switched in another tab refreshes this tab

**admin**

- PASS admin: login leads to the admin dashboard
- PASS admin: overview customer count matches database
- PASS admin: sees all enquiries
- PASS admin: HTML in customer input is shown as text
- PASS admin: status change reports success
- PASS admin: status stored and history written
- PASS admin: marks a contact message handled
- PASS admin: handled flag stored
- PASS admin: customer list loads
- PASS admin: script injection in a name does not run
- PASS admin: adds a service
- PASS admin: duplicate slug explained
- PASS admin: publishes a service
- PASS admin: deletes a service
- PASS admin: external image address refused by the form
- PASS admin: adds a portfolio project
- PASS admin: audit log lists changes
- PASS admin: 'Your enquiries' shows only the admin's own
- PASS admin: admin link shown on account page
- PASS admin: removing the role removes access on next load

**homepage**

- PASS homepage: 8-character message asked to be longer (database needs 10)
- PASS homepage: guest enquiry saved with a reference
- PASS homepage: database unreachable still hands off to WhatsApp
- PASS homepage: rate limit is explained
- PASS homepage: works when the Supabase library cannot load
- PASS homepage: ...without claiming the enquiry was saved
- PASS homepage: WhatsApp number 9324355955 kept
- PASS library unavailable: auth/login.html shows a visible warning
- PASS library unavailable: auth/signup.html shows a visible warning
- PASS library unavailable: auth/forgot-password.html shows a visible warning
- PASS library unavailable: auth/reset-password.html shows a visible warning
- PASS library unavailable: account/index.html shows a visible warning
- PASS library unavailable: admin/index.html shows a visible warning

**layout**

- PASS mobile 390px: no sideways scroll on account/index.html
- PASS mobile 390px: no sideways scroll on admin/index.html
- PASS mobile 390px: no sideways scroll on auth/login.html
- PASS mobile 390px: no sideways scroll on auth/signup.html
- PASS mobile 390px: no sideways scroll on auth/forgot-password.html
- PASS mobile 390px: no sideways scroll on auth/reset-password.html
- PASS no uncaught JavaScript errors on any page

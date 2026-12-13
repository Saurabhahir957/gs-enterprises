> **Update:** the authentication package was repaired after the notes below were written. Current test status is in `TEST_REPORT.md`; the stub tests mentioned below have been replaced.

# GS Enterprises: progress

Last updated: 13 December 2026.

## Status at a glance
| Area | Status | Evidence |
|---|---|---|
| Public website (homepage, services, 3D showroom, branding, WhatsApp 9324355955) | Preserved | Homepage suite 25/25; redesign suite 50/50; maths 14/14 |
| Supabase project and database schema | Built and applied | 4 migrations applied; RLS checks passed (live project) |
| Row-level security | Built and tested in the database | 23 checks as guest, customer and admin; rolled back |
| Signup, email verification, login, logout | Built | Interface tests with stub client (47/47). **Not tested against live Supabase.** |
| Forgot password and reset | Built | Interface tests with stub only |
| Customer dashboard: profile, password change, enquiry history | Built | Interface tests with stub only |
| Admin dashboard: overview, enquiries, contacts, customers, services, portfolio, audit log | Built | Interface tests with stub only; admin role enforced by RLS in the database |
| Protected admin route and access-denied page | Built | Interface test: customer denied, admin allowed (stub) |
| Homepage enquiry saved to Supabase, WhatsApp hand-off kept | Built | Interface tests with stub; fallback when Supabase is offline verified |
| GitHub integration and GitHub Actions deployment | **Not done** | GitHub is not connected to this session |
| Supabase Storage (uploads) | Not built | Not needed for current features |
| Saved project preferences | Not built | No table exists yet |
| Edge Functions (IP rate limits, CAPTCHA) | Not built | Current limits are per email, phone and account |
| Email delivery (SMTP) | Owner action | Needs SMTP credentials in the Supabase dashboard |

## What changed in this session
- **Database:** `enquiry_email_optional` migration allows an enquiry with an email **or** a phone number. Rate limits extended to phone numbers.
- **Config:** `js/supabase-config.js` (public URL and publishable key only).
- **Client and helpers:** `js/gs-auth.js` (client setup, friendly error messages, safe redirects, enquiry saving) and `js/gs-guard.js` (page guard, role check, 30-minute idle logout).
- **Pages:** `auth/login.html`, `auth/signup.html`, `auth/forgot-password.html`, `auth/reset-password.html`, `account/index.html`, `admin/index.html`.
- **Styles:** `css/auth.css`, matching the homepage palette, with a global `[hidden]` rule.
- **Homepage:** an optional email field, an ACCOUNT link in the menu, and the enquiry form saves to Supabase before opening WhatsApp. The WhatsApp number and all existing contact links are unchanged.
- **Tests:** `tests/test_auth_ui.py` (47 interface checks with a stub client). `tests/run_tests.py` page-link check corrected for direct `.html` links.

## Bugs found and fixed during testing
1. The reset-password form was visible without a recovery session (a CSS rule overrode the `hidden` attribute). Fixed with a global `[hidden]` rule.
2. The enquiry rate-limit message was replaced by a generic message. Fixed by checking the specific message first.
3. The admin overview counts did not load in the test stub. Test-only fault: the stub read the role from the wrong place. Fixed in the test.
4. The homepage link check flagged direct `.html` links as missing. Test-only fault. Fixed in the test.

## Open items
**Owner actions**
- Confirm the production domain and replace `YOUR-DOMAIN` placeholders.
- Set Supabase Auth: email confirmation, Site URL, redirect URLs, SMTP provider.
- Create the first administrator (SQL in `SUPABASE_SETUP.md`).
- Confirm the business address (for maps and the LocalBusiness data).
- Supply real project photos, reviews and certifications. None have been invented.
- Review the draft legal pages with an adviser before launch.

**Testing still required on the live site**
- Real signup, verification and reset emails.
- Real login and session persistence.
- Admin dashboard with live data.
- WhatsApp hand-off on Android and iPhone.
- Layouts on real Android phones.

**Development**
- GitHub connection and GitHub Actions workflow.
- Edge Function for IP-based abuse protection (or a CAPTCHA).
- Saved project preferences table and UI.
- Customer-facing status timeline.
- Friendly message for invalid emails at the database level.
- Website content editing from the admin dashboard, if wanted.

## Known risks
- The browser client is a public key. Its safety depends entirely on the RLS policies, which have been tested in the database but should be reviewed by a qualified person before launch.
- Rate limits can be bypassed by using many email addresses or phone numbers.
- The 3D showroom is stylised, not photorealistic, and was tested only in its fallback path in a browser (the Three.js CDN is not reachable from the build environment).

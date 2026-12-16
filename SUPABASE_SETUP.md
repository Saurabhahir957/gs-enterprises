# GS Enterprises: Supabase setup, authentication and admin guide

## Project
- Name: GS Enterprises
- Project ID: `luihqfalsvpvrqonizgx`
- Region: `ap-south-1` (Mumbai)
- Public URL used by the site: `https://luihqfalsvpvrqonizgx.supabase.co`
- The old paused project (`bkpsrauqlgqwbznyuimf`) is not used by this site.

The browser uses only the **publishable key** (`sb_publishable_...`), kept in `js/supabase-config.js`. It is safe to publish because every table is protected by row-level security (RLS). The **service-role key and database password must never be added to any file in this package.**

## Database migrations (`supabase/migrations/`)
Apply in order. Earlier notes say the first three are applied to project `luihqfalsvpvrqonizgx`; this could not be checked. **The fourth is new and is not applied yet:** paste it into the SQL editor and run it.

| File | Purpose |
|---|---|
| `20261213000000_core_schema.sql` | Tables, triggers, submission functions, admin overview, RLS policies |
| `20261213000100_harden_functions.sql` | Search-path and execute-permission fixes |
| `20261213000200_enquiry_email_optional.sql` | Enquiries need an email **or** a phone number |
| `20261214000000_signup_phone.sql` | **New.** Saves the phone number given at sign-up |

For a new project, run all four in order. After that, run `tests/live_rls_check.sql` in the SQL editor: every row should say PASS. It rolls back its own test data.

## Authentication settings (Supabase dashboard, owner action)
These settings cannot be changed from the site files. Set them in **Authentication**:

Email links must be opened in the **same browser** that requested them (Supabase PKCE flow). On another device, sign-up still verifies the email and the page asks the user to log in; password reset asks them to request a new link there. To make links work on any device, change the two email templates (optional):
- Confirm signup: `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email">Confirm your email</a>`
- Reset password: `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery">Reset your password</a>`


1. **Providers → Email:** enabled.
2. **Confirm email:** on. New accounts must verify their email before logging in.
3. **URL configuration → Site URL:** your production address, for example `https://YOUR-DOMAIN/`.
4. **URL configuration → Redirect URLs:** add every address the pages use, for example:
   - `https://YOUR-DOMAIN/auth/login.html`
   - `https://YOUR-DOMAIN/auth/reset-password.html`
   - `http://localhost:8000/auth/login.html` and `http://localhost:8000/auth/reset-password.html` (local testing only; remove before launch if not needed)
   
   Redirects to any address not in this list are refused by Supabase. This protects against sign-in links being sent somewhere unexpected.
5. **Emails → SMTP settings:** configure a custom SMTP provider (you supply the credentials in the Supabase dashboard; they are not stored in this package). Supabase's built-in email is rate-limited and intended for testing only.
6. **Email templates:** review the verification and password-reset templates, and set the sender name to GS Enterprises.
7. **Password policy:** minimum 8 characters (the site also checks this).
8. **Session:** the site logs users out after 30 minutes without activity (set in `js/gs-guard.js`). Supabase's own session lifetime is in the project's Auth settings; keep the default or shorten it.

## Creating the first admin (manual, one time)
The API cannot grant admin rights. This is by design.

1. The future administrator creates an account on the site (`auth/signup.html`) and verifies their email.
2. In the Supabase dashboard, open **Authentication → Users** and copy the user's **UID**.
3. Open **SQL Editor** and run, with the real UID:
   ```sql
   update public.profiles set role = 'admin' where id = '<user-uuid>';
   ```
4. The user logs in and opens `admin/index.html`.

To remove admin rights, run the same statement with `role = 'customer'`. Keep the number of admins small.

## Pages
| Page | Who | What |
|---|---|---|
| `auth/signup.html` | Visitors | Create account, verify email |
| `auth/login.html` | Visitors | Log in (redirects after success; only to account or admin pages) |
| `auth/forgot-password.html` | Visitors | Sends a reset link. Same message whether or not the account exists. |
| `auth/reset-password.html` | Users with a reset link | Choose a new password |
| `account/index.html` | Logged-in customers | Profile (name, phone), change password (requires the current password), own enquiry history |
| `admin/index.html` | Administrators only | Overview counts, enquiries (status updates), contact messages, customers (read only), services, portfolio, audit log |

Public enquiries from the homepage are saved through the `submit_enquiry` function and then hand off to WhatsApp. If Supabase cannot load, the enquiry still reaches WhatsApp.

## Security model
- **Row-level security on every table.** Visitors read only published services and portfolio projects. Customers read only their own profile and enquiries. Administrators read and update the data they manage.
- **Role protection:** customers cannot change their own role. This is enforced twice: column permissions and a database trigger.
- **Submissions:** enquiries and contact messages go through validated functions with length and format checks.
- **Rate limits (database):** 5 enquiries per email per hour, 5 per phone per hour, 10 per signed-in customer per hour; 5 contact messages per email per hour.
- **Audit log:** changes to services, portfolio projects and enquiry status are recorded with the administrator's ID. Customers cannot read it.
- **Admin pages:** the page check is for display only. Every data request is still limited by RLS.
- **Image paths:** the admin portfolio form accepts only files in the site's `images/` folder, to stop hotlinking.
- **Redirects:** login only redirects to pages under `account/` or `admin/`, which blocks redirects to other sites.

## Testing status
See `TEST_REPORT.md`. Nothing has been tested against the live Supabase project.

## Known limitations
- Rate limits are per email, per phone and per account. Someone using many addresses can still send many enquiries. An IP-based limit or CAPTCHA needs an Edge Function or a verification service, and is not included.
- Invalid email addresses sent directly to the database return a raw database message. The website form checks the address first, so visitors should not see this.
- "Saved project preferences" (from the brief) is not built: there is no table for it yet.
- Image upload to Supabase Storage is not included.
- The enquiry history shows status and dates. The full status timeline is recorded in `enquiry_status_history` but is not yet shown to customers.
- Website content (text and images) is still edited in the site files, not from the admin dashboard.
- The current-password check on the account page is enforced by the page, not the server. Consider Supabase's secure password change option.
- Browser pages load `@supabase/supabase-js@2.120.1` from jsDelivr with a fixed SHA-384 Subresource Integrity hash. Keep the version and hash synchronized when upgrading.
- This is not a full security audit. Have the RLS policies reviewed by a qualified person before taking payments or storing sensitive documents.

## GitHub and deployment
GitHub is not yet connected to this session, so this package is delivered as a ZIP.

1. Unzip the file.
2. Upload the contents of `gs-enterprises-website/` to the repository, keeping the folder structure.
3. In the repository settings, enable GitHub Pages from the branch that contains `index.html`.
4. Replace the `YOUR-DOMAIN` placeholders in the sitemap, canonical links and robots file with the real domain.
5. Complete the Supabase authentication settings above, including the redirect URLs for your real domain.
6. Create the first admin.
7. Test the full flow on the live domain: sign up, verify email, log in, reset password, submit an enquiry, and open the admin dashboard with an admin account.

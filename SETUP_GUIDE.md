# G S ENTERPRISES — Owner and deployment setup

The public website is hosted on GitHub Pages:
https://saurabhahir957.github.io/gs-enterprises/

## 1. Current architecture

- GitHub Pages hosts the static frontend.
- Supabase is used for authentication and database-backed customer enquiries.
- The repository contains signup, email verification, login, password recovery, customer account and admin interfaces.
- The browser configuration in `js/supabase-config.js` contains only the public project URL and publishable key. Never add a service-role key, database password, SMTP password or other secret to frontend files or GitHub.

The frontend and test suite do not prove that the live Supabase project is fully configured. Use `TEST_REPORT.md` and `SUPABASE_SETUP.md` for the exact live verification steps.

## 2. Supabase owner actions

In the Supabase dashboard, verify all of the following before relying on customer accounts:

1. The project URL matches `js/supabase-config.js`.
2. Email/password sign-in and sign-up settings are configured as intended.
3. Email confirmation is enabled if required by the business.
4. The Site URL and allowed redirect URLs include the GitHub Pages project path, including the auth callback page used by this site.
5. A production SMTP provider is configured and verification/reset emails are delivered reliably. Do not assume the default email service is production-ready.
6. Every migration in `supabase/migrations/` has been reviewed and applied to the production database in the intended order.
7. Row Level Security is enabled on all customer and enquiry tables, and the policies/functions are checked against the current schema.
8. The first administrator is provisioned using the reviewed SQL instructions in `SUPABASE_SETUP.md`. Never make an account an administrator from browser-side code.
9. Run the live RLS and account-flow checklist in `TEST_REPORT.md`.

Do not share passwords, service-role keys, recovery codes or SMTP credentials in chat or commit them to the repository.

## 3. Legal pages

The following pages are drafts and must remain visibly marked as drafts until the owner and a qualified Indian legal adviser review them:

- `privacy-policy.html`
- `terms.html`
- `cookie-policy.html`
- `disclaimer.html`
- `refund-cancellation.html`
- `delivery-installation.html`

Check that each policy accurately describes the actual production configuration, including Supabase data handling, email delivery, browser storage, third-party assets, enquiry retention and customer rights. Do not remove the draft notices or publish legal assurances until reviewed. Do not add the private business registration address to public pages.

## 4. Google Search Console

1. Add the GitHub Pages URL-prefix property: `https://saurabhahir957.github.io/gs-enterprises/`.
2. Use the verification method Google provides.
3. Submit `https://saurabhahir957.github.io/gs-enterprises/sitemap.xml`.
4. Review indexing and page-experience reports after Google has crawled the site.

The sitemap and canonical URLs currently use the plural repository path `gs-enterprises`. Keep that exact path consistent unless the GitHub Pages project URL is deliberately changed.

## 5. Google Business Profile and reviews

Use the actual verified Google Business Profile link for a review button. Do not invent a profile URL, star rating, review count or testimonial. Live Google review display would require a supported Google API integration and secure server-side handling of credentials. A normal link to the genuine profile is the simpler option.

## 6. Analytics and advertising

No analytics measurement ID has been supplied. Do not add Google Analytics, Meta Pixel or advertising trackers without updating the privacy/cookie disclosures and implementing any consent controls required after legal review.

## 7. Images and portfolio

Current gallery imagery includes concept renders. Replace these with real completed-project photographs only when supplied by the business and cleared for publication. Do not label concept imagery as completed customer work or add invented testimonials/certifications.

## 8. Pre-release checks

- [ ] Confirm GitHub Pages deployment completed successfully.
- [ ] Open the homepage and all URLs listed in `sitemap.xml`.
- [ ] Test mobile navigation and forms on a real Android device.
- [ ] Test WhatsApp hand-off to the business number.
- [ ] Test signup, verification, login, logout and password reset with live Supabase.
- [ ] Verify customers can access only their own account/enquiries.
- [ ] Verify a normal customer cannot access admin data or actions.
- [ ] Test the 3D configurator and the separate showroom; check fallback when WebGL/CDN is unavailable.
- [ ] Check all legal pages remain marked as drafts until approved.
- [ ] Recheck canonical URL, sitemap and robots rules after any domain/path change.

## 9. Known platform limitations

GitHub Pages does not provide server-side execution or configurable response security headers. Supabase handles backend data/authentication. Browser-side validation and hidden links are not security controls; enforce permissions and validation in the backend and database. A static frontend cannot safely hold private API keys.

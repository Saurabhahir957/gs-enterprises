# CHANGELOG

## Authentication repair

Fixed:
- "Temporarily unavailable" and session error messages on the account pages were never visible (CSS).
- The reset-password page showed its form to any signed-in browser, skipping the current-password check.
- After a password reset the user stayed signed in, although the message asked them to log in.
- Verification links had no success, expired or other-device handling; added, with "resend verification email".
- The phone number typed at sign-up was discarded (needs new migration `20261214000000_signup_phone.sql`).
- An admin's "Your enquiries" list showed every customer's enquiries.
- Homepage: a 5 to 9 character requirement, or a database outage, showed an error and did not open WhatsApp. The minimum is now 10, matching the database, and only deliberate refusals (rate limit, no contact details) stop WhatsApp.
- Logout could leave the session stored if the server was unreachable.
- The 30-minute idle limit was per tab and reset when the browser was reopened.
- A revoked session was still accepted by the page guard until it expired.

Also: loading messages, account-switch and Back-button protection, neutral sign-up message, password change signs out other devices, admin wording for services and portfolio.

Tests: `tests/test_auth_ui.py` (stub that had no database) replaced by `tests/test_browser.py`; added `tests/test_rls.py` and `tests/live_rls_check.sql`.

## Redesign pass (this session)

### Homepage (`index.html`)
- Added a Services section with seven cards linking to a page per service. Card text is the same as before.
- Added "How a project works": four steps (enquiry, measure and design, custom quotation, build and fit). These steps are drafted from the About text and need owner confirmation.
- Added an FAQ with three questions. Every answer repeats a statement already on the site.
- Added a call-to-action band with WhatsApp, call and enquiry buttons.
- Added SERVICES to the navigation.
- Added LocalBusiness structured data. It uses only verified details: name, phone, owner, and the services offered. It has no ratings, reviews or address.
- Before/after studio: now compares two website photos (`images/tv.jpg`, `images/tv2.jpg`). Both are concept renders, and the caption says so. The old sketch controls were removed because they no longer applied.
- Enquiry form: service list now includes the seven services. Added a status message when WhatsApp opens.
- Accessibility: visible focus outlines, reduced-motion support, labelled before/after slider.

### Service pages (`services/`)
- `services/index.html` overview and seven pages: living rooms, bedrooms, TV units, modular kitchens, wardrobes, office interiors, dining spaces.
- Each page has a unique title, description, canonical URL, Open Graph tags, Service and FAQ structured data, a concept-render photo labelled as such, what is included, the process steps, FAQs and WhatsApp, call and enquiry buttons.

### SEO
- `sitemap.xml` lists the services overview and all seven service pages.
- Canonical URLs use the placeholder `YOUR-DOMAIN`; replace it before publishing.

### Tests
- `tests/test_redesign.py`: 50 checks, all passing. Covers structured data, unique titles, WhatsApp links, console errors, images and internal links on every page.
- `tests/run_tests.py`: 25 checks, all passing. The navigation check was updated to allow a page link.
- `tests/test_tour_math.js`: 14 checks, all passing.

### Not done (needs owner input)
- Genuine project photos for the portfolio and the before/after comparison.
- Customer reviews and testimonials. None were provided, so none were added.
- Certifications and achievements. None were provided.
- Business address for LocalBusiness data and Google Maps.
- A portfolio page with project categories. It needs real projects to show.
- Full visual redesign beyond these sections. The current look is kept.

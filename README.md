# G S ENTERPRISES — Website

Static website for G S ENTERPRISES, a custom furniture and interior design studio led by Mr. Santosh Yadav. It is designed to be hosted on GitHub Pages with no server.

## What is in this package

| Path | Purpose |
|---|---|
| `index.html` | The whole single-page site: showroom, furniture collection, project gallery, 3D configurator, room design studio, project builder, about, contact form, footer. |
| `images/` | 20 concept images extracted from the original page. They were previously embedded as base64 text, which made the page 2 MB. |
| `404.html` | Custom "page not found" page (served by GitHub Pages for unknown URLs). |
| `privacy-policy.html`, `terms.html`, `cookie-policy.html` | Legal page **drafts**. They must be reviewed by a qualified adviser before publication (see SETUP_GUIDE.md). |
| `robots.txt`, `sitemap.xml` | Search engine crawl rules and sitemap. Contain the placeholder `YOUR-DOMAIN`. |
| `.nojekyll` | Tells GitHub Pages to serve files as-is. |
| `tests/run_tests.py` | Browser test suite (Playwright + Chrome). |
| `README.md`, `PROGRESS.md`, `SETUP_GUIDE.md`, `DEPLOYMENT_GUIDE.md`, `TEST_REPORT.md` | Documentation. |
| `ENVIRONMENT_VARIABLES.example` | Placeholder list for future backend credentials. The static site does not read these. |

## How enquiries work today

The site has no database and no server. The contact form and project builder check the input in the browser, then open WhatsApp with the message prefilled to the owner's number, 9324355955. The owner receives the enquiry in WhatsApp. Photos are attached in the WhatsApp chat, not uploaded to the site.

## Feature status against the requested list

Status key: **Done** = built and tested in this package. **Partial** = some of it is built, the rest needs setup or a backend. **Not built** = needs a backend, a credential or information that was not provided, so it has not been faked.

| # | Requested feature | Status | Notes |
|---|---|---|---|
| 1 | Premium responsive UI/UX | Done | Existing design kept. No horizontal overflow at 390 px. |
| 2 | Secure login and signup | Not built | Needs a backend with authentication (for example Supabase Auth). GitHub Pages cannot hold secrets or sessions. |
| 3 | Customer profiles | Not built | Depends on item 2. |
| 4 | Admin dashboard | Not built | Depends on items 2 and 10. |
| 5 | Password reset and email verification | Not built | Provided by the authentication backend once configured. |
| 6 | Google Reviews integration | Not built | Needs a Google Places API key and a server-side proxy, so the key stays off the page. |
| 7 | Genuine customer ratings | Not built | Needs verified review storage. No review data was provided, and none has been invented. |
| 8 | Google Maps integration | Not built | Needs the business address, which was not provided. |
| 9 | WhatsApp integration | Done | Uses 9324355955 (country code 91). Tested. |
| 10 | Customer enquiry management | Partial | Enquiries go to WhatsApp. A stored enquiry log needs a backend. |
| 11 | Contact forms | Done | Client-side validation for name, phone and requirement. Tested. |
| 12 | Service gallery and testimonials | Partial | The gallery exists, using concept renders. No testimonials are shown because no real ones were provided. |
| 13 | Copyright protection | Partial | Copyright notice in the footer and terms. Right-click blocking was not added because it does not protect content and annoys users. |
| 14 | Privacy Policy | Partial | Draft page written. Needs owner details and legal review. |
| 15 | Terms and Conditions | Partial | Draft page written. Needs owner details and legal review. |
| 16 | Cookie Policy | Partial | Draft page written. Accurate for the current site (no cookies or analytics set by the site). |
| 17 | SEO optimisation | Partial | Meta description, robots, canonical and Open Graph tags added. Structured data not added (needs address). |
| 18 | Sitemap.xml and robots.txt | Done (with placeholder) | Replace `YOUR-DOMAIN` before submitting. |
| 19 | Google Analytics readiness | Not built | No measurement ID was provided. Steps are in SETUP_GUIDE.md. |
| 20 | Google Search Console readiness | Partial | Sitemap is ready. The verification token must come from Search Console. |
| 21 | CAPTCHA and spam protection | Not built | A static site has no server to verify a CAPTCHA token. The form opens WhatsApp, so it has no public endpoint to spam. Needed only if a backend is added (see SETUP_GUIDE.md). |
| 22 | Security headers and input validation | Partial | Input validation done in the browser. GitHub Pages cannot set HTTP security headers, so these need a proxy such as Cloudflare (see DEPLOYMENT_GUIDE.md). |
| 23 | Error handling | Partial | Custom 404. Fixed a bug where a missing 3D library stopped all other scripts; the page now shows a fallback message. |
| 24 | Performance optimisation | Partial | Page size reduced from 2,066,884 bytes to 46,740 bytes by moving images to files. Images load lazily. |
| 25 | Custom 404 page | Done | `404.html`. Tested. |
| 26 | Mobile-first design | Done | Existing layout, checked at 390 px. |
| 27 | Accessibility improvements | Partial | Form labels and menu state added. No automated accessibility audit has been run. |
| 28 | Backup and recovery documentation | Done | See DEPLOYMENT_GUIDE.md. |

## Bugs fixed in this package

1. **Whole script stopped if the 3D library failed to load.** The configurator called the 3D library at top level, so a blocked or offline CDN stopped the contact form, project builder and room studio from working. The 3D code now runs only when the library loads, and otherwise shows a notice.
2. **"Compare" limit message never appeared.** The fourth design selected returned without showing the message, because the `alert` was referenced but not called.
3. **Menu button had no state for screen readers.** It now sets `aria-expanded`.
4. **Form fields relied on placeholder text as labels.** Each field now has an accessible label.

## What the owner must still provide

See SETUP_GUIDE.md for the full list: domain, business address and email, legal review, analytics ID, Search Console token, and (for items 2–8) a backend and Google credentials.

## 3D virtual showroom (tour.html)

`tour.html` is a walkable 3D showroom built with Three.js (r128, loaded from cdnjs like the rest of the site). The 2D website stays the main experience; the 3D tour is an extra page linked from the home page.

- **Walk:** WASD or arrow keys on desktop (click the screen to enable mouse-look with pointer lock). Shift to sprint. Collision with walls, desks and service displays; the player slides along walls.
- **Mobile:** virtual joystick bottom-left, drag the screen to look, and tap markers to teleport.
- **Clickable:** logo (home page), reception (owner name, phone, WhatsApp), quotation desk (enquiry), WhatsApp panel, project gallery, and each of the seven service displays (same wording as the 2D site cards).
- **Teleport:** floor markers and the "Rooms" menu move the visitor smoothly to each area. "Guided tour" moves through all rooms in turn.
- **Quality:** Low, Medium or High, chosen on the loader and remembered on the device. Changing it takes effect on the next visit.
- **Fallback:** if three.js or WebGL is unavailable, the page shows a notice and links to the 2D site.

Files: `js/tour-math.js` (movement and collision maths), `js/tour-scene.js` (the procedural showroom), `tour.html` (controls, HUD and panels), `tests/test_tour_math.js`.

Not included: background music (no licensed or owner-supplied audio was provided, so none was added) and imported GLB furniture models (the showroom is built from simple procedural shapes). Both can be added later.

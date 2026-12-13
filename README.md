# G S ENTERPRISES — Website

Responsive static website for G S ENTERPRISES, hosted on GitHub Pages at:
https://saurabhahir957.github.io/gs-enterprises/

## Main features

- Premium responsive homepage, service pages and concept gallery.
- Three.js 3D configurator and separate walkable 3D showroom.
- Room design studio and project enquiry builder.
- WhatsApp enquiry hand-off to +91 9324355955.
- Supabase-backed customer signup, email verification, login, password reset, customer account and enquiry history.
- Admin dashboard and role-based access enforced through Supabase Row Level Security (RLS).
- SEO metadata, LocalBusiness structured data, sitemap, robots rules and custom 404 page.

## Important architecture notes

GitHub Pages serves the frontend only. Supabase provides authentication and database services. The browser config in `js/supabase-config.js` contains the public Supabase URL and publishable key; these are intended for browser use and are not service-role credentials. Never put a service-role key, database password or other server secret in this repository.

The customer and admin interfaces are implemented, but live authentication, email delivery, current production database migrations, admin provisioning and real-device flows must be verified using the checklist in `TEST_REPORT.md` and `SUPABASE_SETUP.md`. Automated interface tests use a simulated Supabase client/backend and are not proof that live account flows work.

## Key files

| Path | Purpose |
|---|---|
| `index.html` | Main website, configurator, studio and enquiry builder |
| `tour.html` | Walkable 3D showroom |
| `services/` | Service landing and detail pages |
| `areas/` | Local service-area pages |
| `auth/` | Signup, login and password recovery |
| `account/` | Customer account and enquiry history |
| `admin/` | Protected administration interface |
| `js/supabase-config.js` | Public Supabase browser configuration |
| `js/gs-auth.js`, `js/gs-guard.js` | Authentication helpers and route guard |
| `supabase/migrations/` | Database schema and RLS migrations |
| `tests/` | Browser, database and showroom tests |
| `robots.txt`, `sitemap.xml` | Search-engine crawl guidance and canonical page list |

## Enquiries and data

The homepage enquiry form can save a submitted enquiry to Supabase and then offer a WhatsApp hand-off. Signed-in customers can view their own enquiry history. Access to customer records and admin functions must be enforced by database RLS policies; frontend visibility checks alone are not a security boundary.

Room selections and locally selected reference photos are not automatically uploaded as image files. The 3D configurator is a visual planning aid; final dimensions and specifications require site measurement and written quotation.

## Content and trust

The gallery contains concept renders, not verified completed customer projects. Do not add fabricated reviews, ratings, certifications, project claims or guarantees. Replace concept images with genuine completed-work photos only when the business supplies them and confirms permission to publish.

The legal pages are drafts and visibly marked for owner/legal-adviser review. Keep those notices until the content has been checked and approved. The business registration address is intentionally not published.

## SEO and deployment

The canonical site URL is the GitHub Pages project URL above. The sitemap lists the homepage, showroom, services, legal pages and service-area pages. The `Disallow` rules in `robots.txt` exclude the account/admin/auth paths from crawler indexing; they do not provide access control. Authentication and RLS must enforce access.

After any change, check the published homepage, every sitemap URL, mobile navigation, WhatsApp hand-off, the 3D configurator and showroom fallback. See `TEST_REPORT.md`, `PROGRESS.md`, `SUPABASE_SETUP.md` and `DEPLOYMENT_GUIDE.md` for current status and owner actions.

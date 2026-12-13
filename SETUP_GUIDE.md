# SETUP_GUIDE.md

This guide covers the steps the owner or a developer must complete after receiving this package. Items marked **Required** should be done before the site goes live.

## 1. Required: set the live address

The site uses the placeholder `YOUR-DOMAIN` in three places. Replace it with the real address, for example `https://yourname.github.io/gs-enterprises/` or your custom domain.

1. `index.html`: the `<link rel="canonical">` and `<meta property="og:url">` tags (search for `YOUR-DOMAIN`).
2. `robots.txt`: the `Sitemap:` line.
3. `sitemap.xml`: every `<loc>` entry.

A quick search and replace in any text editor is enough. Use the same address everywhere.

## 2. Required: complete the legal pages

Open `privacy-policy.html`, `terms.html` and `cookie-policy.html`. Each has a yellow-brown "Draft for owner review" box at the top. Before publishing:

1. Replace every highlighted placeholder: `[DATE]`, `[EMAIL]`, `[REGISTERED ADDRESS]`, `[JURISDICTION CITY]`, `[ADVISER TO CONFIRM]`.
2. Remove the draft box.
3. Have a qualified legal adviser review them. The privacy policy should be checked against the Digital Personal Data Protection Act, 2023 (India), and the terms against the law that applies to the business.
4. If analytics or advertising is added later, update the cookie policy first.

## 3. Required: confirm the business details

The site currently shows the phone number 9324355955 and the owner's name. WhatsApp links use country code 91 (`919324355955`). If the WhatsApp number differs from the phone number, edit the `WA` constant near the start of the script in `index.html`.

## 4. Optional: Google Analytics 4

The site does not include analytics code, and no measurement ID was provided. To add it:

1. Create a GA4 property at analytics.google.com and copy the measurement ID (format `G-XXXXXXXXXX`).
2. Add the standard gtag snippet in `<head>` of `index.html`, with your ID.
3. Update `cookie-policy.html` to name Google Analytics as a non-essential cookie, and add a consent prompt if your legal adviser requires one.

Do not add the ID until the cookie policy is updated.

## 5. Optional: Google Search Console

1. Go to search.google.com/search-console and add the property (URL prefix method is simplest).
2. Choose the HTML tag verification method and copy the `content` value it gives you.
3. Add the `<meta name="google-site-verification" content="...">` tag inside `<head>` of `index.html`.
4. Verify, then submit `sitemap.xml` under Sitemaps.

## 6. Optional: Google Business Profile (for reviews and maps)

Google reviews and ratings shown on the site need either a live Google Business Profile or a Places API key. The owner should:

1. Create or claim a Google Business Profile with the business address and hours. Reviews are collected there, not on this site.
2. Share the profile link. A "Read our Google reviews" button can link to it without any API. This is the simplest and most reliable option and is not yet added.

To show live review text or star ratings on the site, a developer must:

1. Create a Google Cloud project, enable the Places API and create an API key restricted to your domain.
2. Build a small server-side function that calls the Places API and returns the data, so the key is never placed in `index.html`.
3. Note that the Places API returns only a limited number of reviews per request. Show them as "latest reviews" with a link to the full list.

## 7. Optional: Google Maps

To show a map, the business address is needed. Once supplied, a Maps embed iframe can be added to the Contact section. A Google Maps API key is not required for a basic embed link, but read Google's current terms before using one.

## 8. Backend (required only for login, admin, enquiry storage, CAPTCHA)

GitHub Pages serves static files only. For login, password reset, email verification, customer profiles, an admin dashboard, stored enquiries and CAPTCHA verification, a backend is needed. The suggested free-tier option is Supabase.

1. Create a Supabase project at supabase.com.
2. Use Supabase Auth for signup, login, email verification and password reset. Configure the email templates with the business name.
3. Create tables for profiles and enquiries, and turn on Row Level Security on each table before adding any data.
4. Put any API key that is not public in a server-side function (Supabase Edge Function), never in the page.
5. Add Cloudflare Turnstile (free CAPTCHA) to the contact form and verify the token in the Edge Function before storing the enquiry.
6. Store all keys in the hosting environment, as listed in `ENVIRONMENT_VARIABLES.example`.

No backend code is included in this package. Items 2–5, 10 and 21 have not been built.

## 9. Images

The 20 images in `images/` are concept renders, not completed work. Replace them with real photographs of finished projects where possible. Keep the same file names, or update the `IMG` map in `index.html`, which maps each name to its file. Compress photos to around 200 KB each, for example with squoosh.app, to keep the page fast.

## 10. Owner checklist before going live

- [ ] `YOUR-DOMAIN` replaced everywhere
- [ ] Legal pages completed and reviewed
- [ ] Draft boxes removed from the legal pages
- [ ] WhatsApp number tested: tap WHATSAPP on a phone and confirm the message arrives
- [ ] Contact form tested with a real enquiry
- [ ] 3D configurator checked on a phone and a desktop
- [ ] Search Console verified and sitemap submitted

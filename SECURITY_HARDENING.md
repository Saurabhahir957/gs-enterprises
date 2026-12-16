# Security hardening deployment notes

## Changes in this branch
- Supabase JS browser SDK is pinned to 2.120.1 and protected with a verified SHA-384 SRI hash.
- Three.js r128 legacy script is pinned and protected with a verified SHA-384 SRI hash.
- The Three.js ES module import map in the homepage is already pinned to 0.169.0.
- No production database migrations or credential changes are included.

## HTTP response headers
GitHub Pages does not provide a supported way to configure arbitrary response headers. A `_headers` file is not applied by GitHub Pages. The current `github.io` hosting response is controlled by GitHub's CDN, so repository changes cannot set CSP, X-Frame-Options, nosniff, Referrer-Policy, or Permissions-Policy.

The optional `security/cloudflare-worker.js` is a starting template for a future Cloudflare-proxied custom domain. It is NOT deployed by this repository. The CSP is initially Report-Only because the site has inline scripts/styles, Supabase connections, Google Fonts and a Sketchfab iframe. Review browser CSP reports/console on every page before changing it to enforced CSP. Do not use this template on the github.io hostname.

## Supabase project verification
The website config points at project ref `luihqfalsvpvrqonizgx`. The connected Supabase integration did not grant permission to inspect that project during this audit. Therefore:
- live RLS, grants, functions, triggers, auth settings, and migration drift remain UNVERIFIED;
- do not apply the signup-phone migration or any other migration until the production migration list and schema have been compared;
- do not claim database hardening is complete until Supabase project access is restored and the RLS test suite passes against production using non-destructive checks.

## Remaining architecture limitations
- Per-email/per-phone/per-user limits do not provide IP-based abuse prevention. Add CAPTCHA or an Edge Function with server-side throttling only after reviewing the existing enquiry flow and testing a staged rollout.
- GitHub Pages CORS response headers are platform-controlled. The wildcard CORS response on static assets is not a database authorization control; Supabase authorization must remain enforced by RLS.
- The site still requires periodic review of CDN versions and SRI hashes when dependencies are updated.

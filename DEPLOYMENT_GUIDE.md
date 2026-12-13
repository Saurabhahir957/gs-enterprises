# DEPLOYMENT_GUIDE.md

## 1. Publish on GitHub Pages

1. Create a new public repository on GitHub, for example `gs-enterprises`.
2. Upload the contents of this folder to the root of the repository. The root must contain `index.html`, `404.html`, `.nojekyll`, `robots.txt`, `sitemap.xml`, `images/`, and the legal pages. The `tests/` and documentation files can be included or left out. They are not served as part of the website, but `tests/` will be publicly visible if committed.
3. In the repository, go to **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose `main` and `/ (root)`, then save.
5. Wait one to two minutes. The site address appears on the same page, for example `https://yourname.github.io/gs-enterprises/`.
6. Check that `https://…/index.html`, `https://…/privacy-policy.html` and an unknown path such as `https://…/no-such-page` (which should show the 404 page) all load.

GitHub Pages serves `404.html` automatically for unknown paths.

## 2. Custom domain (optional)

1. Buy a domain from any registrar.
2. In **Settings → Pages → Custom domain**, enter the domain and save. GitHub adds a `CNAME` file for you, or add one manually containing the domain.
3. At the registrar, add DNS records as GitHub's Pages documentation describes (four `A` records for the apex domain, or a `CNAME` for `www`).
4. Tick **Enforce HTTPS** once the certificate is issued.
5. Replace `YOUR-DOMAIN` in the files, as described in SETUP_GUIDE.md, and commit.

## 3. Security headers (needs a proxy)

GitHub Pages does not let you set HTTP headers such as Content-Security-Policy, Strict-Transport-Security, X-Frame-Options or Referrer-Policy. Options:

- **Cloudflare (free plan)**: put the domain on Cloudflare, enable the proxy (orange cloud), then add a Transform Rule or a Worker that adds the headers. HTTPS and HSTS can also be turned on in Cloudflare's SSL settings.
- Without a proxy, the site still works over HTTPS. The headers are missing, so the site does not meet the stricter form of item 22 in the README.

Do not add a Content-Security-Policy `<meta>` tag by guesswork. The page loads scripts from cdnjs and fonts from Google, and a wrong policy can break the site. Test any policy in the browser first.

## 4. Updating the site

1. Edit the files in the repository, or upload replacements through GitHub's web interface.
2. Commit to `main`. GitHub Pages rebuilds automatically.
3. Clear the browser cache or open a private window to see the change.

## 5. Backup and recovery

- **Source of truth**: the GitHub repository. Its history is the backup. Do not delete the repository.
- **Local copy**: keep a copy of this folder, or clone the repository to a second machine, at least once a month.
- **Restore**: if a bad change is published, open the repository's commit history, find the last good commit, and use **Revert** or copy its files back. GitHub Pages republishes within minutes.
- **Images**: keep the original full-resolution photos outside the repository. The repository copies are compressed.
- **Domain and DNS**: keep the registrar login and the GitHub account recovery codes somewhere safe.
- **Legal and business records**: keep the signed versions of the terms and privacy policy with the business records.
- **If a backend is added later**: export the database regularly from the Supabase dashboard (Database → Backups on paid plans, or a scheduled `pg_dump` on the free plan) and store the export offline.

## 6. Monitoring

- Check the live site once a month on a phone and on a desktop: the menu, the contact form, the WhatsApp button, the 3D configurator and a gallery image.
- Check Search Console for crawl errors monthly once it is verified.

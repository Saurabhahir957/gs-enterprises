/**
 * Optional Cloudflare Worker for a future custom domain.
 * GitHub Pages does not support arbitrary response headers.
 * Deploy only after a custom domain is connected to Cloudflare.
 */
const ORIGIN = "https://saurabhahir957.github.io";
const REPOSITORY_PATH = "/gs-enterprises";

export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    const path = incoming.pathname === "/" ? "/" : incoming.pathname;
    const upstream = new URL(REPOSITORY_PATH + path + incoming.search, ORIGIN);
    const upstreamRequest = new Request(upstream, request);
    const response = await fetch(upstreamRequest);
    const headers = new Headers(response.headers);

    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
    headers.set("X-Frame-Options", "DENY");
    headers.set("Content-Security-Policy-Report-Only",
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; " +
      "form-action 'self' https://wa.me; upgrade-insecure-requests; " +
      "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com; " +
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "font-src 'self' https://fonts.gstatic.com data:; " +
      "img-src 'self' data: blob: https:; " +
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co; " +
      "frame-src https://sketchfab.com https://*.sketchfab.com;");
    if (incoming.protocol === "https:") {
      headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }
};

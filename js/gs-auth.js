/* GS Enterprises: Supabase client and auth helpers.
 * Loaded after the supabase-js CDN script and js/supabase-config.js.
 * Security: this file only runs the public client. Access control is enforced by Supabase RLS,
 * not by these checks. Hiding a page here is a usability feature, not a security boundary.
 */
(function () {
  'use strict';

  var CFG = window.GS_SUPABASE || {};
  var client = null;
  var ACTIVITY_KEY = 'gs-last-active';
  var RECOVERY_KEY = 'gs-recovery';
  var IDLE_MINUTES = 30;

  function configured() {
    return !!(CFG.url && CFG.publishableKey && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(CFG.url));
  }

  function sdkLoaded() {
    return !!(window.supabase && typeof window.supabase.createClient === 'function');
  }

  // Same name the library uses by default, set explicitly so signOut() below can always clear it.
  function storageKey() {
    return 'sb-' + new URL(CFG.url).hostname.split('.')[0] + '-auth-token';
  }

  // Returns the shared client, or null when the SDK or configuration is unavailable.
  function getClient() {
    if (client) return client;
    if (!sdkLoaded() || !configured()) return null;
    client = window.supabase.createClient(CFG.url, CFG.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Email links are handled explicitly by completeEmailLink(), so success and failure are both visible.
        detectSessionInUrl: false,
        flowType: 'pkce',
        storageKey: storageKey()
      }
    });
    return client;
  }

  // Turns raw Supabase messages into plain language. Never show raw server text to users.
  function friendly(err) {
    var m = ((err && (err.message || err.msg || err.error_description)) || '').toLowerCase();
    var code = (err && err.code) || '';
    if (m.indexOf('invalid login credentials') >= 0) return 'Email or password is incorrect.';
    if (m.indexOf('email not confirmed') >= 0 || code === 'email_not_confirmed') return 'Please verify your email first. Check your inbox and spam folder for the link.';
    if (m.indexOf('already registered') >= 0 || m.indexOf('already been registered') >= 0 || code === 'user_already_exists') return 'An account with this email already exists. Try logging in instead.';
    if (m.indexOf('password should be at least') >= 0) return 'Your password must be at least 8 characters.';
    if (code === 'weak_password') return 'That password is too easy to guess. Please choose a longer or less common one.';
    if (code === 'signup_disabled' || m.indexOf('signups not allowed') >= 0) return 'New accounts are switched off at the moment. Please call 9324355955.';
    if (m.indexOf('should be different') >= 0 || m.indexOf('same as') >= 0) return 'Please choose a password you have not used before.';
    if (m.indexOf('reauthentication') >= 0 || m.indexOf('nonce') >= 0) return 'For your security, please log in again before changing your password.';
    // Our own enquiry and contact limits: the server text is written for visitors, so show it as is.
    if (m.indexOf('too many enquiries') >= 0 || m.indexOf('too many messages') >= 0) return err.message;
    if (m.indexOf('rate limit') >= 0 || m.indexOf('too many') >= 0 || code === 'over_email_send_rate_limit') return 'Too many attempts. Please wait a few minutes and try again.';
    if (code === '23505') return 'That value is already in use. Please choose a different one.';
    if (m.indexOf('email or a phone') >= 0) return 'Please give an email address or a phone number so we can reply.';
    if (m.indexOf('network') >= 0 || m.indexOf('failed to fetch') >= 0) return 'We could not reach the server. Check your connection and try again.';
    return 'Something went wrong. Please try again. If it continues, call 9324355955.';
  }

  // Only allow redirects to our own account and admin pages. Prevents open redirects.
  function safeNext(raw, fallback) {
    var fb = fallback || 'account/index.html';
    if (!raw || typeof raw !== 'string') return fb;
    if (!/^(account|admin)\/[A-Za-z0-9_\/.-]*$/.test(raw) || raw.indexOf('..') >= 0) return fb;
    return raw;
  }

  // Absolute URL to a site-root path (e.g. 'account/index.html'), for pages one folder below the root
  // (auth/, account/, admin/). Works on GitHub Pages project sub-paths.
  function pageUrl(path) {
    return new URL('../' + path, window.location.href).href;
  }

  // Returns the stored session or null. This does not prove the server still accepts it; gs-guard.js checks that.
  async function getSession() {
    var c = getClient();
    if (!c) return null;
    var res = await c.auth.getSession();
    return (res && res.data && res.data.session) || null;
  }

  // Loads the signed-in user's profile row. RLS returns only the caller's own row.
  async function getProfile() {
    var c = getClient();
    var s = await getSession();
    if (!c || !s) return null;
    var res = await c.from('profiles').select('id, full_name, phone, role, created_at').eq('id', s.user.id).maybeSingle();
    if (res.error) throw res.error;
    return res.data;
  }

  // Customer enquiry via the validated RPC. Works for guests and signed-in customers.
  async function saveEnquiry(p) {
    var c = getClient();
    if (!c) return { ok: false, unavailable: true, message: 'Online enquiries are unavailable right now. Please use WhatsApp.' };
    var res;
    try {
      res = await c.rpc('submit_enquiry', {
        p_name: p.name,
        p_email: p.email || null,
        p_phone: p.phone || null,
        p_service: p.service || null,
        p_message: p.message
      });
    } catch (e) {
      return { ok: false, unavailable: true, message: friendly(e) };
    }
    if (res.error) {
      // P0001 = messages raised deliberately by submit_enquiry(). Anything else (outage, expired token,
      // server fault) must not cost the business the lead, so the caller continues to WhatsApp.
      return { ok: false, unavailable: res.error.code !== 'P0001', message: friendly(res.error) };
    }
    return { ok: true, reference: res.data };
  }

  // ---- Email links (verification and password recovery) ----

  // Reads what an email link put in the address bar. Errors can arrive in the query or the #fragment.
  function emailLinkParams() {
    var q = new URLSearchParams(window.location.search);
    var h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    function get(k) { return q.get(k) || h.get(k) || ''; }
    return {
      code: q.get('code') || '',
      tokenHash: q.get('token_hash') || '',
      type: q.get('type') || '',
      error: get('error_code') || get('error'),
      description: get('error_description'),
      // Older-style link with tokens in the #fragment. Reported only; the tokens are never adopted.
      tokensInHash: !!h.get('access_token')
    };
  }

  // Removes one-time codes from the address bar and browser history.
  function cleanUrl() {
    var u = new URL(window.location.href);
    ['code', 'token_hash', 'type', 'error', 'error_code', 'error_description', 'sb_flow_id'].forEach(function (k) {
      u.searchParams.delete(k);
    });
    u.hash = '';
    window.history.replaceState(null, '', u.pathname + u.search);
  }

  // Turns an email link into a session. Resolves to { session } or { error, otherBrowser }.
  // Handles both the default PKCE link (?code=) and the optional ?token_hash= email template.
  async function completeEmailLink(params) {
    var c = getClient();
    var res;
    try {
      if (params.tokenHash) {
        res = await c.auth.verifyOtp({ token_hash: params.tokenHash, type: params.type || 'email' });
      } else {
        res = await c.auth.exchangeCodeForSession(params.code);
      }
    } catch (e) {
      res = { error: e };
    }
    if (res.error || !res.data || !res.data.session) {
      var m = ((res.error && res.error.message) || '').toLowerCase();
      var name = (res.error && res.error.name) || '';
      // A PKCE link only signs in on the browser that asked for it.
      return { error: res.error || {}, otherBrowser: m.indexOf('code verifier') >= 0 || name.indexOf('CodeVerifier') >= 0 };
    }
    return { session: res.data.session };
  }

  // Remembers that this tab arrived through a valid recovery link, so a page refresh keeps the form.
  // A normal signed-in session never gets this marker, so it cannot skip the current-password check.
  function markRecovery(userId) {
    try { sessionStorage.setItem(RECOVERY_KEY, JSON.stringify({ id: userId, at: Date.now() })); } catch (e) {}
  }
  function hasRecovery(userId) {
    try {
      var r = JSON.parse(sessionStorage.getItem(RECOVERY_KEY));
      return !!r && r.id === userId && Date.now() - r.at < 15 * 60 * 1000;
    } catch (e) { return false; }
  }
  function clearRecovery() {
    try { sessionStorage.removeItem(RECOVERY_KEY); } catch (e) {}
  }

  // ---- Inactivity, shared between tabs and kept across browser restarts ----
  function touch() {
    try { localStorage.setItem(ACTIVITY_KEY, String(Date.now())); } catch (e) {}
  }
  function idleExpired() {
    try {
      var t = Number(localStorage.getItem(ACTIVITY_KEY));
      return t > 0 && Date.now() - t > IDLE_MINUTES * 60 * 1000;
    } catch (e) { return false; }
  }

  // Signs out and guarantees this browser forgets the session, even when the server cannot be reached.
  // scope: 'local' (this device) or 'global' (every device). Resolves to { remoteOk }.
  async function signOut(scope) {
    var c = getClient();
    var ok = false;
    try {
      var res = await c.auth.signOut({ scope: scope || 'local' });
      ok = !res.error;
    } catch (e) { ok = false; }
    try {
      localStorage.removeItem(ACTIVITY_KEY);
      if (!ok) {
        localStorage.removeItem(storageKey());
        localStorage.removeItem(storageKey() + '-code-verifier');
      }
    } catch (e) {}
    clearRecovery();
    return { remoteOk: ok };
  }

  window.GSAuth = {
    IDLE_MINUTES: IDLE_MINUTES,
    emailLinkParams: emailLinkParams,
    cleanUrl: cleanUrl,
    completeEmailLink: completeEmailLink,
    markRecovery: markRecovery,
    hasRecovery: hasRecovery,
    clearRecovery: clearRecovery,
    touch: touch,
    idleExpired: idleExpired,
    signOut: signOut,
    configured: configured,
    sdkLoaded: sdkLoaded,
    getClient: getClient,
    friendly: friendly,
    safeNext: safeNext,
    pageUrl: pageUrl,
    getSession: getSession,
    getProfile: getProfile,
    saveEnquiry: saveEnquiry
  };
})();

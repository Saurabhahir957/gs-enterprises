/* GS Enterprises: page guard for account and admin pages.
 * Redirects signed-out visitors to login, enforces an idle timeout, and checks the admin role for admin pages.
 * The role check here is for display only. Every data request is still limited by RLS in Supabase.
 */
(function () {
  'use strict';

  var A = window.GSAuth;
  var idleTimer = null;
  var listening = false;
  var leaving = false;
  var signingOut = false;

  // Only the first redirect wins: logout also fires SIGNED_OUT, which would otherwise start a second one.
  function leave(url) {
    if (leaving) return;
    leaving = true;
    window.location.replace(url);
  }

  function startIdleWatch(onExpire) {
    if (!listening) {
      ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (t) {
        document.addEventListener(t, function () { if (!A.idleExpired()) A.touch(); }, { passive: true });
      });
      listening = true;
    }
    clearInterval(idleTimer);
    idleTimer = setInterval(function () {
      if (A.idleExpired()) {
        clearInterval(idleTimer);
        onExpire();
      }
    }, 15000);
  }

  function loginUrl(next, reason) {
    var u = new URL('../auth/login.html', window.location.href);
    u.searchParams.set('next', next);
    if (reason) u.searchParams.set('reason', reason);
    return u.href;
  }

  function setBanner(el, text, kind) {
    if (!el) return;
    el.textContent = text;
    el.className = text ? 'msg show ' + (kind || 'info') : 'msg';
  }

  // Protects the current page. Resolves to { client, session, profile } or null (after redirecting or showing a message).
  async function guard(opts) {
    var next = (opts && opts.next) || 'account/index.html';
    var adminOnly = !!(opts && opts.adminOnly);
    var unavailable = document.getElementById('unavailable');
    var denied = document.getElementById('denied');
    var banner = document.getElementById('banner');

    function fail(text) {
      setBanner(banner, '');
      if (unavailable) {
        unavailable.hidden = false;
        if (text) unavailable.textContent = text;
      }
      return null;
    }

    if (!A.configured() || !A.sdkLoaded()) return fail();

    setBanner(banner, 'Checking your session...', 'info');
    var client = A.getClient();
    var session = await A.getSession();
    if (!session) {
      window.location.replace(loginUrl(next));
      return null;
    }

    // Idle limit also applies when the browser was closed and reopened.
    if (A.idleExpired()) {
      await signOut(loginUrl(next, 'idle'));
      return null;
    }

    // Ask the auth server whether this session is still accepted (deleted user, revoked session).
    var check = await client.auth.getUser();
    if (check.error || !check.data || !check.data.user) {
      var status = check.error && check.error.status;
      if (status === 401 || status === 403 || status === 404 || (check.error && check.error.name === 'AuthSessionMissingError')) {
        await signOut(loginUrl(next, 'expired'));
        return null;
      }
      return fail('We could not reach the server to check your session. Check your connection and reload the page.');
    }

    var profile;
    try {
      profile = await A.getProfile();
    } catch (e) {
      return fail('Your profile could not be loaded. ' + A.friendly(e));
    }

    if (!profile) {
      return fail('Your login works, but your customer profile is missing. Please contact us on WhatsApp at 9324355955.');
    }

    setBanner(banner, '');
    if (adminOnly && profile.role !== 'admin') {
      if (denied) denied.hidden = false;
      return null;
    }

    function hideApp() {
      var app = document.getElementById('app');
      if (app) app.hidden = true;
    }

    client.auth.onAuthStateChange(function (event, s) {
      if (event === 'SIGNED_OUT') {
        hideApp();
        if (!signingOut) leave(loginUrl(next, 'signedout'));
      } else if (s && s.user && s.user.id !== session.user.id) {
        // A different account signed in from another tab: never keep showing the previous one's data.
        hideApp();
        window.location.reload();
      }
    });

    // Back button after logout must not show a cached dashboard.
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) { hideApp(); window.location.reload(); }
    });

    A.touch();
    startIdleWatch(function () {
      signOut(loginUrl(next, 'idle'));
    });

    return { client: client, session: session, profile: profile };
  }

  async function signOut(redirectTo) {
    signingOut = true;
    await A.signOut('local');
    leave(redirectTo);
  }

  window.GSGuard = {
    guard: guard,
    signOut: function () { return signOut(new URL('../auth/login.html?reason=signedout', window.location.href).href); },
    setBanner: setBanner,
    IDLE_MINUTES: A.IDLE_MINUTES
  };
})();

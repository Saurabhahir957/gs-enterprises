/* LOCAL TESTING ONLY: a stand-in for the parts of @supabase/supabase-js v2 that this site calls.
 * It is served to the browser by tests/test_browser.py in place of the CDN file.
 * It is our own model of the library, NOT the library: passing tests do not prove the real SDK behaves the same. */
(function () {
  function createClient(url, key, opts) {
    var sk = opts.auth.storageKey, vk = sk + '-code-verifier', listeners = [];
    function read() { try { return JSON.parse(localStorage.getItem(sk)); } catch (e) { return null; } }
    function emit(ev, s) { listeners.forEach(function (cb) { setTimeout(function () { cb(ev, s); }, 0); }); }
    function save(s, ev) { localStorage.setItem(sk, JSON.stringify(s)); emit(ev, s); }
    function remove() { localStorage.removeItem(sk); localStorage.removeItem(vk); emit('SIGNED_OUT', null); }
    window.addEventListener('storage', function (e) {
      if (e.key !== sk) return;
      var s = read(); emit(s ? 'SIGNED_IN' : 'SIGNED_OUT', s);
    });
    async function http(method, path, body) {
      var s = read();
      try {
        var r = await fetch(url + path, { method: method, body: body ? JSON.stringify(body) : undefined,
          headers: { apikey: key, 'content-type': 'application/json', authorization: 'Bearer ' + (s ? s.access_token : key) } });
        var j = await r.json().catch(function () { return null; });
        if (!r.ok) return { data: null, error: { message: (j && (j.msg || j.message)) || 'error', code: (j && (j.error_code || j.code)) || '', status: r.status } };
        return { data: j, error: null };
      } catch (e) { return { data: null, error: { name: 'AuthRetryableFetchError', message: 'TypeError: Failed to fetch', code: '', status: 0 } }; }
    }
    function newVerifier() { var v = Math.random().toString(36).slice(2) + Date.now(); localStorage.setItem(vk, v); return v; }
    function q(u) { return encodeURIComponent(u); }
    function sessionResult(r, ev) {
      if (r.error) return { data: { session: null, user: null }, error: r.error };
      save(r.data, ev);
      return { data: { session: r.data, user: r.data.user }, error: null };
    }
    var auth = {
      getSession: async function () { return { data: { session: read() }, error: null }; },
      getUser: async function () {
        if (!read()) return { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing' } };
        var r = await http('GET', '/auth/v1/user');
        return { data: { user: r.data }, error: r.error };
      },
      signUp: async function (c) {
        var r = await http('POST', '/auth/v1/signup?redirect_to=' + q(c.options.emailRedirectTo),
          { email: c.email, password: c.password, data: c.options.data, code_challenge: newVerifier() });
        return r.error ? { data: { user: null, session: null }, error: r.error } : { data: { user: r.data, session: null }, error: null };
      },
      resend: async function (c) {
        return http('POST', '/auth/v1/resend?redirect_to=' + q(c.options.emailRedirectTo), { email: c.email, type: c.type, code_challenge: newVerifier() });
      },
      signInWithPassword: async function (c) { return sessionResult(await http('POST', '/auth/v1/token?grant_type=password', c), 'SIGNED_IN'); },
      exchangeCodeForSession: async function (code) {
        var v = localStorage.getItem(vk);
        if (!v) return { data: { session: null }, error: { name: 'AuthPKCECodeVerifierMissingError', message: 'PKCE code verifier not found in storage.' } };
        var r = await http('POST', '/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: v });
        if (!r.error) localStorage.removeItem(vk);
        return sessionResult(r, 'SIGNED_IN');
      },
      verifyOtp: async function (p) { return sessionResult(await http('POST', '/auth/v1/verify', p), 'SIGNED_IN'); },
      resetPasswordForEmail: async function (email, o) {
        return http('POST', '/auth/v1/recover?redirect_to=' + q(o.redirectTo), { email: email, code_challenge: newVerifier() });
      },
      updateUser: async function (a) {
        var r = await http('PUT', '/auth/v1/user', a);
        if (!r.error) emit('USER_UPDATED', read());
        return { data: { user: r.data }, error: r.error };
      },
      signOut: async function (o) {
        var scope = (o && o.scope) || 'global';
        if (read()) {
          var r = await http('POST', '/auth/v1/logout?scope=' + scope);
          if (r.error && [401, 403, 404].indexOf(r.error.status) < 0) return { error: r.error };
        }
        if (scope !== 'others') remove();
        return { error: null };
      },
      onAuthStateChange: function (cb) { listeners.push(cb); return { data: { subscription: {} } }; }
    };

    function from(table) {
      var params = [], method = 'GET', body = null, single = false, sel = '';
      var b = {
        select: function (c) { sel = c.replace(/\s/g, ''); return b; },
        eq: function (k, v) { params.push(k + '=eq.' + q(v)); return b; },
        order: function (k, o) { params.push('order=' + k + (o && o.ascending === false ? '.desc' : '.asc')); return b; },
        limit: function (n) { params.push('limit=' + n); return b; },
        maybeSingle: function () { single = true; return b; },
        insert: function (o) { method = 'POST'; body = o; return b; },
        update: function (o) { method = 'PATCH'; body = o; return b; },
        delete: function () { method = 'DELETE'; return b; },
        then: function (ok, bad) {
          return http(method, '/rest/v1/' + table + '?select=' + sel + (params.length ? '&' + params.join('&') : ''), body).then(function (r) {
            if (!r.error && single) r = { data: r.data[0] || null, error: null };
            return r;
          }).then(ok, bad);
        }
      };
      return b;
    }
    return { auth: auth, from: from, rpc: function (name, args) { return http('POST', '/rest/v1/rpc/' + name, args || {}); } };
  }
  window.supabase = { createClient: createClient };
})();

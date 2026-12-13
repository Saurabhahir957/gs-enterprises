"""LOCAL TESTING ONLY: imitates the Supabase Auth and REST endpoints the site uses.
Auth behaviour (emails, codes, sessions) is our imitation. Data requests run as real SQL on PostgreSQL
with the project's real migrations, so row-level security is genuinely enforced."""
import hashlib, json, secrets, uuid
from urllib.parse import urlparse, parse_qs, unquote
import jwt
from pgdb import lit, ident

SECRET = "local-test-only-secret-not-used-anywhere-else"


def pwhash(p):
    return hashlib.sha256(p.encode()).hexdigest()


class Backend:
    def __init__(self, db):
        self.db = db
        self.outbox, self.sessions, self.codes, self.hashes, self.log = [], {}, {}, {}, []

    # ---- helpers ----
    def user_by_email(self, email):
        r = self.db.rows(f"select * from auth.users where email={lit(email.lower())}")
        return r[0] if r else None

    def create_user(self, email, password, name, role="customer", confirmed=True):
        uid = self.db.admin(
            f"insert into auth.users(email, encrypted_password, email_confirmed_at, raw_user_meta_data) values "
            f"({lit(email)}, {lit(pwhash(password))}, {'now()' if confirmed else 'null'}, {lit({'full_name': name})}) returning id;")
        if role == "admin":
            self.db.admin(f"update public.profiles set role='admin' where id={lit(uid)};")
        return uid

    def new_session(self, user):
        sid = str(uuid.uuid4())
        self.sessions[sid] = user["id"]
        token = jwt.encode({"sub": user["id"], "role": "authenticated", "session_id": sid}, SECRET, algorithm="HS256")
        return {"access_token": token, "refresh_token": secrets.token_hex(8), "user": {"id": user["id"], "email": user["email"]}}

    def send(self, kind, user, redirect, verifier):
        self.outbox.append({"type": kind, "email": user["email"], "uid": user["id"], "redirect": redirect,
                            "verifier": verifier, "used": False, "token_hash": secrets.token_hex(12)})
        self.hashes[self.outbox[-1]["token_hash"]] = self.outbox[-1]

    def click(self, mail):
        """What the auth server does when an emailed link is opened: returns the page it redirects to."""
        if mail["used"]:
            return mail["redirect"] + "?error=access_denied&error_code=otp_expired&error_description=expired#error=access_denied&error_code=otp_expired"
        mail["used"] = True
        if mail["type"] == "signup":
            self.db.admin(f"update auth.users set email_confirmed_at=now() where id={lit(mail['uid'])};")
        code = secrets.token_hex(12)
        self.codes[code] = (mail["uid"], mail["verifier"])
        return mail["redirect"] + "?code=" + code

    # ---- HTTP ----
    def handle(self, method, url, headers, body):
        u = urlparse(url)
        qs = {k: v[0] for k, v in parse_qs(u.query).items()}
        data = json.loads(body) if body else {}
        claims = None
        token = headers.get("authorization", "").replace("Bearer ", "")
        if token and not token.startswith("sb_"):
            try:
                claims = jwt.decode(token, SECRET, algorithms=["HS256"])
            except jwt.PyJWTError:
                return 401, {"message": "invalid JWT"}
        self.log.append((method, u.path, claims and claims["sub"]))
        if u.path.startswith("/auth/v1/"):
            return self.auth(method, u.path[9:], qs, data, claims)
        if u.path.startswith("/rest/v1/"):
            return self.rest(method, u.path[9:], u.query, data, claims and claims["sub"])
        return 404, {"message": "not found"}

    def auth(self, method, path, qs, d, claims):
        if path == "signup":
            user = self.user_by_email(d["email"])
            if user:  # Real Supabase returns a decoy user with no identities and sends no signup mail.
                return 200, {"id": str(uuid.uuid4()), "identities": []}
            meta = d.get("data") or {}
            self.db.admin(f"insert into auth.users(email, encrypted_password, raw_user_meta_data) values "
                          f"({lit(d['email'].lower())}, {lit(pwhash(d['password']))}, {lit(meta)});")
            user = self.user_by_email(d["email"])
            self.send("signup", user, qs["redirect_to"], d["code_challenge"])
            return 200, {"id": user["id"], "identities": [{}]}
        if path == "resend":
            user = self.user_by_email(d["email"])
            if user and not user["email_confirmed_at"]:
                self.send("signup", user, qs["redirect_to"], d["code_challenge"])
            return 200, {}
        if path == "recover":
            user = self.user_by_email(d["email"])
            if user:
                self.send("recovery", user, qs["redirect_to"], d["code_challenge"])
            return 200, {}
        if path == "token" and qs["grant_type"] == "password":
            user = self.user_by_email(d["email"])
            if not user or user["encrypted_password"] != pwhash(d["password"]):
                return 400, {"msg": "Invalid login credentials", "error_code": "invalid_credentials"}
            if not user["email_confirmed_at"]:
                return 400, {"msg": "Email not confirmed", "error_code": "email_not_confirmed"}
            return 200, self.new_session(user)
        if path == "token" and qs["grant_type"] == "pkce":
            entry = self.codes.get(d["auth_code"])
            if not entry or entry[1] != d["code_verifier"]:
                return 400, {"msg": "invalid flow state", "error_code": "flow_state_not_found"}
            del self.codes[d["auth_code"]]
            return 200, self.new_session(self.db.rows(f"select * from auth.users where id={lit(entry[0])}")[0])
        if path == "verify":
            mail = self.hashes.get(d["token_hash"])
            if not mail or mail["used"]:
                return 403, {"msg": "Token has expired or is invalid", "error_code": "otp_expired"}
            self.click(mail)
            return 200, self.new_session(self.db.rows(f"select * from auth.users where id={lit(mail['uid'])}")[0])
        # endpoints that need a live session
        if not claims or claims.get("session_id") not in self.sessions:
            return 403, {"msg": "Session not found", "error_code": "session_not_found"}
        uid, sid = claims["sub"], claims["session_id"]
        rows = self.db.rows(f"select * from auth.users where id={lit(uid)}")
        if not rows:
            return 404, {"msg": "User not found"}
        if path == "user" and method == "GET":
            return 200, {"id": uid, "email": rows[0]["email"]}
        if path == "user" and method == "PUT":
            if pwhash(d["password"]) == rows[0]["encrypted_password"]:
                return 422, {"msg": "New password should be different from the old password.", "error_code": "same_password"}
            self.db.admin(f"update auth.users set encrypted_password={lit(pwhash(d['password']))} where id={lit(uid)};")
            return 200, {"id": uid}
        if path == "logout":
            for s, owner in list(self.sessions.items()):
                scope = qs.get("scope", "global")
                if owner == uid and (scope == "global" or (scope == "local" and s == sid) or (scope == "others" and s != sid)):
                    del self.sessions[s]
            return 200, {}
        return 404, {"msg": "not found"}

    def rest(self, method, path, query, d, uid):
        def fail(e):
            return (401 if e[0] == "42501" and not uid else 403 if e[0] == "42501" else 400), {"code": e[0], "message": e[1]}
        if path.startswith("rpc/"):
            args = ", ".join(f"{ident(k)} => {lit(v)}" for k, v in d.items())
            rows, e = self.db.as_user(uid, f"select public.{ident(path[4:])}({args}) as v")
            return fail(e) if e else (200, rows[0]["v"])
        table = "public." + ident(path)
        cols, where, order, limit = "", [], "", ""
        for part in filter(None, query.split("&")):
            k, v = part.split("=", 1)
            v = unquote(v)
            if k == "select":
                cols = ", ".join(ident(c) for c in v.split(",") if c)
            elif k == "order":
                c, direction = v.split(".")
                order = f" order by {ident(c)} {'desc' if direction == 'desc' else 'asc'}"
            elif k == "limit":
                limit = f" limit {int(v)}"
            else:
                where.append(f"{ident(k)} = {lit(v[3:])}")
        w = (" where " + " and ".join(where)) if where else ""
        ret = f" returning {cols}" if cols else ""
        if method == "GET":
            stmt = f"select {cols or '*'} from {table}{w}{order}{limit}"
        elif method == "PATCH":
            stmt = f"update {table} set " + ", ".join(f"{ident(k)} = {lit(v)}" for k, v in d.items()) + w + ret
        elif method == "POST":
            stmt = f"insert into {table} ({', '.join(map(ident, d))}) values ({', '.join(lit(v) for v in d.values())}){ret}"
        else:
            stmt = f"delete from {table}{w}{ret}"
        rows, e = self.db.as_user(uid, stmt, returns=bool(method == "GET" or cols))
        return fail(e) if e else (200, rows)

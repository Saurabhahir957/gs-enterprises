"""Small psql wrapper for the tests. Uses the standard PGHOST / PGPORT / PGUSER variables.
The PostgreSQL user must be a superuser. A throw-away database is created and dropped."""
import json, os, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def lit(v):
    """SQL literal (test data only)."""
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, (dict, list)):
        v = json.dumps(v)
    return "'" + str(v).replace("'", "''") + "'"


def ident(name):
    if not re.fullmatch(r"[a-z_][a-z0-9_]*", name):
        raise ValueError("bad identifier " + name)
    return name


class DB:
    def __init__(self, name):
        self.name = name
        self._psql("postgres", f"drop database if exists {name};\ncreate database {name};", check=True)
        self._psql(name, (ROOT / "tests" / "supabase_shim.sql").read_text(), check=True)
        self.migrations = sorted((ROOT / "supabase" / "migrations").glob("*.sql"))
        for m in self.migrations:
            self._psql(name, m.read_text(), check=True)

    def _psql(self, db, sql, check=False):
        p = subprocess.run(["psql", "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose", "-d", db],
                           input=sql, capture_output=True, text=True)
        if check and p.returncode:
            raise RuntimeError(p.stderr)
        return p

    def admin(self, sql):
        """Run as the owner (like the Supabase SQL editor). Returns text output."""
        return self._psql(self.name, sql, check=True).stdout.strip()

    def rows(self, select):
        return json.loads(self.admin(f"select coalesce(json_agg(q), '[]') from ({select}) q;"))

    def as_user(self, uid, stmt, returns=True):
        """Run one statement as an API caller, with RLS in force. uid=None means anonymous.
        Returns (rows, None) or (None, (sqlstate, message))."""
        role = "authenticated" if uid else "anon"
        claims = json.dumps({"sub": uid, "role": role} if uid else {"role": role})
        if not returns:
            body = stmt + ";"
        elif stmt.lstrip().lower().startswith("select"):
            body = f"select coalesce(json_agg(q), '[]') from ({stmt}) q;"
        else:
            body = f"with q as ({stmt}) select coalesce(json_agg(q), '[]') from q;"
        sql = (f"begin;\nset local role {role};\n\\o /dev/null\n"
               f"select set_config('request.jwt.claims', {lit(claims)}, true);\n\\o\n{body}\ncommit;")
        p = self._psql(self.name, sql)
        if p.returncode:
            m = re.search(r"ERROR:\s+([0-9A-Z]{5}):\s+(.*)", p.stderr)
            return None, (m.group(1), m.group(2)) if m else ("XX000", p.stderr)
        out = p.stdout.strip()
        return (json.loads(out) if returns else []), None

    def drop(self):
        self._psql("postgres", f"drop database if exists {self.name} with (force);")

"""Row-level security and function tests. Runs the real migrations on a local PostgreSQL.
Run:  PGHOST=... PGUSER=postgres python3 tests/test_rls.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pgdb import DB

results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  [{detail}]"))


db = DB(f"gs_rls_{os.getpid()}")
try:
    check("all migrations apply cleanly in order", True)

    def user(email, meta):
        import json
        return db.admin(f"insert into auth.users(email, raw_user_meta_data) values ('{email}', '{json.dumps(meta)}') returning id;")

    a = user("a@test.local", {"full_name": "Asha", "phone": "9876543210", "role": "admin"})
    b = user("b@test.local", {"full_name": "Bala", "phone": "<script>"})
    adm = user("boss@test.local", {"full_name": "Boss"})
    db.admin(f"update public.profiles set role='admin' where id='{adm}';")

    p = {r["id"]: r for r in db.rows("select * from public.profiles")}
    check("sign-up creates a customer profile even if metadata claims role=admin", p[a]["role"] == "customer", p[a])
    check("sign-up phone is saved", p[a]["phone"] == "9876543210", p[a])
    check("invalid sign-up phone is dropped, account still created", p[b]["phone"] is None, p[b])
    check("first admin can be set from the SQL editor", p[adm]["role"] == "admin")

    def denied(name, uid, stmt, code="42501"):
        r, e = db.as_user(uid, stmt, returns=False)
        check(name, e is not None and e[0] == code, e or "statement succeeded")

    def count(name, uid, stmt, n):
        r, e = db.as_user(uid, stmt)
        check(name, e is None and len(r) == n, e or f"got {len(r)} rows, expected {n}")

    # guests
    for t in ["profiles", "customer_enquiries", "contact_messages", "admin_audit_logs", "enquiry_status_history"]:
        denied(f"guest cannot read {t}", None, f"select * from public.{t}")
    denied("guest cannot run admin_overview()", None, "select public.admin_overview()")

    sub = "select public.submit_enquiry({}, {}, {}, {}, {}) as ref"
    r, e = db.as_user(None, sub.format("'Guest'", "null", "'9000000001'", "'TV units'", "'Guest enquiry text here'"))
    check("guest can submit an enquiry", e is None and r[0]["ref"].startswith("GS-"), e)
    r, e = db.as_user(a, sub.format("'Asha'", "'A@Test.local'", "'9000000002'", "'Bedrooms'", "'Asha needs a bedroom'"))
    check("customer can submit an enquiry", e is None, e)
    r, e = db.as_user(b, sub.format("'Bala'", "null", "'9000000003'", "null", "'Bala needs a kitchen'"))
    check("second customer can submit an enquiry", e is None, e)
    r, e = db.as_user(None, sub.format("'Guest'", "null", "null", "null", "'No contact details given'"))
    check("enquiry without email or phone is rejected", e and e[0] == "P0001", e)
    ids = {x["name"]: x for x in db.rows("select * from public.customer_enquiries")}
    check("enquiry is linked to the signed-in caller, guest is unlinked",
          ids["Asha"]["customer_id"] == a and ids["Guest"]["customer_id"] is None)
    ea = ids["Asha"]["id"]

    # customer isolation
    count("customer sees only own profile", a, "select * from public.profiles", 1)
    count("customer sees only own enquiries", a, "select * from public.customer_enquiries", 1)
    count("customer cannot fetch another customer's enquiry by filter", a, f"select * from public.customer_enquiries where customer_id='{b}'", 0)
    count("customer can update own name and phone", a, f"update public.profiles set full_name='Asha R', phone='9111111111' where id='{a}' returning id", 1)
    count("customer cannot update another profile", a, f"update public.profiles set full_name='hacked' where id='{b}' returning id", 0)
    denied("customer cannot promote self to admin", a, f"update public.profiles set role='admin' where id='{a}'")
    denied("customer cannot change profile id", a, f"update public.profiles set id='{b}' where id='{a}'")
    denied("customer cannot insert a profile", a, f"insert into public.profiles(id, role) values (gen_random_uuid(), 'admin')")
    denied("customer cannot delete profiles", a, "delete from public.profiles")
    denied("customer cannot insert an enquiry directly", a, f"insert into public.customer_enquiries(customer_id,name,phone,message) values ('{b}','Xx','9000000009','forged enquiry text')")
    denied("customer cannot edit enquiry text", a, f"update public.customer_enquiries set message='changed message text' where id='{ea}'")
    denied("customer cannot reassign an enquiry", a, f"update public.customer_enquiries set customer_id='{b}' where id='{ea}'")
    count("customer cannot change enquiry status", a, f"update public.customer_enquiries set status='completed' where id='{ea}' returning id", 0)
    db.admin("insert into public.contact_messages(name,email,message) values ('Cc','c@test.local','private contact message');")
    count("customer cannot read contact messages", a, "select * from public.contact_messages", 0)
    count("customer cannot read the audit log", a, "select * from public.admin_audit_logs", 0)
    denied("customer cannot write the audit log", a, "insert into public.admin_audit_logs(action,target_table) values ('x','y')")
    denied("customer cannot run admin_overview()", a, "select public.admin_overview()")
    denied("customer cannot add a service", a, "insert into public.services(slug,name) values ('xx','Xx')")
    denied("customer cannot add a portfolio project", a, "insert into public.portfolio_projects(title) values ('Xx')")
    denied("trigger functions cannot be called by clients", a, "select public.handle_new_user()")

    # admin
    count("admin sees all profiles", adm, "select * from public.profiles", 3)
    count("admin sees all enquiries", adm, "select * from public.customer_enquiries", 3)
    count("admin sees contact messages", adm, "select * from public.contact_messages", 1)
    count("admin can change enquiry status", adm, f"update public.customer_enquiries set status='pending' where id='{ea}' returning id", 1)
    h = db.rows("select * from public.enquiry_status_history")
    check("status change is recorded with the admin id", len(h) == 1 and h[0]["changed_by"] == adm and h[0]["new_status"] == "pending", h)
    count("owner can read own status history", a, "select * from public.enquiry_status_history", 1)
    count("other customer cannot read that history", b, "select * from public.enquiry_status_history", 0)
    count("admin can mark a message handled", adm, "update public.contact_messages set handled=true returning id", 1)
    denied("admin cannot change roles through the API", adm, f"update public.profiles set role='admin' where id='{a}'")
    count("admin cannot edit another user's profile", adm, f"update public.profiles set full_name='x' where id='{a}' returning id", 0)
    count("admin can add a service", adm, "insert into public.services(slug,name) values ('draft','Draft') returning id", 1)
    count("guest cannot see an unpublished service", None, "select * from public.services", 0)
    count("customer cannot delete a service", a, "delete from public.services returning id", 0)
    count("admin can publish it", adm, "update public.services set is_published=true returning id", 1)
    count("guest sees a published service", None, "select * from public.services", 1)
    count("admin can delete a service", adm, "delete from public.services returning id", 1)
    acts = [r["action"] for r in db.rows("select action from public.admin_audit_logs where target_table='services'")]
    check("service insert, update and delete are audited", sorted(acts) == ["DELETE", "INSERT", "UPDATE"], acts)
    r, e = db.as_user(adm, "select public.admin_overview() as o")
    check("admin_overview() returns correct counts", e is None and r[0]["o"]["customers"] == 2 and r[0]["o"]["pending_enquiries"] == 1, e or r)

    # second line of defence: the role trigger, even if a column grant were added by mistake
    db.admin("grant update (role) on public.profiles to authenticated;")
    denied("role trigger still blocks promotion if a grant is added by mistake", a, f"update public.profiles set role='admin' where id='{a}'")

    # rate limit
    errs = [db.as_user(None, sub.format("'Rate'", "'r@test.local'", "null", "null", "'Repeated enquiry text'"))[1] for _ in range(6)]
    check("sixth enquiry in an hour from one email is refused", all(x is None for x in errs[:5]) and errs[5] and errs[5][0] == "P0001", errs)

    # the script the owner can run on the live project
    live = (__import__("pathlib").Path(__file__).parent / "live_rls_check.sql").read_text()
    before = db.admin("select count(*) from auth.users")
    pr = db._psql(db.name, live)
    check("tests/live_rls_check.sql passes and leaves no data behind",
          pr.returncode == 0 and "FAIL" not in pr.stdout and "PASS" in pr.stdout and db.admin("select count(*) from auth.users") == before,
          pr.stdout + pr.stderr)
finally:
    db.drop()

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)

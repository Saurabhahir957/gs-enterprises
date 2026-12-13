-- Paste into the Supabase SQL editor of your project. It creates two temporary users, tries to break
-- the security rules as each of them, shows PASS/FAIL, and ROLLS EVERYTHING BACK.
begin;

create temp table gs_results(check_name text, result text) on commit drop;
grant insert, select on gs_results to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-a000-00000000000a', 'gs-rls-a@example.invalid', '{"full_name":"Check A","role":"admin","phone":"9876543210"}'),
  ('00000000-0000-4000-a000-00000000000b', 'gs-rls-b@example.invalid', '{"full_name":"Check B"}');

insert into gs_results select 'new account is a customer', case when role = 'customer' then 'PASS' else 'FAIL' end
  from public.profiles where id = '00000000-0000-4000-a000-00000000000a';
insert into gs_results select 'sign-up phone saved (needs migration 20261214000000)', case when phone = '9876543210' then 'PASS' else 'FAIL' end
  from public.profiles where id = '00000000-0000-4000-a000-00000000000a';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-00000000000a","role":"authenticated"}', true);

insert into gs_results select 'sees only own profile', case when count(*) = 1 then 'PASS' else 'FAIL' end from public.profiles;
insert into gs_results select 'sees no other enquiries', case when count(*) = 0 then 'PASS' else 'FAIL' end from public.customer_enquiries;
insert into gs_results select 'sees no contact messages', case when count(*) = 0 then 'PASS' else 'FAIL' end from public.contact_messages;

do $$
begin
  begin
    update public.profiles set role = 'admin' where id = auth.uid();
    insert into gs_results values ('cannot promote self to admin', 'FAIL');
  exception when insufficient_privilege then
    insert into gs_results values ('cannot promote self to admin', 'PASS');
  end;
  begin
    perform public.admin_overview();
    insert into gs_results values ('cannot run admin_overview', 'FAIL');
  exception when insufficient_privilege then
    insert into gs_results values ('cannot run admin_overview', 'PASS');
  end;
end $$;

reset role;
select * from gs_results;
rollback;

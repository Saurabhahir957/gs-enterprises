-- GS Enterprises core schema: profiles, services, portfolio, enquiries, contact messages, audit.
-- Security model:
--   * Customers: read own profile (update name/phone only), create enquiries via submit_enquiry(), read own enquiries.
--   * Admins: profiles.role = 'admin'. Only set manually in the Supabase SQL editor (see docs/ADMIN_BOOTSTRAP.md).
--   * Clients can never change role. Enforced by column grants AND a trigger.
--   * Public visitors: read published services and portfolio projects only.
-- No passwords or auth records are stored here; Supabase Auth owns them.

-- ============================================================
-- 1. PROFILES (one row per auth user)
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (full_name is null or char_length(full_name) between 1 and 120),
  phone text check (phone is null or phone ~ '^[0-9+()\s-]{7,20}$'),
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile for each new auth user. Role is always 'customer'.
-- user_metadata is never read for role, so a sign-up cannot grant admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120), '')
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Block role changes from any API client. SQL editor (no JWT) is still allowed for manual admin bootstrap.
create or replace function public.protect_profile_role()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null then
    raise exception 'Role changes are not permitted through the API'
      using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- Admin check used by policies. Security definer so it can read profiles without recursion.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ============================================================
-- 2. SERVICES (public catalogue, managed by admins)
-- ============================================================
create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  name text not null check (char_length(name) between 1 and 120),
  summary text check (summary is null or char_length(summary) <= 400),
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger services_set_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

-- ============================================================
-- 3. PORTFOLIO PROJECTS (public when published, managed by admins)
-- ============================================================
create table public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  description text check (description is null or char_length(description) <= 2000),
  image_url text check (image_url is null or char_length(image_url) <= 500),
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger portfolio_set_updated_at
  before update on public.portfolio_projects
  for each row execute function public.set_updated_at();

-- ============================================================
-- 4. CUSTOMER ENQUIRIES
-- ============================================================
create table public.customer_enquiries (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique
    default ('GS-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6))),
  customer_id uuid references public.profiles(id) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^[0-9+()\s-]{7,20}$'),
  service text check (service is null or char_length(service) <= 80),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'new' check (status in ('new', 'pending', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customer_enquiries_customer_idx on public.customer_enquiries (customer_id);
create index customer_enquiries_status_idx on public.customer_enquiries (status);
create index customer_enquiries_created_idx on public.customer_enquiries (created_at desc);

create trigger customer_enquiries_set_updated_at
  before update on public.customer_enquiries
  for each row execute function public.set_updated_at();

create table public.enquiry_status_history (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.customer_enquiries(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index enquiry_status_history_enquiry_idx on public.enquiry_status_history (enquiry_id);

-- ============================================================
-- 5. CONTACT MESSAGES (from the contact form)
-- ============================================================
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^[0-9+()\s-]{7,20}$'),
  message text not null check (char_length(message) between 10 and 2000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

create index contact_messages_created_idx on public.contact_messages (created_at desc);

-- ============================================================
-- 6. ADMIN AUDIT LOG (written by triggers only)
-- ============================================================
create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_table text not null,
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);
create index admin_audit_logs_actor_idx on public.admin_audit_logs (actor_id);

create or replace function public.audit_row_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.admin_audit_logs (actor_id, action, target_table, target_id, details)
  values (auth.uid(), tg_op, tg_table_name, coalesce(new.id, old.id), '{}'::jsonb);
  return coalesce(new, old);
end $$;

create trigger services_audit
  after insert or update or delete on public.services
  for each row execute function public.audit_row_change();

create trigger portfolio_audit
  after insert or update or delete on public.portfolio_projects
  for each row execute function public.audit_row_change();

create trigger enquiries_audit
  after update on public.customer_enquiries
  for each row execute function public.audit_row_change();

-- Status history + audit detail when an enquiry status changes
create or replace function public.log_enquiry_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into public.enquiry_status_history (enquiry_id, old_status, new_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end $$;

create trigger customer_enquiries_status_history
  after update on public.customer_enquiries
  for each row execute function public.log_enquiry_status();

-- ============================================================
-- 7. PUBLIC SUBMISSION FUNCTIONS (validated, rate-limited)
-- ============================================================
-- Enquiry from website. Guests get customer_id = null; signed-in customers are linked to their own id.
-- Rate limit: max 5 enquiries per email per hour, max 10 per signed-in customer per hour.
create or replace function public.submit_enquiry(
  p_name text, p_email text, p_phone text, p_service text, p_message text
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_customer uuid := auth.uid();
  v_ref text;
  v_email text := lower(trim(p_email));
begin
  if (select count(*) from public.customer_enquiries
      where email = v_email and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many enquiries from this email address. Please try again later or contact us on WhatsApp.'
      using errcode = 'P0001';
  end if;

  if v_customer is not null and (select count(*) from public.customer_enquiries
      where customer_id = v_customer and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many enquiries from this account. Please try again later.'
      using errcode = 'P0001';
  end if;

  insert into public.customer_enquiries (customer_id, name, email, phone, service, message)
  values (
    v_customer,
    trim(p_name),
    v_email,
    nullif(trim(coalesce(p_phone, '')), ''),
    nullif(trim(coalesce(p_service, '')), ''),
    trim(p_message)
  )
  returning reference into v_ref;

  return v_ref;
end $$;

revoke all on function public.submit_enquiry(text, text, text, text, text) from public;
grant execute on function public.submit_enquiry(text, text, text, text, text) to anon, authenticated;

create or replace function public.submit_contact(
  p_name text, p_email text, p_phone text, p_message text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.contact_messages
      where email = lower(trim(p_email)) and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many messages from this email address. Please try again later.'
      using errcode = 'P0001';
  end if;

  insert into public.contact_messages (name, email, phone, message)
  values (
    trim(p_name),
    lower(trim(p_email)),
    nullif(trim(coalesce(p_phone, '')), ''),
    trim(p_message)
  );
end $$;

revoke all on function public.submit_contact(text, text, text, text) from public;
grant execute on function public.submit_contact(text, text, text, text) to anon, authenticated;

-- ============================================================
-- 8. ADMIN OVERVIEW (counts only; admins only)
-- ============================================================
create or replace function public.admin_overview()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'customers', (select count(*) from public.profiles where role = 'customer'),
    'new_enquiries', (select count(*) from public.customer_enquiries where status = 'new'),
    'pending_enquiries', (select count(*) from public.customer_enquiries where status = 'pending'),
    'completed_enquiries', (select count(*) from public.customer_enquiries where status = 'completed'),
    'unhandled_contact_messages', (select count(*) from public.contact_messages where not handled)
  );
end $$;

revoke all on function public.admin_overview() from public;
grant execute on function public.admin_overview() to authenticated;

-- ============================================================
-- 9. ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.portfolio_projects enable row level security;
alter table public.customer_enquiries enable row level security;
alter table public.enquiry_status_history enable row level security;
alter table public.contact_messages enable row level security;
alter table public.admin_audit_logs enable row level security;

-- Start from zero grants; RLS then narrows what is left.
revoke all on all tables in schema public from anon, authenticated;

-- profiles: own row, and only name/phone editable
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

create policy profiles_select_own_or_admin on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- services: public sees published; admins manage
grant select on public.services to anon, authenticated;
grant insert, update, delete on public.services to authenticated;

create policy services_public_read on public.services
  for select to anon, authenticated
  using (is_published or public.is_admin());

create policy services_admin_write on public.services
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- portfolio: public sees published; admins manage
grant select on public.portfolio_projects to anon, authenticated;
grant insert, update, delete on public.portfolio_projects to authenticated;

create policy portfolio_public_read on public.portfolio_projects
  for select to anon, authenticated
  using (is_published or public.is_admin());

create policy portfolio_admin_write on public.portfolio_projects
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- customer_enquiries: no direct insert (use submit_enquiry). Customers read own; admins read/update all.
grant select on public.customer_enquiries to authenticated;
grant update (status) on public.customer_enquiries to authenticated;

create policy enquiries_customer_read_own on public.customer_enquiries
  for select to authenticated
  using (customer_id = auth.uid() or public.is_admin());

create policy enquiries_admin_update on public.customer_enquiries
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- enquiry_status_history: admins, or the owner of that enquiry
grant select on public.enquiry_status_history to authenticated;

create policy status_history_read on public.enquiry_status_history
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.customer_enquiries e
      where e.id = enquiry_status_history.enquiry_id and e.customer_id = auth.uid()
    )
  );

-- contact_messages: no public read. Admins read and mark handled.
grant select on public.contact_messages to authenticated;
grant update (handled) on public.contact_messages to authenticated;

create policy contact_admin_read on public.contact_messages
  for select to authenticated
  using (public.is_admin());

create policy contact_admin_update on public.contact_messages
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- admin_audit_logs: admins read only. Written by security definer triggers.
grant select on public.admin_audit_logs to authenticated;

create policy audit_admin_read on public.admin_audit_logs
  for select to authenticated
  using (public.is_admin());

-- Note: no insert/update/delete policies on audit logs; no grants for clients to write them.

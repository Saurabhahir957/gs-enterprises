-- Save the optional phone number given at sign-up. Before this, the form collected it and it was discarded.
-- Still never reads a role from user metadata: every new account is a 'customer'.
-- An invalid phone is stored as NULL so that it can never block account creation.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_phone text := trim(coalesce(new.raw_user_meta_data ->> 'phone', ''));
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120), ''),
    case when v_phone ~ '^[0-9+()\s-]{7,20}$' then v_phone end
  );
  return new;
end $$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

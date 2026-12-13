-- The website enquiry form collects phone (not always email). An enquiry needs an email OR a phone.
alter table public.customer_enquiries alter column email drop not null;
alter table public.customer_enquiries drop constraint if exists customer_enquiries_email_check;
alter table public.customer_enquiries add constraint customer_enquiries_email_check
  check (email is null or (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'));

-- Enquiry submission: email or phone required; rate limits per email and per phone; per signed-in customer.
create or replace function public.submit_enquiry(
  p_name text, p_email text, p_phone text, p_service text, p_message text
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_customer uuid := auth.uid();
  v_ref text;
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
begin
  if v_email is null and v_phone is null then
    raise exception 'Please give an email address or a phone number so we can reply.'
      using errcode = 'P0001';
  end if;

  if v_email is not null and (select count(*) from public.customer_enquiries
      where email = v_email and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many enquiries from this email address. Please try again later or contact us on WhatsApp.'
      using errcode = 'P0001';
  end if;

  if v_phone is not null and (select count(*) from public.customer_enquiries
      where phone = v_phone and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many enquiries from this phone number. Please try again later or contact us on WhatsApp.'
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
    v_phone,
    nullif(trim(coalesce(p_service, '')), ''),
    trim(p_message)
  )
  returning reference into v_ref;

  return v_ref;
end $$;

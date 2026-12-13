-- Hardening applied after the Supabase security advisor review.
alter function public.set_updated_at() set search_path = public;
alter function public.protect_profile_role() set search_path = public;

-- Trigger-only functions should never be callable through the API
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.audit_row_change() from public, anon, authenticated;
revoke all on function public.log_enquiry_status() from public, anon, authenticated;

-- Admin overview: signed-in only (the function itself also checks is_admin())
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

-- is_admin() is evaluated inside RLS policies, so it stays executable by anon and authenticated.
-- submit_enquiry() and submit_contact() are intentionally public, with validation and rate limits.

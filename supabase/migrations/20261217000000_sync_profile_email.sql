-- Keep profiles.email in step with the sign-in email. Supabase only changes
-- auth.users.email once the user confirms the change from their inbox, so the
-- profile follows the confirmed address, never an unconfirmed one.
create or replace function public.sync_profile_email()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (new.email is distinct from old.email)
  execute function public.sync_profile_email();

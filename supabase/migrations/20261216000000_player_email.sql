-- Optional email address for every player. Stored lowercase; loose format check.
alter table public.players
  add column if not exists email text
  check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

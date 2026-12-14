-- RacquetBracket initial schema
-- Roles:
--   super_admin : can administer every bracket and manage user roles
--   admin       : can register players and create/administer their own brackets
--   player      : can view brackets they are on (matched by phone number)


-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('player', 'admin', 'super_admin');
create type public.gender as enum ('male', 'female', 'nonbinary');
create type public.match_format as enum ('singles', 'doubles');
create type public.randomizer_mode as enum ('random', 'combo');
create type public.roster_status as enum ('pending', 'confirmed');
create type public.assignment_status as enum ('none', 'draft', 'confirmed');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.phone_digits(p text)
returns text
language sql
immutable
as $$ select regexp_replace(coalesce(p, ''), '\D', '', 'g') $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  phone text,
  full_name text,
  role public.app_role not null default 'player',
  created_at timestamptz not null default now()
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  gender public.gender not null,
  ntrp numeric(2, 1) not null check (ntrp between 1.0 and 7.0 and (ntrp * 2) = floor(ntrp * 2)),
  created_by uuid not null default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index players_phone_key on public.players (phone);
create index players_phone_digits_idx on public.players (public.phone_digits(phone));

create table public.brackets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  format public.match_format not null,
  num_courts int not null check (num_courts between 1 and 50),
  event_at timestamptz,
  location text,
  notes text,
  mode public.randomizer_mode not null default 'random',
  assignment_status public.assignment_status not null default 'none',
  assignments_confirmed_at timestamptz,
  randomizer_warnings text[] not null default '{}',
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index brackets_created_by_idx on public.brackets (created_by);

create table public.bracket_players (
  bracket_id uuid not null references public.brackets (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  status public.roster_status not null default 'pending',
  confirmed_at timestamptz,
  added_at timestamptz not null default now(),
  primary key (bracket_id, player_id)
);
create index bracket_players_player_idx on public.bracket_players (player_id);

create table public.court_assignments (
  id uuid primary key default gen_random_uuid(),
  bracket_id uuid not null references public.brackets (id) on delete cascade,
  court_number int not null check (court_number >= 1),
  team smallint not null check (team in (1, 2)),
  player_id uuid not null references public.players (id) on delete cascade,
  unique (bracket_id, player_id)
);
create index court_assignments_bracket_idx on public.court_assignments (bracket_id);

create table public.sms_log (
  id uuid primary key default gen_random_uuid(),
  bracket_id uuid references public.brackets (id) on delete cascade,
  player_id uuid references public.players (id) on delete set null,
  kind text not null check (kind in ('roster_confirmed', 'assignment_confirmed')),
  to_phone text not null,
  body text not null,
  status text not null, -- sent | failed | skipped
  provider_id text,
  error text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index sms_log_bracket_idx on public.sms_log (bracket_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Auth helpers (security definer so they can be used inside RLS policies
-- without recursive policy evaluation)
-- ---------------------------------------------------------------------------
create or replace function public.my_role()
returns public.app_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce(public.my_role() = 'super_admin', false) $$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce(public.my_role() in ('admin', 'super_admin'), false) $$;

-- Player records belonging to the signed-in user, matched on their verified phone.
create or replace function public.my_player_ids()
returns setof uuid
language sql stable security definer set search_path = public, auth
as $$
  select p.id
  from public.players p
  join auth.users u on u.id = auth.uid()
  where u.phone is not null
    and u.phone_confirmed_at is not null
    and public.phone_digits(p.phone) = public.phone_digits(u.phone)
$$;

create or replace function public.can_manage_bracket(bid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_super_admin()
      or exists (select 1 from public.brackets b where b.id = bid and b.created_by = auth.uid())
$$;

create or replace function public.is_bracket_player(bid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.bracket_players bp
    where bp.bracket_id = bid and bp.player_id in (select public.my_player_ids())
  )
$$;

-- ---------------------------------------------------------------------------
-- New auth user -> profile
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, phone, full_name)
  values (
    new.id,
    new.email,
    new.phone,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only a super admin may change a role (also protects against self-promotion).
create or replace function public.guard_role_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null           -- allow SQL editor / service role
     and not public.is_super_admin() then
    raise exception 'Only a super admin can change roles';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_role
  before update on public.profiles
  for each row execute function public.guard_role_change();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.players enable row level security;
alter table public.brackets enable row level security;
alter table public.bracket_players enable row level security;
alter table public.court_assignments enable row level security;
alter table public.sms_log enable row level security;

-- profiles
create policy "read own profile or super admin reads all" on public.profiles
  for select using (id = auth.uid() or public.is_super_admin());
create policy "update own profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "super admin updates profiles" on public.profiles
  for update using (public.is_super_admin()) with check (public.is_super_admin());

-- players: the registry is shared by admins; a player can see their own record
create policy "admins read players" on public.players
  for select using (public.is_admin() or id in (select public.my_player_ids()));
create policy "admins register players" on public.players
  for insert with check (public.is_admin() and created_by = auth.uid());
create policy "creator or super admin edits players" on public.players
  for update using (created_by = auth.uid() or public.is_super_admin())
  with check (public.is_admin());
create policy "creator or super admin deletes players" on public.players
  for delete using (created_by = auth.uid() or public.is_super_admin());

-- brackets
-- created_by is checked inline (not via can_manage_bracket) so INSERT ... RETURNING
-- can see the row it just created.
create policy "managers and assigned players read brackets" on public.brackets
  for select using (created_by = auth.uid() or public.is_super_admin() or public.is_bracket_player(id));
create policy "admins create brackets" on public.brackets
  for insert with check (public.is_admin() and created_by = auth.uid());
create policy "managers update brackets" on public.brackets
  for update using (created_by = auth.uid() or public.is_super_admin())
  with check (created_by = auth.uid() or public.is_super_admin());
create policy "managers delete brackets" on public.brackets
  for delete using (created_by = auth.uid() or public.is_super_admin());

-- bracket_players
create policy "managers and self read roster rows" on public.bracket_players
  for select using (public.can_manage_bracket(bracket_id) or player_id in (select public.my_player_ids()));
create policy "managers write roster" on public.bracket_players
  for all using (public.can_manage_bracket(bracket_id)) with check (public.can_manage_bracket(bracket_id));

-- court_assignments (players read them through get_bracket_courts below)
create policy "managers read assignments" on public.court_assignments
  for select using (public.can_manage_bracket(bracket_id));
create policy "managers write assignments" on public.court_assignments
  for all using (public.can_manage_bracket(bracket_id)) with check (public.can_manage_bracket(bracket_id));

-- sms_log
create policy "managers read sms log" on public.sms_log
  for select using (public.can_manage_bracket(bracket_id));
create policy "managers write sms log" on public.sms_log
  for insert with check (public.can_manage_bracket(bracket_id));

-- ---------------------------------------------------------------------------
-- Player-facing read functions (names + NTRP only, never phone numbers)
-- ---------------------------------------------------------------------------
create or replace function public.get_bracket_roster(bid uuid)
returns table (player_id uuid, name text, ntrp numeric, status public.roster_status, is_me boolean)
language sql stable security definer set search_path = public
as $$
  select p.id, p.name, p.ntrp, bp.status, p.id in (select public.my_player_ids())
  from public.bracket_players bp
  join public.players p on p.id = bp.player_id
  where bp.bracket_id = bid
    and (public.can_manage_bracket(bid) or public.is_bracket_player(bid))
  order by p.name
$$;

create or replace function public.get_bracket_courts(bid uuid)
returns table (court_number int, team smallint, player_id uuid, name text, ntrp numeric, is_me boolean)
language sql stable security definer set search_path = public
as $$
  select ca.court_number, ca.team, p.id, p.name, p.ntrp, p.id in (select public.my_player_ids())
  from public.court_assignments ca
  join public.players p on p.id = ca.player_id
  join public.brackets b on b.id = ca.bracket_id
  where ca.bracket_id = bid
    and (
      public.can_manage_bracket(bid)
      or (public.is_bracket_player(bid) and b.assignment_status = 'confirmed')
    )
  order by ca.court_number, ca.team, p.name
$$;

-- Atomically replace a bracket's assignments with a new randomizer result.
-- payload: [{ "court_number": 1, "team": 1, "player_id": "..." }, ...]
create or replace function public.save_assignments(bid uuid, payload jsonb, warnings text[], used_mode public.randomizer_mode)
returns void
language plpgsql security invoker set search_path = public
as $$
begin
  if not public.can_manage_bracket(bid) then
    raise exception 'Not allowed to manage this bracket';
  end if;

  delete from public.court_assignments where bracket_id = bid;

  insert into public.court_assignments (bracket_id, court_number, team, player_id)
  select bid, (x ->> 'court_number')::int, (x ->> 'team')::smallint, (x ->> 'player_id')::uuid
  from jsonb_array_elements(payload) as x;

  update public.brackets
     set assignment_status = 'draft',
         assignments_confirmed_at = null,
         randomizer_warnings = coalesce(warnings, '{}'),
         mode = used_mode
   where id = bid;
end;
$$;

grant execute on function public.get_bracket_roster(uuid) to authenticated;
grant execute on function public.get_bracket_courts(uuid) to authenticated;
grant execute on function public.save_assignments(uuid, jsonb, text[], public.randomizer_mode) to authenticated;

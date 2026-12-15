-- Players look up their court by phone number, without signing in.
--
-- Returns only what the player's court card needs, for one player:
--   { player: "Name", brackets: [ { name, event_at, location, notes, format, roster_status,
--                                   posted, court, players: [ { team, name, ntrp, gender, is_me } ] } ] }
-- or null when no player has that number.
-- Only brackets that are upcoming (or started within the last 12 hours) are included, courts
-- only once the admin has confirmed them, and only the player's own court: never other
-- courts, phone numbers or ids.
create or replace function public.lookup_player_courts(p_phone text)
returns jsonb
language sql stable security definer set search_path = public
as $$
  with me as (
    select id, name from public.players where phone = p_phone limit 1
  ),
  my_brackets as (
    select b.id, b.name, b.event_at, b.location, b.notes, b.format, b.assignment_status, bp.status as roster_status
    from public.brackets b
    join public.bracket_players bp on bp.bracket_id = b.id
    join me on me.id = bp.player_id
    where b.event_at is null or b.event_at >= now() - interval '12 hours'
  ),
  my_courts as (
    select ca.bracket_id, ca.court_number
    from public.court_assignments ca
    join me on me.id = ca.player_id
  )
  select case when not exists (select 1 from me) then null else jsonb_build_object(
    'player', (select name from me),
    'brackets', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', mb.name,
        'event_at', mb.event_at,
        'location', mb.location,
        'notes', mb.notes,
        'format', mb.format,
        'roster_status', mb.roster_status,
        'posted', mb.assignment_status = 'confirmed',
        'court', case when mb.assignment_status = 'confirmed' then mc.court_number end,
        'players', case when mb.assignment_status = 'confirmed' and mc.court_number is not null then (
          select jsonb_agg(jsonb_build_object(
            'team', ca.team, 'name', p.name, 'ntrp', p.ntrp, 'gender', p.gender,
            'is_me', p.id = (select id from me)
          ) order by ca.team, p.name)
          from public.court_assignments ca
          join public.players p on p.id = ca.player_id
          where ca.bracket_id = mb.id and ca.court_number = mc.court_number
        ) end
      ) order by mb.event_at nulls last)
      from my_brackets mb
      left join my_courts mc on mc.bracket_id = mb.id
    ), '[]'::jsonb)
  ) end
$$;

revoke all on function public.lookup_player_courts(text) from public;
grant execute on function public.lookup_player_courts(text) to anon, authenticated;

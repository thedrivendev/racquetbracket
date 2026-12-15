-- Optional display name for each court, e.g. {'Center Court', 'Court 7', ''}.
-- court_labels[n] labels court n; a missing or blank entry falls back to "Court n".
alter table public.brackets
  add column if not exists court_labels text[] not null default '{}';

-- Include the player's court label in the phone lookup (same function as 20261216000200, plus court_label).
create or replace function public.lookup_player_courts(p_phone text)
returns jsonb
language sql stable security definer set search_path = public
as $$
  with me as (
    select id, name from public.players where phone = p_phone limit 1
  ),
  my_brackets as (
    select b.id, b.name, b.event_at, b.location, b.notes, b.format, b.assignment_status, b.court_labels, bp.status as roster_status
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
        'court_label', case when mb.assignment_status = 'confirmed' then nullif(trim(mb.court_labels[mc.court_number]), '') end,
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

-- Return each player's gender with their court so courts can list female players first.
-- The return type changes, so the function has to be dropped and recreated.
drop function if exists public.get_bracket_courts(uuid);

create function public.get_bracket_courts(bid uuid)
returns table (court_number int, team smallint, player_id uuid, name text, ntrp numeric, gender public.gender, is_me boolean)
language sql stable security definer set search_path = public
as $$
  select ca.court_number, ca.team, p.id, p.name, p.ntrp, p.gender, p.id in (select public.my_player_ids())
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

grant execute on function public.get_bracket_courts(uuid) to authenticated;

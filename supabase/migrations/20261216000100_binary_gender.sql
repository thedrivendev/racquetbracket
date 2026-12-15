-- Gender is now male or female only. Postgres can't drop an enum value in place, so the
-- 'nonbinary' value stays in the type but new or edited players can't use it.
-- NOT VALID: existing rows aren't checked, so this runs even if some player already has it.
alter table public.players
  add constraint players_gender_male_female check (gender in ('male', 'female')) not valid;

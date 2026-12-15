# RacquetBracket

Tennis court brackets for singles or doubles, with a court-assignment randomizer
(including **Combo mode**, which pairs players of different NTRP levels, and
**Mixed mode**, which makes female and male pairs).
Built with Next.js 16 (App Router), Supabase and Tailwind v4,
deployed on Vercel.

## Roles

| Role | Can do |
| --- | --- |
| **super_admin** | Everything: administer any bracket, manage user roles |
| **admin** | Register players; create and administer **their own** brackets |
| **player** | No account: enter their mobile number (111-111-1111) to see their own court for upcoming brackets |

Access is enforced by Postgres Row Level Security
(`supabase/migrations/20261214000000_init.sql`), not just the UI. Players see
names and NTRP ratings of others on their bracket, never phone numbers.
The phone lookup (`lookup_player_courts`, migration `20261216000200`) needs no sign-in: it
returns only that player's own court, only once courts are confirmed, and only for upcoming
brackets. Anyone who knows a player's number can see that player's court.

## How a bracket works

1. **Players** page: register players (name, mobile, gender, NTRP).
2. **New bracket**: name, singles/doubles, number of courts, date/time, location.
3. Add players from the roster → **Confirm** each (or confirm all).
4. Set the bracket's assignment mode (**Random**, **Combo** or **Mixed**) in Bracket settings → **Assign courts**. The draft is visible only to admins.
   Re-shuffle as often as you like.
5. **Confirm courts**: the courts are locked in and every player on the bracket
   can see their court, partner and opponents in the app.

**Combo mode:** every partnership (doubles) or match (singles) mixes NTRP levels.
For players at 3.0, 3.5, 3.5, the 3.0 is always paired with one of the 3.5s,
never 3.5 + 3.5. If one level makes up more than half of the players,
sit-outs are taken from that level first. If a same-level pair still can't be
avoided, the app warns you.

**Mixed mode:** female and male pairs — every partnership (doubles) or match
(singles) is one female and one male player. If one gender
outnumbers the other, the extras sit out first; a same-gender pair is made only
when a court couldn't otherwise be filled, and the app warns you.

Logic: `src/lib/randomizer.ts`, tests: `npm test`.

## Setup

### 1. Supabase
1. Create a project and run the migrations in `supabase/migrations/` in order (SQL editor, or `supabase db push`).
2. **Auth → Providers**: enable **Email**. Players don't sign in, so the Phone provider
   and an SMS service aren't needed.
3. **Auth → URL configuration**: set Site URL to your production URL and add
   `https://YOUR-DOMAIN/auth/callback` (and `http://localhost:3000/auth/callback`) to redirect URLs.
4. Create your account through the app's Admin → Sign up, then make yourself super admin in the SQL editor:
   ```sql
   update public.profiles set role = 'super_admin' where email = 'you@example.com';
   ```
   After that, promote other admins from the **Users** page.

### 2. Environment
Copy `.env.example` to `.env.local` and fill it in. On Vercel, add the same
variables under Project → Settings → Environment Variables.

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_APP_TIME_ZONE` | IANA zone for event times, e.g. `America/Chicago` |

### 3. Run
```bash
npm install
npm run dev     # http://localhost:3000
npm test        # randomizer tests
npm run build
```

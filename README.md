# RacquetBracket

Tennis court brackets for singles or doubles, with a court-assignment randomizer
(including **Combo mode**, which pairs players of different NTRP levels) and
Twilio text notifications. Built with Next.js 16 (App Router), Supabase and Tailwind v4,
deployed on Vercel.

## Roles

| Role | Can do |
| --- | --- |
| **super_admin** | Everything: administer any bracket, manage user roles |
| **admin** | Register players; create and administer **their own** brackets |
| **player** | Sign in by SMS code; view brackets they are on (matched by phone number) |

Access is enforced by Postgres Row Level Security
(`supabase/migrations/20261214000000_init.sql`), not just the UI. Players see
names and NTRP ratings of others on their bracket, never phone numbers.

## How a bracket works

1. **Players** page: register players (name, mobile, gender, NTRP).
2. **New bracket**: name, singles/doubles, number of courts, date/time, location.
3. Add players from the registry → **Confirm & text** each (or confirm all).
   Each confirmed player gets an SMS.
4. Pick **Random** or **Combo** mode → **Randomize courts**. The draft is visible only to admins.
   Re-shuffle as often as you like.
5. **Confirm courts & text players**: every assigned player gets their court,
   partner and opponents; confirmed players who sit out are told so.
   Players can now see the courts in the app.

**Combo mode:** every partnership (doubles) or match (singles) mixes NTRP levels.
For players at 3.0, 3.5, 3.5, the 3.0 is always paired with one of the 3.5s,
never 3.5 + 3.5. If one level makes up more than half of the players,
sit-outs are taken from that level first. If a same-level pair still can't be
avoided, the app warns you. Logic: `src/lib/randomizer.ts`, tests: `npm test`.

## Setup

### 1. Supabase
1. Create a project and run the migration (SQL editor, or `supabase db push`).
2. **Auth → Providers**: enable **Email** and **Phone**. Phone sign-in needs an SMS
   provider: choose Twilio and enter the same Twilio credentials.
3. **Auth → URL configuration**: set Site URL to your production URL and add
   `https://YOUR-DOMAIN/auth/callback` (and `http://localhost:3000/auth/callback`) to redirect URLs.
4. Create your account through the app's Admin → Sign up, then make yourself super admin in the SQL editor:
   ```sql
   update public.profiles set role = 'super_admin' where email = 'you@example.com';
   ```
   After that, promote other admins from the **Users** page.

### 2. Twilio
Buy a number (or create a Messaging Service). US numbers need A2P 10DLC
registration before carriers will deliver texts. Without Twilio env vars the app
still works: texts are logged as `skipped` in each bracket's SMS log.

### 3. Environment
Copy `.env.example` to `.env.local` and fill it in. On Vercel, add the same
variables under Project → Settings → Environment Variables.

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SITE_URL` | Base URL used in SMS links |
| `NEXT_PUBLIC_APP_TIME_ZONE` | IANA zone for event times, e.g. `America/Chicago` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Twilio console |
| `TWILIO_MESSAGING_SERVICE_SID` or `TWILIO_FROM_NUMBER` | Sender |

### 4. Run
```bash
npm install
npm run dev     # http://localhost:3000
npm test        # randomizer tests
npm run build
```

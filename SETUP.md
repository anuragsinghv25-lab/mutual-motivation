# Setup: Release 1 (Supabase + login)

Free on Supabase and Vercel. About 15 minutes, all from a browser.

## 1. Create the Supabase project
1. Go to supabase.com and sign in with GitHub. Create a **New project** on the Free plan.
2. Region: **Mumbai (ap-south-1)**, the closest one to both of you.
3. Save the database password somewhere safe. The app doesn't need it.

## 2. Create the tables
1. Open **SQL Editor** → **New query**.
2. Paste in the whole of `supabase/migrations/0001_release1_foundation.sql` and click **Run**.
   It's safe to run again later if you're ever unsure whether it ran.

## 3. Create the two logins (no real emails)
In **Authentication → Users → Add user → Create new user**, add:

| Email | Password | Auto Confirm User |
|---|---|---|
| `neha@example.com` | pick one, and tell Neha in person | ✅ |
| `anurag@example.com` | pick one | ✅ |

`example.com` is a reserved domain, so no email is ever sent and none of your personal details are stored.
The SQL from step 2 links each login to its side (pink for Neha, blue for you) automatically.

Then turn off sign-ups so nobody else can create an account:
**Authentication → Sign In / Providers → Allow new users to sign up → Off.**

## 4. Connect Vercel
1. In Supabase, go to **Project Settings → API** and copy the **Project URL** and the **anon public** key.
2. In Vercel, open the project, go to **Settings → Environment Variables**, and add:
   - `NEXT_PUBLIC_SUPABASE_URL`: the Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the anon key
   - `CRON_SECRET`: any long random string, e.g. from passwordsgenerator.net
3. **Deployments → ⋯ → Redeploy.**

When these variables aren't set, the app falls back to demo mode with sample data.

## 5. Keep-alive (already set up)
Supabase pauses free projects after 7 days without activity.
`vercel.json` makes Vercel call `/api/keepalive` once a day, and that call runs a tiny database query.
To check it's working, open **Vercel → Settings → Cron Jobs**. The latest run should show status 200.

## Check it works
1. Open the site and tap Momo. It now asks for a password.
2. Log in as Neha on one phone and as Anurag on another.
3. On your phone, tap **Ask to see**. Neha's phone should show "Anurag wants to see your progress".
4. Neha taps **Allow for 24h**. Her tasks, focus time and check-ins (except private ones) then appear on your phone.
5. Open **Together** on your phone. Neha's Today screen should then say "Anurag saw your day · until …". She can tap **Stop** at any time.

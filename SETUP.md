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

## 3. Create the two logins (no real emails, PIN instead of a password)
In **Authentication → Users → Add user → Create new user**, add:

| Email | Password | Auto Confirm User |
|---|---|---|
| `neha@example.com` | a **temporary 6-digit PIN**, e.g. `482913` | ✅ |
| `anurag@example.com` | a temporary 6-digit PIN | ✅ |

`example.com` is a reserved domain, so no email is ever sent and none of your personal details are stored.
The SQL from step 2 links each login to its side automatically.

**How the PIN works**
- In the app, Neha taps Momo and types the temporary PIN on the number pad.
- On her first login, the app asks her to **choose her own 6-digit PIN**, twice to confirm. From then on only she knows it, and you never see it, not even in Supabase.
- Either of you can change your PIN any time from **⚙︎ your name → Change my PIN**.
- Under the hood the PIN is the Supabase password: stored hashed, never in the code. Supabase limits how fast login attempts can be made, which protects against guessing.
- Keep Supabase's password rules at the default (**Authentication → Sign In / Providers → Email → minimum length 6, no extra requirements**), otherwise a 6-digit PIN won't be accepted.

**Forgot a PIN?** There are no real emails, so there's no "forgot password" email. Reset it in **SQL Editor** instead:
```sql
update auth.users
   set encrypted_password = extensions.crypt('123456', extensions.gen_salt('bf'))
 where email = 'neha@example.com';
update public.profiles set must_set_pin = true
 where id = (select id from auth.users where email = 'neha@example.com');
```
That sets a temporary PIN (`123456` here), and the app asks for a new one at the next login.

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
1. Open the site, tap Momo, and type the temporary PIN. Then choose your own.
2. Log in as Neha on one phone and as Anurag on another.
3. On your phone, tap **Share progress**. Neha's phone should show "Anurag wants to share progress with you 🤝".
4. Neha taps **Share for 24h**. Now you **both** see each other's tasks, focus time and check-ins (except private ones) for 24 hours.
5. Open **Together** on your phone. Neha's Today screen should then say "Anurag saw your day · until …". Either of you can tap **Stop**, and it stops for both.

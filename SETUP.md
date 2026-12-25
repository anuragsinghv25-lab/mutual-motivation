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

## 3. Logins: nothing to create by hand
You **don't** add users in Supabase. Each of you sets up your own login the first time you open the app:

1. Neha opens the link and taps **"Click here, Neha"**.
2. The app sees she has no PIN yet and asks her to **choose a 6-digit PIN** (typed twice).
3. It shows her a **private recovery code** (like `K7QM-2XPA-9HDR`) to screenshot or save in her notes.
4. She's in. You do the same through **"I'm Anurag"**.

Nobody ever learns the other person's PIN, including you as the Supabase owner: Supabase only stores a scrambled version.
The logins use `neha@example.com` / `anurag@example.com` behind the scenes. That's a reserved placeholder domain, so no email is ever sent.

**Forgot PIN:** tap **Forgot PIN?** on the PIN screen, type the recovery code, and choose a new PIN. You get a fresh recovery code, and the old one stops working.

**Lost both the PIN and the recovery code?** Use a one-time reset code. All data is kept.
1. On the PIN screen, tap **Forgot PIN? → Lost your recovery code too?**
2. Anurag (the Supabase owner) logs in to Supabase, opens **SQL Editor**, and runs:
   ```sql
   select public.issue_reset('her');   -- or 'him' for himself
   ```
   This returns a 16-character code like `2VPT-BN9Z-RY7E-8U9A`.
3. He passes the code on (a call or in person is best). Neha types it, chooses a new PIN, and gets a new recovery code.

How the reset code stays safe:
- **Only the Supabase owner can create one.** It works from the SQL Editor (behind your Supabase login) and cannot be called from the app or the internet.
- **Single use, 30 minutes:** it stops working after one use or after 30 minutes, whichever comes first.
- **5 wrong tries → 15-minute lockout.** The same applies to recovery codes.
- **Only a hash is stored**, never the code itself, never any PIN.
- **Nothing is deleted:** all tasks, check-ins and history stay.
- **Every PIN event is logged** and shown to that person under **⚙︎ → PIN activity**. If a reset code is created for someone, the app tells them on their next visit, so nobody can quietly take over the other's account.

**Protect the "protected environment":** whoever controls these three accounts controls the app, so turn on two-factor authentication on each:
- Supabase (Account → Security → Multi-factor authentication)
- Vercel (Account Settings → Authentication)
- GitHub (Settings → Password and authentication)

⚠️ Set up both PINs **soon after deploying**. Until a PIN is set, anyone who has the link could set it first.
If that ever happens, you'd notice because your real PIN wouldn't work; then run the SQL above.

**Lock down sign-ups:** **Authentication → Sign In / Providers → Allow new users to sign up → Off.**
The app creates the two logins through its own server, so it still works with sign-ups off.
Keep the password rules at the default (minimum length 6, no extra requirements) so 6-digit PINs are accepted.

## 4. Connect Vercel
1. In Supabase, go to **Project Settings → API** and copy the **Project URL**, the **anon public** key and the **service_role** key.
2. In Vercel, open the project, go to **Settings → Environment Variables**, and add:
   - `NEXT_PUBLIC_SUPABASE_URL`: the Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the anon key
   - `SUPABASE_SERVICE_ROLE_KEY`: the **service_role** key from the same page. This one is secret: it lives only on the server and is used to create the two logins and handle Forgot PIN. Never give it the `NEXT_PUBLIC_` prefix.
   - `CRON_SECRET`: any long random string, e.g. from passwordsgenerator.net
3. **Deployments → ⋯ → Redeploy.**

When these variables aren't set, the app falls back to demo mode with sample data.

## 5. Keep-alive (already set up)
Supabase pauses free projects after 7 days without activity.
`vercel.json` makes Vercel call `/api/keepalive` once a day, and that call runs a tiny database query.
To check it's working, open **Vercel → Settings → Cron Jobs**. The latest run should show status 200.

## Check it works
1. Open the site, tap Momo, choose your PIN, and save your recovery code.
2. Log in as Neha on one phone and as Anurag on another.
3. On your phone, tap **Share progress**. Neha's phone should show "Anurag wants to share progress with you 🤝".
4. Neha taps **Share for 24h**. Now you **both** see each other's tasks, focus time and check-ins (except private ones) for 24 hours.
5. Open **Together** on your phone. Neha's Today screen should then say "Anurag saw your day · until …". Either of you can tap **Stop**, and it stops for both.

---

# Setup: Releases 2 + 3 (Goal Coach)

## 1. Add the goal tables
In Supabase **SQL Editor** → **New query**, paste the whole of `supabase/migrations/0002_release2_goals.sql` → **Run**.

## 2. Get a Gemini API key
1. Go to **aistudio.google.com** and sign in with Google.
2. **Get API key → Create API key**.
3. To use the paid tier (higher limits), add billing to that Google Cloud project. For two people the cost is a few rupees a month.

## 3. Add it to Vercel
In **Vercel → Settings → Environment Variables**:
- `GEMINI_API_KEY`: the key. **Server only:** never give it the `NEXT_PUBLIC_` prefix.
- Optional: `GEMINI_MODEL` (plans; default `gemini-3.8-flash`) and `GEMINI_MODEL_FAST` (questions and weekly tasks; default `gemini-3.5-flash-lite`). If Google renames or retires a model, change these without touching code. The app also falls back to other models on its own.

Then **Redeploy**.

Without a key, the Goal Coach still works, but it uses general questions and a sample plan.

## How it works
- **Goals tab → New goal:** write the big goal and why it matters. Momo asks 4–6 questions made for that goal, then asks your hours per week and deadline, and builds a path: **phases → weeks → max 3 tasks a day**. You can ask for it lighter or harder before accepting.
- **Today** shows today's goal tasks (plus yesterday's unfinished ones).
- **Every new week**, Momo plans that week's tasks based on how last week went. It goes lighter if you finished under half, a bit more ambitious if you finished almost everything.
- **Something changed:** say what changed. Momo shows what carries over, what's dropped and what's new before you accept. Finished work is always kept. The plan becomes v2, v3… with the reason recorded.
- **Sharing:** each goal has its own "Include in sharing" switch. The other person sees it only during an accepted 24h share, and your answers to Momo's questions are never shared.
- The Gemini key is only ever used by the app's server, and only for a logged-in one of you.

---

# Release 4: companion

## 1. Run the SQL

In Supabase → SQL Editor, paste and run `supabase/migrations/0004_release4_companion.sql`
(and `0003_goal_playbooks.sql` first if you haven't). Both are safe to run twice.
Check: `/api/health` should show `companionTables: "ok"` and `playbookColumns: "ok"`.

## What's new

- **Shared question every 2–3 days.** AI-written (Gemini), light by default. You only see the other person's answer after you answer. "Go deeper" moves to the next level only when **both** of you tap it.
- **How are you feeling?** Private (only you, never sent to AI). Each feeling opens a small tool: grounding (anxious), hug + 3 good things (low), brain-dump → pick one (too much), write-and-burn (frustrated, never saved), nap timer (drained), "thinking of you" nudge (lonely). If anything typed sounds like danger, the app shows Tele-MANAS 14416 / 112 instead of anything else.
- **Nudges** appear as a banner in the app (phone push comes in R5). Max one per 10 minutes.
- **Open when… letters.** Write one for a moment ("when you doubt yourself"). The other person sees only the line until they open it; the writer gets a "letter opened" banner.
- **Real "how you seem lately"** from the last 3 weeks of tasks, goal steps, focus and check-ins, with a short daily note from Momo/Mimi (one Gemini call a day; only uses the state, your goal and step count).

---

# Release 5: notifications

## 1. Run the SQL
Supabase → SQL Editor → paste and run `supabase/migrations/0005_release5_notifications.sql` (safe to run twice).

## 2. Server keys (Vercel → Settings → Environment Variables)
`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` (a free key pair for web push; the private one stays server-only, never `NEXT_PUBLIC_`). Redeploy after adding.
Check `/api/health`: `pushTables: "ok"`, `pushKeys: true`.

## 3. On each iPhone (once)
1. Open the app in Safari → Share → **Add to Home Screen**.
2. Open **tiny steps** from the Home Screen icon and log in with your PIN (the icon app has its own login).
3. Tap **Turn on notifications** → Allow. A test notification arrives.
Settings live under your name (top-left) → Notifications. If you tapped "Don't Allow": iPhone Settings → Notifications → tiny steps.

## What notifies
- Thinking of you · share-progress offer / sharing started · new question / partner answered · new letter / your letter opened
- Optional evening reminder (~8 pm, only if you haven't done anything today)
- Quiet at night (11 pm–7 am) on by default. The lock screen never shows answers, letters or feelings.

---

# Release 6: progress + motivation nudges

Run `supabase/migrations/0006_release6_motivation.sql` in the SQL Editor (safe to run twice). It turns **Motivation nudges** on by default; each person can switch it off under their name → Notifications.

- **Progress:** tap the journey card on Today.
- **Nudges (only if nothing counts yet today):** ~8 pm a message picked for how your week is going (missed yesterday → "never miss twice", slower week → "steady the rhythm", otherwise "time for a little focus"); ~10 pm a last "2-minute day" call. Sunday ~8 pm: a weekly recap for everyone. Vercel's free cron runs within the hour, so times can drift by up to ~30 min. Quiet hours (11 pm–7 am) still apply.

---

# Release 7: brain games

Run `supabase/migrations/0007_release7_games.sql` in the SQL Editor (safe to run twice).

- **Brain break** card on Today → Brain games.
- **Today's puzzle** (same for both, new daily, rotating): mini sudoku 6×6, code breaker, make the number, what comes next. Generated from the date and built from a known answer, so it is always solvable. Your clock keeps running if you close it. One try counts.
- **Today's sprint:** 60 s of + − × ÷, the same questions for both of you. One try counts.
- **Practice sprint:** pick operations, digits (1–4) and mode (60 s blitz / 20 questions). Personal bests per setup.
- You only see the other person's time/score **after you've played** (before that: "🔒 played"). A notification tells the other person when you've played (switch: Notifications → Brain games).

---

# Release 8: find your why + real cheers

Run `supabase/migrations/0008_release8_why.sql` in the SQL Editor (safe to run twice).

- **Find your why:** a ✨ button under every goal (and inside the goal). New goals start it right after the plan is made. About 6 questions: why it matters (Momo/Mimi asks "and why does that matter?" up to twice), who else it's for, how much it matters out of 10 + "why not lower?", the day it's done, what will get in the way. Gemini turns it into a poster line, your why, an "I'm someone who…" line and 2–3 if-then plans — you edit before saving. Private unless you tick "Show my why".
- **Poster:** top of Goals. Tap to flip to your if-then plans. 📱 Wallpaper makes a lock-screen image (Share → Save Image → set as wallpaper). Weekly "still an 8/10?" check-in.
- **Reminders:** with a why, the ~8 pm nudge is written by Gemini in your own words and names what's open this week (it can also come on days you showed up if 2+ goal steps are piling up). The ~10 pm one quotes one of your own if-then plans.
- **Wins:** finished tasks, goal steps and 25+ min focus sessions. Tap 🤍 on the other person's win to cheer — they get a notification and see "💗 cheered".

---

# Release 9: accounts & companions

## 1. Run the SQL (right after the deploy finishes)
Supabase → SQL Editor → paste and run `supabase/migrations/0009_release9_companions.sql` (safe to run twice).
It keeps all of Anurag's and Neha's data and:
- gives them usernames **@anurag** and **@neha**,
- sets their account emails to their Gmail addresses (so "Continue with Google" opens the same account),
- makes them each other's companion.
Check `/api/health`: `companionsTables: "ok"`, `activePairs: 1`.

## 2. Turn on "Continue with Google" (free, ~10 minutes)
1. Google Cloud Console → APIs & Services → **OAuth consent screen**: External, app name "tiny steps", your email. Publish it (or add testers).
2. **Credentials → Create credentials → OAuth client ID → Web application**.
   Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
3. Supabase → **Authentication → Sign In / Providers → Google**: paste the Client ID and Client secret, enable.
4. Supabase → **Authentication → URL Configuration**: Site URL `https://damn-motivation.vercel.app` (later `https://app.inscapio.in`), and add both to Redirect URLs.
Until this is done, the Google button shows a friendly message and @username + PIN works.

## How people join
- **New person:** you tap Together → *Invite on WhatsApp* → they open the link → sign up (Google or @username + PIN) → *Accept*.
- **Already on the app:** Together → type their exact email or @username → *Send*. They get a notification and a prompt next time they open the app.
- Declines are never announced; requests expire after 7 days; *Block* stops future requests. Either person can end a companionship; sharing stops at once and everyone keeps their own data.
- Lost PIN AND recovery code: in the SQL Editor run `select public.issue_reset_for('username');` and give the person the code (works once, 30 minutes).

---

# Release 11: beta (30 people)

Run `supabase/migrations/0010_release11_beta.sql` in the SQL Editor (safe to run twice).

- **30-person cap:** new sign-ups stop at 30 accounts ("The beta is full"). Change with the Vercel env var `MAX_USERS`.
- **AI limits:** 120 AI calls per person per day (a goal plan or the why chat uses ~5–10), and 2,500 for the whole app per day as a safety net. Change with `AI_PER_PERSON_PER_DAY` / `AI_WHOLE_APP_PER_DAY`. `/api/health` shows `aiCallsToday` and `people`.
- **Feedback:** the Review button saves to the `feedback` table — read it in Supabase → Table Editor → feedback.
- **Privacy page:** `/privacy`. **Delete my account:** tap your name → Delete my account (type your @username).
- **Link preview:** WhatsApp shows the Momo & Mimi card (`/og.jpg`) for the app link and invite links.

## Waitlist
Run `supabase/migrations/0011_waitlist.sql`. When 30 accounts exist, "Create account" opens a waitlist form (name, optional email, optional goal) and shows "You're on the waitlist 💛". Read it in Supabase → Table Editor → waitlist. To let people in, raise `MAX_USERS` in Vercel and message them (emails come later).

## Focus timer notifications (0012)
Run `supabase/migrations/0012_focus_timer.sql` in the SQL Editor. It creates `focus_timers`
and a once-a-minute Supabase job (pg_cron + pg_net) that calls `/api/push/focus` **only when a
timer has ended**. That route logs the session and sends "⏰ 25 min focus done!" to your phone,
even if the app is closed. Check the job: `select jobname, schedule from cron.job;`

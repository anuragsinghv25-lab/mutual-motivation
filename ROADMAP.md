# Roadmap

| Release | What you get | Supabase | Gemini |
|---|---|---|---|
| **R0 · Prototype** ✅ | The whole look and flow, running on sample data | – | – |
| **R1 · Foundation** ✅ code ready | PIN login: each person sets their own 6-digit PIN on first open (nobody else ever knows it), with a private recovery code for Forgot PIN, real tasks, focus sessions, check-ins (private by default). **Sharing:** progress is private until one of you taps *Share progress* and the other accepts. You then **both** see each other for 24 hours, and either can stop early. "Seen" receipts, cheers, live "studying now", daily keep-alive | **Set up now** (SETUP.md) | – |
| **R2 · Goal Coach** ✅ code ready | Write a big goal → Momo asks 5–7 questions → phases → weekly targets → max 3 daily tasks fed into Today. A per-goal "share with partner" switch | new tables | **Add key here** |
| **R3 · Plans that adapt** ✅ weekly planning + “Something changed” (rhythm & pep talks → R4) | Sunday letter with an auto-adjusted next week; a "Something changed" button that re-plans while keeping finished work (plan v1 → v2); nightly rhythm read (pg_cron); personal pep talks | cron job | weekly + replan |
| **R4 · Momo's corner** ✅ | Private feelings check-in with a matching tool (breathing, grounding, brain-dump, rest, nudge), "Open when" letters (text), a question every 2–3 days | new tables | questions, pep talks |
| **R5 · Notifications** ✅ | Real phone notifications (iPhone: Add to Home Screen, then allow): thinking-of-you, share offers, new question / answered, letters, optional 8 pm reminder, quiet hours, per-type switches. Lock screen never shows private text. WhatsApp shortcut for "thinking of you" | new tables | – |
| **R6 · Progress + motivation** ✅ | Progress tab from the journey card: this week vs last (focus sessions, minutes, days showed up), focus chart + 8-week trend, finished vs stopped early, best time of day, habit-strength curve with "What's the 66 days?" explainer, 12-week consistency calendar, comebacks, goal progress, "both of us" while sharing. Motivation notifications: ~8 pm if today is empty (never-miss-twice / slower-week / start-focusing messages), ~10 pm last call, Sunday weekly recap | small SQL | – |
| **R7 · Brain games** ✅ | Math sprint (pick operations, digits, mode; personal bests; race each other) and a daily reasoning puzzle (same for both, generated and checked by code) | new tables | – |
| **R8 · Find your why** ✅ | Why chat, poster + wallpaper, why-based reminders, real wins + cheers | small SQL | – |
| **R9 · Accounts & companions** ✅ | Google or @username + PIN sign-up, WhatsApp invite links, add by exact email/@username, accept/decline/block, in-app prompt + notifications, end companionship, solo mode basics (journal prompts), pick Mimi or Momo | big SQL | – |
| **R10 · Solo mode + getting started** ✅ | Momo/Mimi as a full companion for solo users, first-run tour for new users | – | – |
| **R11 · Beta launch** ✅ | Landing page + link preview, privacy page, delete account, per-person AI limits, invite-only codes, in-app feedback | – | – |
| **Later** | Offline support, final UI pass | – | – |

## Gemini setup (at R2)
1. Go to aistudio.google.com, then **Get API key** → **Create API key**.
2. In Vercel → Environment Variables, add `GEMINI_API_KEY`. Keep it server-side only: **never** give it the `NEXT_PUBLIC_` prefix.
3. The app calls Gemini only from its own server routes (`/api/coach/*`), with structured JSON output, so plans save straight into Supabase.

# tiny steps 🌱

A two-person discipline and motivation app: tiny daily tasks, focus side by side, progress you choose to share with each other (24h at a time), and Momo, a mascot that reads your rhythm and sends comfort when you need it.

**Status: Release 1.** Login and real shared data run on Supabase. Without Supabase env vars it falls back to demo mode on sample data.

- Setup: [SETUP.md](SETUP.md)
- Release plan: [ROADMAP.md](ROADMAP.md)

## Flow

1. Loading screen
2. Momo says hi → "Click here, Neha" → the app turns into her pink mode (there's a small "I'm Anurag" link for the blue mode)
3. A short 5-step journey
4. The app, with 4 tabs:
   - **Today**: rhythm chip, 66-day journey (her garden / his skyline), 3 tasks with a "2-min day" option, partner card, night check-in
   - **Focus**: timer you hold to start, "Anurag is focusing → Join", minutes focused today
   - **Together**: share progress with each other (once both agree, for 24h), weekly focus bars, partner's day, a question every 2–3 days (answers hidden until both reply), wins, Sunday letter
   - **Momo**: how you seem lately, preview of each rhythm state, swipeable comfort cards, a full-screen breathing hug

The top bar has two prototype-only buttons: peek at the other person's side, and **💬 Review**, which sends feedback over WhatsApp.

## Stack

- Next.js 16 (App Router) + React 19 + Tailwind v4
- [Astryx](https://github.com/meta/astryx) (Meta): the theme provider and the `BottomSheet` used for check-in and review
- [React Bits](https://github.com/DavidHDev/react-bits): SoftAurora, BlurText, ShinyText, CountUp, LatticeLoader, SpringCheck, HoldButton, PulseHeart, SquishSwitch, ClickSpark, Stack (copied into `src/components/bits`, MIT + Commons Clause)
- Motion for animation, Hugeicons for icons, Nunito (her) and Space Grotesk (him) fonts

## Run

```bash
npm install
npm run dev
```

Deploy: import the repo on Vercel. No env vars are needed yet.

## Next

- Supabase: auth for 2 users, tasks, check-ins, focus sessions, Realtime presence, nightly rhythm job
- Gemini: questions at the right depth, comfort and fresh-start messages, goal breakdown
- PWA push notifications (needs Add to Home Screen on iPhone)

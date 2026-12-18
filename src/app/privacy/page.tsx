import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Privacy · tiny steps' };

const sections: { h: string; p: string[] }[] = [
  {
    h: 'Who runs this',
    p: ['tiny steps is a free, personal beta built by Anurag for up to 30 people. There are no ads and nothing is sold.'],
  },
  {
    h: 'What is stored',
    p: [
      'Your name, @username and chosen mascot. Your Gmail address only if you sign in with Google. Your PIN is stored by Supabase as a secure hash — nobody can read it, including the app owner.',
      'What you add: tasks, goals and plans, focus sessions, check-ins, feelings, journal and question answers, letters, your “why”, game scores, and feedback.',
      'If you turn on notifications, your phone’s push address so we can send them.',
    ],
  },
  {
    h: 'Who can see it',
    p: [
      'You. Your companion sees only what is shared both ways: progress during a 24-hour share, question answers after you have both answered, letters you send, your why only if you tick “show my why”, and daily game results after they play too.',
      'Feelings check-ins, private notes and solo journal answers are visible only to you.',
      'As with any app, the owner technically has access to the database. He commits not to read personal content, and to look only at what is needed to fix a problem you report.',
    ],
  },
  {
    h: 'Services the app uses',
    p: [
      'Supabase (database and sign-in), Vercel (hosting), and Apple/Google push services (only the short notification text).',
      'Google Gemini writes goal plans, questions and reminder messages. It receives your goal details and your why answers. Feelings, private notes and journal answers are never sent to the AI.',
    ],
  },
  {
    h: 'Your choices',
    p: [
      'Turn notifications or individual reminder types off any time. Hide your email from companion search. End a companionship whenever you want.',
      'Delete your account (tap your name → Delete my account). This permanently removes your login and everything you added.',
    ],
  },
  { h: 'Questions', p: ['Use the Review button in the app — it goes straight to Anurag.'] },
];

export default function Privacy() {
  return (
    <main className="mx-auto max-w-xl px-6 py-10 text-[15px] leading-relaxed text-[#2b2430]">
      <Link href="/" className="text-sm font-bold underline underline-offset-4">
        ← Back to the app
      </Link>
      <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Privacy</h1>
      <p className="mt-1 text-sm text-[#6b6270]">Plain-language version · last updated 18 December 2026</p>
      {sections.map((s) => (
        <section key={s.h} className="mt-7">
          <h2 className="text-lg font-extrabold">{s.h}</h2>
          {s.p.map((x, i) => (
            <p key={i} className="mt-2">
              {x}
            </p>
          ))}
        </section>
      ))}
    </main>
  );
}

// Sample data for the prototype. Everything here gets replaced by Supabase later.

export type Rhythm = 'thriving' | 'steady' | 'slipping' | 'struggling' | 'comeback';

export interface Task {
  id: string;
  text: string;
  done: boolean;
}

export const sampleTasks: Record<'her' | 'him', Task[]> = {
  her: [
    { id: 't1', text: 'Revise chapter 4 notes', done: true },
    { id: 't2', text: '20 practice questions', done: false },
    { id: 't3', text: 'Read 10 pages', done: false },
  ],
  him: [
    { id: 't1', text: 'Write 2 user stories', done: true },
    { id: 't2', text: 'SQL practice — 30 min', done: true },
    { id: 't3', text: 'Apply to 1 role', done: false },
  ],
};

/** What each person sees about the *other* person (once they allow it). */
export const partnerToday = {
  her: { tasksDone: 2, tasksTotal: 3, focusMin: 85, note: 'Finally cracked joins 🎉', energy: 4, studyingNow: true, studyingFor: 23 },
  him: { tasksDone: 1, tasksTotal: 3, focusMin: 50, note: 'Chapter 4 done, brain is tired', energy: 3, studyingNow: false, studyingFor: 0 },
};

export const journeyDay = { her: 12, him: 12, total: 66 };

/** Focus minutes for the last 7 days, [you, partner]. */
export const week = {
  labels: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  her: [60, 95, 40, 110, 0, 75, 50],
  him: [80, 70, 120, 45, 90, 30, 85],
};

export const questionOfDay = {
  level: 1,
  text: 'What’s one small thing that made you smile this week?',
};

export const wins = [
  { who: 'partner', text: 'Finished the mock test', ago: '2h' },
  { who: 'you', text: '3-day streak again', ago: 'yesterday' },
  { who: 'partner', text: 'Got shortlisted 👀', ago: '2d' },
];

/** Original comfort lines (written for this app, no copyrighted quotes). */
export const comfortCards = [
  { kind: 'hug', title: 'A warm hug', body: 'Come here. You don’t have to be strong right now. Breathe in… and out. You’re doing better than you think.' },
  { kind: 'quote', title: 'Slow is still forward', body: 'A seed doesn’t rush. It just keeps growing quietly until one day it blooms.' },
  { kind: 'quote', title: 'Rest is allowed', body: 'Tired doesn’t mean failing. Even the moon takes days off to be whole again.' },
  { kind: 'quote', title: 'One tiny step', body: 'Not the whole staircase. Just the next step. That’s enough for today.' },
  { kind: 'quote', title: 'You came back', body: 'Missing a day is human. Coming back is brave. Welcome back.' },
];

export const rhythms: Record<Rhythm, { emoji: string; label: string; read: string; response: string; action: string }> = {
  thriving: {
    emoji: '🌱',
    label: 'Thriving',
    read: 'All 3 tasks, 5 days in a row, focus time up.',
    response: 'Look at you go! Want to try one slightly bigger goal tomorrow?',
    action: 'Level up tomorrow',
  },
  steady: {
    emoji: '🙂',
    label: 'Steady',
    read: 'Showing up most days, right around your normal.',
    response: 'Quiet consistency is the real magic. Keep the rhythm.',
    action: 'Keep going',
  },
  slipping: {
    emoji: '🌧',
    label: 'Slipping',
    read: 'Fewer tasks than usual, check-ins getting later.',
    response: 'Let’s make tomorrow lighter — just one task. Small wins count.',
    action: 'Make tomorrow tiny',
  },
  struggling: {
    emoji: '💛',
    label: 'Need a hug',
    read: 'A few quiet days and shorter notes.',
    response: 'No tasks today. Just this hug, a glass of water, and some sleep. Tomorrow is new.',
    action: 'Open a hug',
  },
  comeback: {
    emoji: '🔁',
    label: 'Comeback',
    read: 'Back after a few days away.',
    response: 'YOU CAME BACK. That’s the hardest part, and you just did it. 🎉',
    action: 'Fresh start',
  },
};

export const journeySlides = [
  { icon: 'tasks', title: 'Tiny steps, every day', body: '3 tasks max. Rough day? A 2-minute minimum still counts.' },
  { icon: 'focus', title: 'Focus, phone down', body: 'A timer for the work that matters. With a companion, see when they’re focusing too.' },
  { icon: 'restart', title: 'Missed a day? No drama', body: 'Never miss twice. Every Monday is a fresh start.' },
  { icon: 'heart', title: 'Your buddy gets you', body: 'Reads your rhythm and sends comfort when you need it.' },
  { icon: 'grow', title: 'Solo or with a companion', body: 'Start on your own with your mascot, or invite someone. Sharing is always both-ways and only for 24 hours.' },
];

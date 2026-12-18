import 'server-only';

// Levels go deeper only when BOTH people opt in (the lower of the two is used).
export const LEVELS = {
  1: 'Light and fun: everyday moments, small joys, favourites, funny memories. Nothing heavy.',
  2: 'Personal: dreams, values, what drives you, growth, things you are proud of, how you like to be supported.',
  3: 'Deeper: fears and hopes, what you have learned about yourself, what you appreciate about the other person, how you want to grow together. Warm, never invasive, no pressure about labels or the future of the relationship.',
} as const;

export const FALLBACK: Record<1 | 2 | 3, string[]> = {
  1: [
    'What’s one small thing that made you smile this week?',
    'What’s a song you’ve had on repeat lately?',
    'If today had a title, what would it be?',
    'What’s a snack you could eat every day?',
    'What’s the best thing you learned this week, however tiny?',
  ],
  2: [
    'What’s something you’re quietly proud of this month?',
    'What does a perfect productive day look like for you?',
    'What’s one dream you haven’t told many people?',
    'When you’re stressed, what actually helps you?',
    'Which habit would change your life most if it stuck?',
  ],
  3: [
    'What’s a fear you’re slowly getting braver about?',
    'What’s something you’ve learned about yourself this year?',
    'What’s one thing the other person does that helps you more than they know?',
    'What would you tell yourself from a year ago?',
    'How can the other person support you best on a bad day?',
  ],
};

export const questionSchema = {
  type: 'object',
  properties: { question: { type: 'string' } },
  required: ['question'],
};

export function questionPrompt(level: 1 | 2 | 3, recent: string[], solo = false) {
  return `${
    solo
      ? 'Write ONE short journal prompt for a person who uses a small app to stay disciplined and motivated. Only they will read their answer.'
      : "Write ONE question for two companions who use a small app to stay disciplined and motivate each other. Both will answer it separately and see each other's answer afterwards."
  }
Depth: ${LEVELS[level]}
Rules: under 18 words, warm, curious, easy to answer in a sentence or two, no yes/no questions, no romance pressure, no labels ("couple", "relationship"), not about their app.
Do not repeat or closely resemble these recent questions:
${recent.map((q) => `- ${q}`).join('\n') || '- (none yet)'}
Return {"question": "..."}.`;
}

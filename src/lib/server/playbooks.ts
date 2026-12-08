import 'server-only';

// Goal playbooks: built-in coaching know-how for common big goals.
// The right playbook is picked for each goal and its questions + guidance are
// fed to Gemini, so plans follow what actually works for that kind of goal.

export type GoalType = 'job_switch' | 'exam' | 'skill' | 'project' | 'habit' | 'general';

export interface PlaybookQuestion {
  id: string;
  question: string;
  options: string[];
  multi: boolean;
}

export interface Playbook {
  type: GoalType;
  label: string;
  emoji: string;
  keywords: RegExp;
  /** always asked first, in this order */
  core: PlaybookQuestion[];
  /** what a great coach checks to find the gap */
  gapLens: string;
  /** parallel work streams a good plan mixes every week */
  tracks: string[];
  /** expert guidance for the plan */
  guidance: string;
}

export const PLAYBOOKS: Playbook[] = [
  {
    type: 'job_switch',
    label: 'Job switch',
    emoji: '💼',
    keywords: /\b(job|switch|role|career|hire|hired|interview|resume|cv|offer|company|position|promotion|placement|analyst|engineer|developer|manager|designer)\b/i,
    core: [
      { id: 'current_role', question: 'What do you do right now?', options: ['Business / functional analyst', 'Developer / engineer', 'Testing / QA', 'Support / operations', 'Student / fresher', 'Non-tech role'], multi: false },
      { id: 'experience', question: 'How many years of work experience?', options: ['0–1', '2–3', '4–6', '7–10', '10+'], multi: false },
      { id: 'target_role', question: 'Which role are you aiming for?', options: ['Product analyst / PM', 'Data / business analyst', 'Software engineer', 'Consulting', 'Same role, better company', 'Not sure yet'], multi: true },
      { id: 'target_company', question: 'What kind of company?', options: ['Product startup', 'Big tech / MNC product', 'Consulting / services', 'Govt / PSU', 'Remote / abroad', 'Any good fit'], multi: true },
      { id: 'skills', question: 'Skills you already have (pick all)', options: ['Requirements / user stories', 'SQL', 'Excel / dashboards', 'Python', 'Domain knowledge', 'Stakeholder management', 'APIs / system design basics'], multi: true },
      { id: 'resume', question: 'Where is your resume / LinkedIn?', options: ['Up to date & strong', 'Exists but outdated', 'Needs a full rewrite', 'No LinkedIn presence'], multi: false },
      { id: 'proof', question: 'Do you have proof of work for the target role?', options: ['Projects / case studies ready', 'Some work, not presentable', 'Nothing yet'], multi: false },
      { id: 'interviews', question: 'How are interviews going so far?', options: ['Haven’t started applying', 'Applying, no calls', 'Getting calls, not clearing', 'Reaching final rounds'], multi: false },
      { id: 'apply_style', question: 'How do you plan to get interviews?', options: ['Cold apply on job portals', 'Referrals', 'Cold emails / LinkedIn DMs to hiring managers', 'Recruiters / consultancies', 'Not sure'], multi: true },
      { id: 'constraints', question: 'Anything to plan around?', options: ['Notice period', 'Long work hours', 'Want to stay in my city', 'Need to switch fast', 'Nothing special'], multi: true },
    ],
    gapLens:
      'Compare their current role, experience and skills with what the target role at the target companies expects. Check: hard skills (e.g. SQL, metrics, analytics, product sense, system design, coding), proof of work (case studies, portfolio, GitHub), resume/LinkedIn positioning, interview readiness (case/product/behavioural/technical rounds) and pipeline (number and quality of applications, referrals). Name the 3–6 biggest gaps and the strengths to lean on.',
    tracks: ['Skills', 'Proof of work', 'Resume & LinkedIn', 'Interview prep', 'Applications', 'Networking'],
    guidance: `Job-switch coaching that works:
- Close the 1–3 most important skill gaps first, by DOING (small practice problems, mini projects), not just watching courses.
- Build 1–3 proof-of-work pieces aimed at the target role (case study, analysis, product teardown, small project) and put them on GitHub/Notion/LinkedIn.
- Rewrite the resume for the target role: impact bullets (action + metric + result), keywords from 5–10 real job posts, one page if under ~8 years of experience. Update LinkedIn headline, about and featured.
- Start applying EARLY (by week 2–3), don't wait to feel "ready". Weekly targets, e.g. 5–10 quality applications, 3–5 referral asks, 3–5 cold messages to hiring managers. Track them.
- Interview prep in rotation: role-specific rounds (case / product sense / SQL / technical), behavioural stories in STAR format (prepare 6–8 stories), and at least one mock interview per week once applying (peer, mentor, or self-recorded).
- Review weekly: response rate. Few calls → fix resume/targeting. Calls but no offers → more mocks and feedback.
- Respect their notice period and work hours; never more than 3 tasks a day.`,
  },
  {
    type: 'exam',
    label: 'Exam',
    emoji: '📚',
    keywords: /\b(exam|test|semester|cgpa|gpa|marks|score|upsc|gate|cat|gre|gmat|ielts|toefl|neet|jee|board|certification|certificate|paper)\b/i,
    core: [
      { id: 'exam', question: 'Which exam, and when is it?', options: ['University / semester', 'Competitive (GATE, CAT, UPSC…)', 'Language test (IELTS, GRE…)', 'Professional certification'], multi: false },
      { id: 'target', question: 'What score would feel like success?', options: ['Just pass comfortably', 'Top 25%', 'Top 10%', 'A specific score / rank'], multi: false },
      { id: 'syllabus', question: 'How much of the syllabus is covered?', options: ['Haven’t started', 'Under a third', 'About half', 'Mostly done, need revision'], multi: false },
      { id: 'weak', question: 'Which parts feel weakest?', options: ['Concepts / theory', 'Numericals / problem solving', 'Memorising', 'Time management in the exam', 'Writing answers'], multi: true },
      { id: 'resources', question: 'What do you study from?', options: ['Class notes', 'Standard books', 'Online course / videos', 'Previous papers', 'Coaching'], multi: true },
      { id: 'mocks', question: 'Have you taken mock tests?', options: ['Not yet', 'A few', 'Regularly'], multi: false },
    ],
    gapLens: 'Compare syllabus coverage, weak areas and mock performance with the target score and the time left. Name the subjects/topics with the biggest score upside.',
    tracks: ['Learn', 'Practice', 'Revise', 'Mock tests'],
    guidance: `Exam coaching that works:
- Map the syllabus to weeks; high-weight and weak topics first.
- Active recall and spaced revision (revisit each topic after ~1 day, 1 week, 3 weeks), not re-reading.
- Solve previous years' papers early to learn the pattern; full timed mocks every week in the last third, each followed by error analysis.
- Keep a short "mistakes notebook" and one-page summaries per topic.
- Final 1–2 weeks: revision and mocks only, no new topics.`,
  },
  {
    type: 'skill',
    label: 'New skill',
    emoji: '🛠️',
    keywords: /\b(learn|skill|course|python|sql|excel|coding|language|guitar|design|ui|ux|data|ai|ml|spanish|french|german|japanese|drawing|writing)\b/i,
    core: [
      { id: 'why_skill', question: 'What will you use this skill for?', options: ['My job', 'A job switch', 'A personal project', 'Pure interest'], multi: true },
      { id: 'level', question: 'Your level right now?', options: ['Never tried', 'Tried a little', 'Can do basics', 'Intermediate'], multi: false },
      { id: 'proof', question: 'How will you know you’ve got it?', options: ['Build a project', 'Pass a test / certificate', 'Use it at work', 'Teach someone'], multi: true },
      { id: 'style', question: 'How do you learn best?', options: ['Videos', 'Reading', 'Doing exercises', 'Building something real'], multi: true },
    ],
    gapLens: 'Compare their level with what "done" means. Name the sub-skills to learn in order.',
    tracks: ['Learn', 'Practice', 'Build'],
    guidance: `Skill coaching that works: learn just enough, then practise immediately (70% doing, 30% learning). Short daily reps beat long weekly sessions. Build one small real project by the halfway point and a bigger one at the end. Get feedback from someone or a community.`,
  },
  {
    type: 'project',
    label: 'Project',
    emoji: '🚀',
    keywords: /\b(build|launch|app|website|startup|business|side project|product|blog|channel|youtube|book|portfolio)\b/i,
    core: [
      { id: 'what', question: 'What exactly will exist when it’s done?', options: ['An app / website live', 'First paying users', 'A finished book / course', 'A portfolio piece'], multi: false },
      { id: 'stage', question: 'Where is it now?', options: ['Just an idea', 'Planned', 'Half built', 'Built, not launched'], multi: false },
      { id: 'blockers', question: 'What usually blocks you?', options: ['Too many ideas', 'Perfectionism', 'Missing a skill', 'No time', 'Fear of showing it'], multi: true },
    ],
    gapLens: 'Compare the current stage with the finished outcome. Name the missing pieces and the riskiest assumption.',
    tracks: ['Build', 'Ship', 'Get feedback'],
    guidance: `Project coaching that works: define the smallest version worth shipping, ship something visible in the first 2–3 weeks, then iterate on real feedback. Timebox perfectionism. Weekly demo to yourself or the partner.`,
  },
  {
    type: 'habit',
    label: 'Habit',
    emoji: '🌱',
    keywords: /\b(habit|daily|every day|wake|sleep|read|reading|journal|meditat|routine|walk|gym|fitness|run|workout)\b/i,
    core: [
      { id: 'when', question: 'When in the day will it happen?', options: ['Morning', 'Lunch', 'After work', 'Before bed'], multi: false },
      { id: 'cue', question: 'What will it follow (your cue)?', options: ['After coffee/tea', 'After brushing', 'After work ends', 'After dinner'], multi: false },
      { id: 'past', question: 'What made it stop before?', options: ['Too ambitious', 'Busy days', 'Got bored', 'Forgot'], multi: true },
    ],
    gapLens: 'Compare the routine they have with the habit they want. Find the smallest starting version.',
    tracks: ['Do it', 'Reflect'],
    guidance: `Habit coaching that works: start tiny (2 minutes), tie it to an existing cue ("after X, I will Y"), never miss twice, grow slowly every week. Habits take about two months on average. Keep health advice general; no medical claims.`,
  },
];

export const GENERAL: Playbook = {
  type: 'general',
  label: 'Goal',
  emoji: '🎯',
  keywords: /$^/,
  core: [
    { id: 'done', question: 'What would “done” look like?', options: ['A result I can show', 'A new habit', 'A number I hit', 'Feeling confident'], multi: false },
    { id: 'start', question: 'Where are you starting from?', options: ['Total beginner', 'Know the basics', 'Halfway there', 'Just need polish'], multi: false },
    { id: 'block', question: 'What usually gets in the way?', options: ['Low energy after work', 'Phone / distractions', 'Not knowing what’s next', 'Losing motivation'], multi: true },
  ],
  gapLens: 'Compare where they are with what done looks like.',
  tracks: ['Learn', 'Do', 'Review'],
  guidance: 'Start gentle, get early wins, review weekly.',
};

export function playbookFor(type: string | undefined): Playbook {
  return PLAYBOOKS.find((p) => p.type === type) ?? GENERAL;
}

/** Quick guess from words in the goal (used when Gemini isn't available). */
export function guessType(goal: string): GoalType {
  return PLAYBOOKS.find((p) => p.keywords.test(goal))?.type ?? 'general';
}

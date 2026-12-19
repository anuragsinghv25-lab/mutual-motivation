// Setup check: says which parts are wired up. Reveals no keys or personal data.
import { MAX_USERS } from '@/lib/server/limits';
import { admin, cleanUrl } from '@/lib/server/admin';
import { askJson, hasGemini, recentErrors, type AskMeta } from '@/lib/server/gemini';
import { planPrompt, planSchema, COACH_SYSTEM, normalisePlan, type PlanDraft } from '@/lib/server/coach';

export const maxDuration = 120;

export async function GET(request: Request) {
  const sb = admin();
  const out: Record<string, string | boolean | number> = {
    supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    publicKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    serverKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    urlWasClean: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() === cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    serverKeyType: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim().startsWith('sb_secret_') ? 'secret' : process.env.SUPABASE_SERVICE_ROLE_KEY?.trim().startsWith('eyJ') ? 'legacy-jwt' : 'unknown',
  };
  if (!sb) return Response.json(out);

  const tables = await sb.from('profiles').select('side', { count: 'exact', head: true });
  out.tables = tables.error ? `missing (${tables.error.code ?? tables.error.message})` : 'ok';
  out.profiles = tables.count ?? 0;

  const codes = await sb.from('recovery_codes').select('side', { count: 'exact', head: true });
  out.recoveryTable = codes.error ? 'missing' : 'ok';

  const goals = await sb.from('goals').select('id', { count: 'exact', head: true });
  out.goalTables = goals.error ? 'missing — run 0002_release2_goals.sql' : 'ok';
  const playbook = await sb.from('goals').select('goal_type', { head: true });
  out.playbookColumns = playbook.error ? 'missing — run 0003_goal_playbooks.sql' : 'ok';
  const r4 = await sb.from('letters').select('id', { count: 'exact', head: true });
  out.companionTables = r4.error ? 'missing — run 0004_release4_companion.sql' : 'ok';
  const push = await sb.from('push_subscriptions').select('id', { count: 'exact', head: true });
  out.pushTables = push.error ? 'missing — run 0005_release5_notifications.sql' : 'ok';
  out.pushDevices = push.count ?? 0;
  out.pushKeys = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
  const games = await sb.from('game_scores').select('id', { head: true });
  out.gamesTables = games.error ? 'missing — run 0007_release7_games.sql' : 'ok';
  const why = await sb.from('goal_whys').select('goal_id', { head: true });
  out.whyTables = why.error ? 'missing — run 0008_release8_why.sql' : 'ok';
  const pairs = await sb.from('companionships').select('id', { count: 'exact', head: true }).eq('status', 'active');
  out.companionsTables = pairs.error ? 'missing — run 0009_release9_companions.sql' : 'ok';
  out.activePairs = pairs.count ?? 0;
  const usage = await sb.from('ai_usage').select('calls').eq('day', new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));
  out.betaTables = usage.error ? 'missing — run 0010_release11_beta.sql' : 'ok';
  out.aiCallsToday = (usage.data ?? []).reduce((a, r) => a + (r.calls as number), 0);
  const people = await sb.from('profiles').select('id', { count: 'exact', head: true }).not('username', 'is', null);
  out.people = `${people.count ?? 0} / ${MAX_USERS}`;
  const wait = await sb.from('waitlist').select('id', { count: 'exact', head: true });
  out.waitlist = wait.error ? 'missing — run 0011_waitlist.sql' : (wait.count ?? 0);
  out.geminiKey = Boolean(process.env.GEMINI_API_KEY);

  const users = await sb.auth.admin.listUsers({ page: 1, perPage: 10 });
  out.authAdmin = users.error ? `error (${users.error.status ?? ''} ${users.error.message})` : 'ok';
  out.logins = users.data?.users?.length ?? 0;

  // ?gemini=1 → one tiny real call, to prove the key and model work
  if (hasGemini() && new URL(request.url).searchParams.get('gemini') === '1') {
    try {
      const r = await askJson<{ ok: boolean }>({
        system: 'Reply with JSON only.',
        prompt: 'Return {"ok": true}.',
        schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] },
      });
      out.gemini = r.ok ? 'ok' : 'odd reply';
    } catch (e) {
      out.gemini = `error: ${(e as Error).message.replace(/AIza[\w-]+/g, '***').slice(0, 300)}`;
    }
  }
  // ?plan=1 → time a real plan build for a sample job-switch goal (diagnostics)
  if (hasGemini() && new URL(request.url).searchParams.get('plan') === '1') {
    let m: AskMeta | null = null;
    const t0 = Date.now();
    try {
      const raw = await askJson<PlanDraft>({
        system: COACH_SYSTEM,
        prompt: planPrompt({
          goal: 'Switch to a product analyst role',
          answers: [{ question: 'What do you do right now?', answer: 'Business analyst, 5 years' }],
          hoursPerWeek: 6,
          totalWeeks: 12,
          startDay: new Date().toISOString().slice(0, 10),
          type: 'job_switch',
        }),
        schema: planSchema,
        smart: true,
        budgetMs: 100_000,
        meta: (x) => (m = x),
      });
      const plan = normalisePlan(raw, 12);
      out.plan = `ok: ${plan.phases.length} phases, ${plan.tasks.length} tasks`;
    } catch (e) {
      out.plan = `error: ${(e as Error).message.slice(0, 300)}`;
    }
    out.planMs = Date.now() - t0;
    if (m) out.planModel = (m as AskMeta).model;
    if (recentErrors.length) out.geminiErrors = recentErrors.join(' | ');
  }
  return Response.json(out);
}

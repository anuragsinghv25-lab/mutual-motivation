// The app calls this right after something happens. The server checks it really
// happened (in the database, by this person) before notifying the other person,
// so nobody can send made-up notifications. Never includes private text.
import { caller, fail, json } from '@/lib/server/coach';
import { notify, underDailyLimit, companionOf } from '@/lib/server/push';

const RECENT = () => new Date(Date.now() - 10 * 60_000).toISOString();

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const { sb, user } = who;
  const body = await request.json().catch(() => ({}));
  const kind = String(body.kind ?? '');
  const id = typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : null;
  if (!(await underDailyLimit(sb, user.id))) return json({ sent: 0, skipped: 'daily limit' });

  const me = user.display_name;

  // ── companion requests: answers never reveal whether a person exists ──
  if (kind === 'companion_request') {
    if (id) {
      const { data: r } = await sb.from('companion_requests').select('id, to_user').eq('id', id).eq('from_user', user.id).eq('status', 'pending').gte('created_at', RECENT()).maybeSingle();
      if (r?.to_user) {
        await notify(sb, {
          from: user.id,
          to: r.to_user,
          kind: 'companion_request',
          ref: r.id,
          setting: 'sharing',
          force: true,
          message: { title: `🤝 ${me} wants to be your companion`, body: 'Open tiny steps to accept or decline', url: '/?tab=together' },
        });
      }
    }
    return json({ ok: true });
  }
  if (kind === 'companion_accepted') {
    const c = await companionOf(sb, user.id);
    if (!c) return json({ ok: true });
    await notify(sb, {
      from: user.id,
      to: c.id,
      kind: 'companion_accepted',
      ref: c.pair,
      setting: 'sharing',
      force: true,
      message: { title: `🎉 ${me} is now your companion`, body: 'Share progress, questions, letters and games — together', url: '/?tab=together' },
    });
    return json({ ok: true });
  }
  if (kind === 'companion_ended') {
    const { data: c } = await sb.from('companionships').select('id, user_a, user_b').eq('status', 'ended').eq('ended_by', user.id).gte('ended_at', RECENT()).order('ended_at', { ascending: false }).limit(1).maybeSingle();
    if (c) {
      await notify(sb, {
        from: user.id,
        to: c.user_a === user.id ? c.user_b : c.user_a,
        kind: 'companion_ended',
        ref: c.id,
        setting: 'sharing',
        message: { title: 'Companionship ended', body: `Your companionship with ${me} has ended. Your own progress is all still here.` },
      });
    }
    return json({ ok: true });
  }

  const c = await companionOf(sb, user.id);
  const { data: partner } = c ? await sb.from('profiles').select('id, display_name').eq('id', c.id).maybeSingle() : { data: null };
  if (!partner) return json({ sent: 0, skipped: 'no companion' });
  const send = (k: string, ref: string, setting: 'nudges' | 'sharing' | 'questions' | 'letters' | 'games', title: string, text: string, url = '/') =>
    notify(sb, { from: user.id, to: partner.id, kind: k, ref, setting, message: { title, body: text, url } });

  switch (kind) {
    case 'nudge': {
      if (!id) return fail('Missing id');
      const { data: n } = await sb.from('nudges').select('id').eq('id', id).eq('from_user', user.id).eq('to_user', partner.id).eq('kind', 'thinking_of_you').gte('created_at', RECENT()).maybeSingle();
      if (!n) return json({ sent: 0, skipped: 'not found' });
      return json(await send('nudge', n.id, 'nudges', `💭 ${me}`, 'is thinking of you'));
    }
    case 'letter_new': {
      if (!id) return fail('Missing id');
      const { data: l } = await sb.from('letters').select('id, occasion').eq('id', id).eq('from_user', user.id).gte('created_at', RECENT()).maybeSingle();
      if (!l) return json({ sent: 0, skipped: 'not found' });
      return json(await send('letter_new', l.id, 'letters', `💌 A letter from ${me}`, `Open ${l.occasion}`, '/?tab=together'));
    }
    case 'letter_opened': {
      const { data: n } = await sb.from('nudges').select('id, ref').eq('from_user', user.id).eq('to_user', partner.id).eq('kind', 'letter_opened').gte('created_at', RECENT()).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (!n) return json({ sent: 0, skipped: 'not found' });
      return json(await send('letter_opened', n.id, 'letters', `💌 ${me} opened your letter`, n.ref ? `“Open ${n.ref}”` : 'Just now'));
    }
    case 'share': {
      const { data: r } = await sb
        .from('access_requests')
        .select('id, requester, owner, status, created_at, decided_at')
        .or(`requester.eq.${user.id},owner.eq.${user.id}`)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!r) return json({ sent: 0, skipped: 'not found' });
      if (r.status === 'pending' && r.requester === user.id && r.created_at >= RECENT()) {
        return json(await send('share_request', r.id, 'sharing', `🤝 ${me} wants to share progress`, 'You’d both see each other’s day for 24 hours', '/?tab=together'));
      }
      if (r.status === 'approved' && r.decided_at && r.decided_at >= RECENT()) {
        return json(await send('share_on', r.id, 'sharing', '🤝 Sharing is on', `You and ${me} can see each other’s progress for 24 hours`, '/?tab=together'));
      }
      return json({ sent: 0, skipped: 'nothing new' });
    }
    case 'answer': {
      if (!id) return fail('Missing id');
      const { data: answers } = await sb.from('question_answers').select('user_id').eq('question_id', id);
      if (!answers?.some((a) => a.user_id === user.id)) return json({ sent: 0, skipped: 'not found' });
      const partnerDone = answers.some((a) => a.user_id === partner.id);
      return json(
        partnerDone
          ? await send('answer_both', id, 'questions', `💬 ${me} answered too`, 'Open Together to see both answers', '/?tab=together')
          : await send('answer_first', id, 'questions', `💬 ${me} answered the question`, 'Your turn — answers unlock when you both reply', '/?tab=together'),
      );
    }
    case 'game': {
      if (!id) return fail('Missing id');
      const { data: g } = await sb.from('game_scores').select('id, game, score, ms, solved').eq('id', id).eq('user_id', user.id).eq('daily', true).gte('created_at', RECENT()).maybeSingle();
      if (!g) return json({ sent: 0, skipped: 'not found' });
      const { count } = await sb.from('game_scores').select('id', { count: 'exact', head: true }).eq('user_id', partner.id).eq('game', g.game).eq('daily', true).eq('day', new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));
      const theyPlayed = (count ?? 0) > 0;
      if (g.game === 'puzzle') {
        return json(
          await send('game', g.id, 'games', g.solved ? `🧩 ${me} solved today’s puzzle` : `🧩 ${me} tried today’s puzzle`, theyPlayed ? 'Open Brain games to compare' : 'Your turn — can you beat the time?', '/?tab=games'),
        );
      }
      return json(await send('game', g.id, 'games', `⚡ ${me} played today’s sprint`, theyPlayed ? 'Open Brain games to compare scores' : 'Same questions for you — beat the score?', '/?tab=games'));
    }
    case 'cheer': {
      if (!id) return fail('Missing id');
      const { data: c } = await sb.from('cheers').select('id, ref_text').eq('id', id).eq('from_user', user.id).eq('to_user', partner.id).gte('created_at', RECENT()).maybeSingle();
      if (!c) return json({ sent: 0, skipped: 'not found' });
      return json(await send('cheer', c.id, 'nudges', `💗 ${me} cheered your win`, c.ref_text ? `“${c.ref_text}”` : 'Keep going!', '/?tab=together'));
    }
    default:
      return fail('Unknown event');
  }
}

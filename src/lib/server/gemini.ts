import 'server-only';

// Gemini over plain REST (no SDK). The key never leaves the server.
// Models are configurable from Vercel env without a code change.
const SMART = process.env.GEMINI_MODEL || 'gemini-3.8-flash'; // plans and re-plans
const FAST = process.env.GEMINI_MODEL_FAST || 'gemini-3.5-flash-lite'; // questions, weekly tasks
const FALLBACKS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'];

export const hasGemini = () => Boolean(process.env.GEMINI_API_KEY);

type Schema = Record<string, unknown>;

interface Part {
  text?: string;
  thought?: boolean;
}

async function call(model: string, body: object, timeoutMs: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY!, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// What worked last time (per warm server instance), so we don't repeat failing attempts.
const memory: { format?: number; thinking?: boolean; model?: Record<string, string> } = { model: {} };

/** Recent failed attempts (no secrets), for the health check. */
export const recentErrors: string[] = [];
function note(e: string) {
  recentErrors.unshift(e.replace(/AIza[\w-]+/g, '***').slice(0, 220));
  recentErrors.length = Math.min(recentErrors.length, 6);
}

function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error('Gemini did not return JSON');
  }
}

export interface AskMeta {
  model: string;
  ms: number;
  attempts: number;
}

/**
 * Ask Gemini for JSON that matches `schema`.
 * Speed first: asks for light thinking, gives each attempt a time limit, and
 * falls back across schema formats and models. Remembers what worked.
 */
export async function askJson<T>(opts: {
  system: string;
  prompt: string;
  schema: Schema;
  smart?: boolean;
  /** total time budget in ms (the route's own limit is higher) */
  budgetMs?: number;
  meta?: (m: AskMeta) => void;
}): Promise<T> {
  const { system, prompt, schema, smart = false, budgetMs = 100_000, meta } = opts;
  if (!hasGemini()) throw new Error('GEMINI_API_KEY is not set');
  const started = Date.now();

  const base = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
  };
  // responseMimeType + responseJsonSchema is what the live API accepts today;
  // the newer responseFormat shape is kept as a fallback.
  const formats = [
    (extra: object) => ({ generationConfig: { ...extra, responseMimeType: 'application/json', responseJsonSchema: schema } }),
    (extra: object) => ({ generationConfig: { ...extra, responseFormat: { text: { mimeType: 'application/json', schema } } } }),
  ];
  const order = memory.format === 1 ? [1, 0] : [0, 1];
  const retried = new Set<string>();
  const thinkingOptions = memory.thinking === false ? [false] : [true, false];

  const key = smart ? 'smart' : 'fast';
  const first = memory.model?.[key] ?? (smart ? SMART : FAST);
  const models = [first, ...[SMART, FAST, ...FALLBACKS].filter((m, i, a) => m !== first && a.indexOf(m) === i)];

  let lastError = 'unknown';
  let attempts = 0;
  for (const model of models) {
    modelLoop: for (const fi of order) {
      for (const thinking of thinkingOptions) {
        const left = budgetMs - (Date.now() - started);
        if (left < 5_000) throw new Error(`Gemini took too long (${lastError})`);
        attempts++;
        let res: Response;
        try {
          const extra = thinking ? { thinkingConfig: { thinkingLevel: 'low' } } : {};
          res = await call(model, { ...base, ...formats[fi](extra) }, Math.min(left, smart ? 75_000 : 40_000));
        } catch {
          lastError = `${model} timed out`;
          note(lastError);
          break modelLoop; // too slow → try the next model
        }
        if (res.ok) {
          const data = (await res.json()) as { candidates?: { content?: { parts?: Part[] } }[] };
          const text = (data.candidates?.[0]?.content?.parts ?? [])
            .filter((p) => !p.thought && p.text)
            .map((p) => p.text)
            .join('');
          if (!text) {
            lastError = `${model} empty response`;
            break modelLoop;
          }
          memory.format = fi;
          memory.thinking = thinking;
          memory.model![key] = model;
          meta?.({ model, ms: Date.now() - started, attempts });
          return extractJson(text) as T;
        }
        const body = (await res.text()).slice(0, 200);
        lastError = `${model} ${res.status}: ${body}`;
        note(lastError);
        if (res.status === 400) {
          if (thinking) continue; // maybe this model doesn't accept the thinking setting
          continue modelLoop; // maybe it wants the other schema format
        }
        if (res.status === 401 || res.status === 403) throw new Error(`Gemini key rejected (${res.status})`);
        if ((res.status === 503 || res.status === 429) && !retried.has(model) && budgetMs - (Date.now() - started) > 20_000) {
          retried.add(model); // busy → one quick retry of the same model before falling back
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        break modelLoop; // 404 unknown model, still busy, 5xx → next model
      }
    }
  }
  throw new Error(`Gemini failed: ${lastError}`);
}

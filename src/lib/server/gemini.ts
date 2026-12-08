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

async function call(model: string, body: object): Promise<Response> {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY!, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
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

/**
 * Ask Gemini for JSON that matches `schema`.
 * Tries the current structured-output format first, then the older one, then other models.
 */
export async function askJson<T>({
  system,
  prompt,
  schema,
  smart = false,
}: {
  system: string;
  prompt: string;
  schema: Schema;
  smart?: boolean;
}): Promise<T> {
  if (!hasGemini()) throw new Error('GEMINI_API_KEY is not set');

  const base = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
  };
  const formats = [
    { generationConfig: { responseFormat: { text: { mimeType: 'application/json', schema } } } },
    { generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema } },
  ];
  const first = smart ? SMART : FAST;
  const models = [first, ...FALLBACKS.filter((m) => m !== first)];

  let lastError = 'unknown';
  for (const model of models) {
    for (const fmt of formats) {
      const res = await call(model, { ...base, ...fmt });
      if (res.ok) {
        const data = (await res.json()) as { candidates?: { content?: { parts?: Part[] } }[] };
        const text = (data.candidates?.[0]?.content?.parts ?? [])
          .filter((p) => !p.thought && p.text)
          .map((p) => p.text)
          .join('');
        if (text) return extractJson(text) as T;
        lastError = 'empty response';
        continue;
      }
      lastError = `${model} ${res.status}: ${(await res.text()).slice(0, 200)}`;
      if (res.status === 400) continue; // try the other schema format
      if (res.status === 404) break; // model name not available → next model
      if (res.status === 401 || res.status === 403) throw new Error(`Gemini key rejected (${res.status})`);
      break; // 429 / 5xx → next model
    }
  }
  throw new Error(`Gemini failed: ${lastError}`);
}

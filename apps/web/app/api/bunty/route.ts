/**
 * Bunty's AI helper (ADR 0028): for chat messages Bunty's own phrase rules
 * didn't understand. The AI only rewrites the message into Bunty's command
 * phrases or writes a short reply; the app runs the phrases through tested code.
 *
 * Helpers are tried in order until one works:
 *   1. KYA KARU's own key, as listed in CHAT_READERS (default: same as PHOTO_READERS),
 *      at most CHAT_DAILY_LIMIT messages a day per device (default 20; counted on the
 *      device until sign-in exists). Set CHAT_READERS=none to stop paying for chat.
 *   2. The student's own AI key, with no daily limit (or first, if they chose that).
 * The server also limits its own key per visitor and per day (ADR 0062), since the device's count can be faked.
 * Nothing is stored here; the message and any key are used for this one request.
 */
import { SYSTEM, userPrompt } from '@/lib/chat-ai/prompt';
import { allowOurAi, clientIp } from '@/lib/auth/limits';
import { ask } from '@/lib/chat-ai/ai';
import type { ChatError, ChatReader, ChatRequest } from '@/lib/chat-ai/schema';
import { MODEL_PATTERN, providerById, type ProviderId } from '@/lib/photo/providers';
import { ReaderError, type ReaderFailure } from '@/lib/photo/readers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Attempt {
  readonly reader: ChatReader;
  readonly provider: ProviderId;
  readonly models: readonly string[];
  readonly key?: string;
}

const list = (s: string | undefined, fallback: readonly string[]) => {
  const xs = (s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  return xs.length ? xs : fallback;
};
/** Chat is simple: the light Gemini model first (fast), the main one if it's busy. */
const GEMINI_CHAT = ['gemini-3.5-flash-lite', 'gemini-helium'];

function fail(error: ChatError, status: number) {
  return Response.json({ error }, { status });
}

function dailyLimit(): number {
  const raw = process.env.CHAT_DAILY_LIMIT?.trim();
  const n = raw ? Number(raw) : 20;
  return Number.isFinite(n) && n >= 0 ? n : 20;
}

function ownHelpers(): Attempt[] {
  const ids = list(process.env.CHAT_READERS ?? process.env.PHOTO_READERS, ['claude', 'gemini']).map((s) => s.toLowerCase());
  const out: Attempt[] = [];
  for (const id of ids) {
    if (id === 'claude') out.push({ reader: 'kyakaru', provider: 'claude', models: list(process.env.CHAT_CLAUDE_MODEL, ['claude-opus-5-5']) });
    if (id === 'gemini' && process.env.GEMINI_API_KEY) out.push({ reader: 'kyakaru', provider: 'gemini', models: list(process.env.CHAT_GEMINI_MODEL, GEMINI_CHAT), key: process.env.GEMINI_API_KEY });
  }
  return out;
}

function studentHelper(own: ChatRequest['own']): Attempt | null | 'bad' {
  if (own == null) return null;
  const provider = typeof own.provider === 'string' ? providerById(own.provider) : undefined;
  if (!provider || typeof own.key !== 'string' || own.key.length < 10 || own.key.length > 400 || /\s/.test(own.key)) return 'bad';
  const models =
    typeof own.model === 'string' && MODEL_PATTERN.test(own.model)
      ? [own.model]
      : provider.id === 'gemini'
        ? GEMINI_CHAT
        : [provider.defaultModel, ...provider.backupModels];
  return { reader: 'own', provider: provider.id, models, key: own.key };
}

function validRequest(b: Partial<ChatRequest>): b is ChatRequest {
  return (
    typeof b.message === 'string' &&
    b.message.trim().length > 0 &&
    b.message.length <= 500 &&
    (b.lang === 'hinglish' || b.lang === 'english') &&
    typeof b.facts === 'object' &&
    b.facts !== null &&
    JSON.stringify(b.facts).length <= 16_000 &&
    Array.isArray(b.history) &&
    b.history.length <= 10
  );
}

export async function POST(req: Request) {
  let body: Partial<ChatRequest>;
  try {
    body = (await req.json()) ?? {};
  } catch {
    return fail('bad-request', 400);
  }
  if (!validRequest(body)) return fail('bad-request', 400);

  const student = studentHelper(body.own);
  if (student === 'bad') return fail('own-key-bad', 400);
  const used = typeof body.used === 'number' ? body.used : 0;
  const overLimit = used >= dailyLimit();
  const ours = overLimit ? [] : ownHelpers();
  const attempts = student ? (body.own?.first ? [student, ...ours] : [...ours, student]) : ours;
  if (attempts.length === 0) return fail(overLimit && ownHelpers().length ? 'daily-limit' : 'not-configured', overLimit ? 429 : 503);

  let studentFailure: ReaderFailure | null = null;
  let lastFailure: ReaderFailure = 'failed';
  let ourTurn: boolean | undefined;
  for (const a of attempts) {
    if (a.reader !== 'own' && !(ourTurn ??= await allowOurAi(clientIp(req.headers)))) {
      lastFailure = 'limit';
      continue;
    }
    for (const model of a.models) {
      try {
        const user = userPrompt(body.message, body.lang, body.facts, body.history, a.reader === 'own');
        const reply = await ask(a.provider, SYSTEM, user, model, a.key);
        return Response.json({ ...reply, phrases: reply.phrases.slice(0, 7), reader: a.reader, provider: a.provider, model, limit: dailyLimit() });
      } catch (error) {
        const reason: ReaderFailure = error instanceof ReaderError ? error.reason : 'failed';
        if (a.reader === 'own') studentFailure = reason;
        lastFailure = reason;
        if (reason !== 'limit' && reason !== 'failed' && reason !== 'unreadable') break;
      }
    }
  }
  if (studentFailure === 'auth') return fail('own-key-bad', 401);
  if (studentFailure === 'credit') return fail('own-key-credit', 402);
  if (lastFailure === 'limit') return fail('busy', 429);
  if (!student && (lastFailure === 'auth' || lastFailure === 'credit')) return fail('not-configured', 503);
  return fail('failed', 502);
}

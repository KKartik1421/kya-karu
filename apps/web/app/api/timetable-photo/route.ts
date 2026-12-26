/**
 * Reads a timetable or exam schedule image with AI and returns structured rows (ADR 0023, 0025, 0029).
 * `doc: "exams"` reads an exam schedule, `doc: "calendar"` a college academic calendar; anything else a class timetable.
 *
 * Readers are tried in order until one works:
 *   1. KYA KARU's own readers, as listed in PHOTO_READERS (default "claude,gemini"):
 *      claude = the server's Anthropic credentials, gemini = GEMINI_API_KEY (Google's free tier).
 *      Set PHOTO_READERS=none to stop paying for photos; PHOTO_FREE_LIMIT=2 gives each
 *      device two photos on KYA KARU's readers (counted on the device until sign-in exists).
 *      The server also limits its own readers per visitor and per day (ADR 0062).
 *   2. The student's own API key, if they added one (or first, if they chose that).
 * The image and any key are used for this one request and never stored or logged.
 * Nothing is saved here: the student reviews and confirms everything in the app.
 */
import { allowOurAi, clientIp } from '@/lib/auth/limits';
import { MODEL_PATTERN, providerById, type ProviderId } from '@/lib/photo/providers';
import { ReaderError, readWith, type MediaType, type ReaderFailure } from '@/lib/photo/readers';
import type { DocKind, OwnKey, PhotoError, PhotoReader } from '@/lib/photo/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MEDIA_TYPES: readonly MediaType[] = ['image/jpeg', 'image/png', 'image/webp'];
/** The app shrinks photos before upload; anything bigger than this is refused. */
const MAX_BASE64 = 6_000_000;

interface Attempt {
  readonly reader: PhotoReader;
  readonly provider: ProviderId;
  /** Tried in order; the next one only when the last was busy or failed. */
  readonly models: readonly string[];
  readonly key?: string;
}

const modelList = (s: string | undefined, fallback: readonly string[]) => {
  const xs = (s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  return xs.length ? xs : fallback;
};

function fail(error: PhotoError, status: number) {
  return Response.json({ error }, { status });
}

/** KYA KARU's own readers that are switched on and have credentials. */
function ownReaders(): Attempt[] {
  const list = (process.env.PHOTO_READERS ?? 'claude,gemini').split(',').map((s) => s.trim().toLowerCase());
  const out: Attempt[] = [];
  for (const id of list) {
    if (id === 'claude') out.push({ reader: 'kyakaru', provider: 'claude', models: modelList(process.env.PHOTO_CLAUDE_MODEL, ['claude-opus-5-5']) });
    if (id === 'gemini' && process.env.GEMINI_API_KEY) {
      const g = providerById('gemini')!;
      out.push({ reader: 'kyakaru-free', provider: 'gemini', models: modelList(process.env.PHOTO_GEMINI_MODEL, [g.defaultModel, ...g.backupModels]), key: process.env.GEMINI_API_KEY });
    }
  }
  return out;
}

function studentReader(own: unknown): Attempt | null | 'bad' {
  if (own == null) return null;
  const o = own as Partial<OwnKey>;
  const provider = typeof o.provider === 'string' ? providerById(o.provider) : undefined;
  if (!provider || typeof o.key !== 'string' || o.key.length < 10 || o.key.length > 400 || /\s/.test(o.key)) return 'bad';
  // A model the student typed is used alone; otherwise the default, then its backups.
  const models = typeof o.model === 'string' && MODEL_PATTERN.test(o.model) ? [o.model] : [provider.defaultModel, ...provider.backupModels];
  return { reader: 'own', provider: provider.id, models, key: o.key };
}

export async function POST(req: Request) {
  let body: { image?: unknown; mediaType?: unknown; own?: unknown; freeUsed?: unknown; doc?: unknown };
  try {
    body = (await req.json()) ?? {};
  } catch {
    return fail('bad-image', 400);
  }
  const { image, mediaType } = body;
  if (typeof image !== 'string' || !MEDIA_TYPES.includes(mediaType as MediaType)) return fail('bad-image', 400);
  if (image.length > MAX_BASE64) return fail('too-big', 413);

  const student = studentReader(body.own);
  if (student === 'bad') return fail('own-key-bad', 400);

  // Unset or empty = no limit (testing); a number = free photos per device on KYA KARU's readers.
  const rawLimit = process.env.PHOTO_FREE_LIMIT?.trim();
  const limit = rawLimit ? Number(rawLimit) : NaN;
  const freeUsed = typeof body.freeUsed === 'number' ? body.freeUsed : 0;
  const ours = Number.isFinite(limit) && limit >= 0 && freeUsed >= limit ? [] : ownReaders();
  const first = (body.own as Partial<OwnKey> | undefined)?.first === true;
  const attempts = student ? (first ? [student, ...ours] : [...ours, student]) : ours;
  if (attempts.length === 0) return fail('not-configured', 503);

  const img = { data: image, mediaType: mediaType as MediaType };
  const doc: DocKind = body.doc === 'exams' || body.doc === 'calendar' ? body.doc : 'timetable';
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
        const result = await readWith(a.provider, img, model, a.key, doc);
        if (!result.readable) return Response.json({ ...result, reader: a.reader, error: 'unreadable' satisfies PhotoError }, { status: 422 });
        return Response.json({ ...result, reader: a.reader, provider: a.provider, model });
      } catch (error) {
        const reason: ReaderFailure = error instanceof ReaderError ? error.reason : 'failed';
        // A photo that isn't a timetable won't get better with another reader.
        if (reason === 'unreadable' || reason === 'bad-image') return fail(reason, 422);
        if (a.reader === 'own') studentFailure = reason;
        lastFailure = reason;
        // Busy or a hiccup: the same key's next model may work. Key or credit problems: move on.
        if (reason !== 'limit' && reason !== 'failed') break;
      }
    }
  }
  if (studentFailure === 'auth') return fail('own-key-bad', 401);
  if (studentFailure === 'credit') return fail('own-key-credit', 402);
  if (lastFailure === 'limit') return fail('busy', 429);
  if (lastFailure === 'refused') return fail('refused', 422);
  // KYA KARU's readers are out of credit or not signed in, and the student has no key.
  if (!student && (lastFailure === 'auth' || lastFailure === 'credit')) return fail('not-configured', 503);
  return fail('failed', 502);
}

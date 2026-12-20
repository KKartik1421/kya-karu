/**
 * Server-side AI readers for timetable images (ADR 0023, 0025).
 * Keys are used for one request and never stored or logged here.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { z } from 'zod';
import { CALENDAR_JSON_REPLY, CALENDAR_PROMPT, EXAM_JSON_REPLY, EXAM_PROMPT, JSON_REPLY, PROMPT } from './prompt';
import type { ProviderId } from './providers';
import { ExtractedCalendar, ExtractedExams, ExtractedTimetable, type DocKind } from './schema';

/** One kind of document: its checked shape and its instructions. */
export interface Doc<T extends { readable: boolean }> {
  readonly schema: z.ZodType<T>;
  readonly prompt: string;
  readonly jsonReply: string;
}

export const DOCS = {
  timetable: { schema: ExtractedTimetable, prompt: PROMPT, jsonReply: JSON_REPLY } satisfies Doc<ExtractedTimetable>,
  exams: { schema: ExtractedExams, prompt: EXAM_PROMPT, jsonReply: EXAM_JSON_REPLY } satisfies Doc<ExtractedExams>,
  calendar: { schema: ExtractedCalendar, prompt: CALENDAR_PROMPT, jsonReply: CALENDAR_JSON_REPLY } satisfies Doc<ExtractedCalendar>,
} as const;

export type DocResult = ExtractedTimetable | ExtractedExams | ExtractedCalendar;
const docFor = (kind: DocKind): Doc<DocResult> => DOCS[kind] as unknown as Doc<DocResult>;

export type MediaType = 'image/jpeg' | 'image/png' | 'image/webp';

/** Why a reader didn't give a timetable; decides whether the next reader is tried. */
export type ReaderFailure = 'auth' | 'credit' | 'limit' | 'refused' | 'unreadable' | 'bad-image' | 'failed';

export class ReaderError extends Error {
  constructor(readonly reason: ReaderFailure) {
    super(reason);
  }
}

export interface Image {
  readonly data: string;
  readonly mediaType: MediaType;
}

/** Claude through the official SDK, with a checked output shape. `apiKey` omitted = the server's own credentials. */
export async function readWithClaude(image: Image, model: string, apiKey?: string, kind: DocKind = 'timetable'): Promise<DocResult> {
  const doc = docFor(kind);
  let client: Anthropic;
  try {
    client = apiKey ? new Anthropic({ apiKey }) : new Anthropic();
  } catch {
    throw new ReaderError('auth');
  }
  try {
    const response = await client.beta.messages.parse({
      model,
      max_tokens: 8000,
      // On a safety decline, re-run on Anthropic's recommended fallback model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: zodOutputFormat(doc.schema) },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } },
            { type: 'text', text: doc.prompt },
          ],
        },
      ],
    });
    if (response.stop_reason === 'refusal') throw new ReaderError('refused');
    if (!response.parsed_output) throw new ReaderError('unreadable');
    return response.parsed_output;
  } catch (error) {
    if (error instanceof ReaderError) throw error;
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) throw new ReaderError('auth');
    if (error instanceof Anthropic.RateLimitError) throw new ReaderError('limit');
    if (error instanceof Anthropic.BadRequestError) {
      throw new ReaderError(/credit|billing|balance/i.test(error.message) ? 'credit' : 'bad-image');
    }
    if (error instanceof Anthropic.APIError) throw new ReaderError(error.status === 402 ? 'credit' : 'failed');
    // Missing credentials surface as a plain Error from the client.
    throw new ReaderError('auth');
  }
}

/** Chat endpoints that take the OpenAI message format. Fixed addresses only. */
const COMPAT: Record<Exclude<ProviderId, 'claude'>, { url: string; jsonMode: boolean }> = {
  gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', jsonMode: false },
  openai: { url: 'https://api.openai.com/v1/chat/completions', jsonMode: true },
  deepseek: { url: 'https://api.deepseek.com/chat/completions', jsonMode: true },
};

/** Pulls the JSON object out of a reply that may be wrapped in ``` fences or text. */
export function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

/** Reply text from a chat-completions response (string, or an array of text parts). */
export function replyText(body: unknown): string {
  const content = (body as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('');
  return '';
}

export function failureForStatus(status: number, body: string): ReaderFailure {
  if (status === 401 || status === 403) return 'auth';
  if (status === 402) return 'credit';
  if (status === 429) return /quota|insufficient|billing|balance|credit/i.test(body) ? 'credit' : 'limit';
  if (status === 400 && /image|mime|base64/i.test(body)) return 'bad-image';
  // "This model is currently experiencing high demand" (503) / overloaded (529): try again or another model.
  if (status === 503 || status === 529) return 'limit';
  return 'failed';
}

export async function readWithCompat(provider: Exclude<ProviderId, 'claude'>, image: Image, model: string, apiKey: string, kind: DocKind = 'timetable'): Promise<DocResult> {
  const doc = docFor(kind);
  const { url, jsonMode } = COMPAT[provider];
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: doc.prompt + doc.jsonReply },
              { type: 'image_url', image_url: { url: `data:${image.mediaType};base64,${image.data}` } },
            ],
          },
        ],
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    throw new ReaderError('failed');
  }
  if (!res.ok) throw new ReaderError(failureForStatus(res.status, await res.text().catch(() => '')));
  const parsed = doc.schema.safeParse(extractJson(replyText(await res.json().catch(() => null))));
  if (!parsed.success) throw new ReaderError('unreadable');
  return parsed.data;
}

export async function readWith(provider: ProviderId, image: Image, model: string, apiKey?: string, kind: DocKind = 'timetable'): Promise<DocResult> {
  if (provider === 'claude') return readWithClaude(image, model, apiKey, kind);
  if (!apiKey) throw new ReaderError('auth');
  return readWithCompat(provider, image, model, apiKey, kind);
}

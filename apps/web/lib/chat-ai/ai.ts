/**
 * Calls the AI for Bunty's chat (ADR 0028), server side only. Same providers and
 * fixed addresses as the photo reader (ADR 0025). Keys are used for one request
 * and never stored or logged.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { ReaderError, extractJson, failureForStatus, replyText } from '../photo/readers';
import type { ProviderId } from '../photo/providers';
import { AiReply } from './schema';

const COMPAT: Record<Exclude<ProviderId, 'claude'>, { url: string; jsonMode: boolean }> = {
  gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', jsonMode: false },
  openai: { url: 'https://api.openai.com/v1/chat/completions', jsonMode: true },
  deepseek: { url: 'https://api.deepseek.com/chat/completions', jsonMode: true },
};

async function askClaude(system: string, user: string, model: string, apiKey?: string): Promise<AiReply> {
  let client: Anthropic;
  try {
    client = apiKey ? new Anthropic({ apiKey }) : new Anthropic();
  } catch {
    throw new ReaderError('auth');
  }
  try {
    const response = await client.beta.messages.parse({
      model,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      // Chat is short and simple: low effort keeps it quick and cheap.
      output_config: { effort: 'low', format: zodOutputFormat(AiReply) },
      system,
      messages: [{ role: 'user', content: user }],
    });
    if (response.stop_reason === 'refusal') throw new ReaderError('refused');
    if (!response.parsed_output) throw new ReaderError('unreadable');
    return response.parsed_output;
  } catch (error) {
    if (error instanceof ReaderError) throw error;
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) throw new ReaderError('auth');
    if (error instanceof Anthropic.RateLimitError) throw new ReaderError('limit');
    if (error instanceof Anthropic.BadRequestError) throw new ReaderError(/credit|billing|balance/i.test(error.message) ? 'credit' : 'failed');
    if (error instanceof Anthropic.APIError) throw new ReaderError(error.status === 402 ? 'credit' : 'failed');
    throw new ReaderError('auth');
  }
}

async function askCompat(provider: Exclude<ProviderId, 'claude'>, system: string, user: string, model: string, apiKey: string): Promise<AiReply> {
  const { url, jsonMode } = COMPAT[provider];
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new ReaderError('failed');
  }
  if (!res.ok) throw new ReaderError(failureForStatus(res.status, await res.text().catch(() => '')));
  const parsed = AiReply.safeParse(extractJson(replyText(await res.json().catch(() => null))));
  if (!parsed.success) throw new ReaderError('unreadable');
  return parsed.data;
}

export function ask(provider: ProviderId, system: string, user: string, model: string, apiKey?: string): Promise<AiReply> {
  if (provider === 'claude') return askClaude(system, user, model, apiKey);
  if (!apiKey) return Promise.reject(new ReaderError('auth'));
  return askCompat(provider, system, user, model, apiKey);
}

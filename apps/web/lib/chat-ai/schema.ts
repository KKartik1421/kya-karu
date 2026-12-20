/**
 * What Bunty's AI helper may answer (ADR 0028). The AI never changes data or
 * does maths: it either rewrites the student's sentence into Bunty's own
 * command phrases (run through the tested phrase code), or writes a short
 * reply from the facts we send it.
 */
import { z } from 'zod';

export const AiReply = z.object({
  /**
   * run: `phrases` are Bunty commands/questions to run in code.
   * answer: `reply` alone answers it.
   * off-topic: not about attendance or classes.
   * wellbeing: the student sounds stressed, unwell or unsafe.
   */
  kind: z.enum(['run', 'answer', 'off-topic', 'wellbeing']),
  /** Bunty command phrases, in the forms listed in the prompt. At most 7. */
  phrases: z.array(z.string()),
  /** One or two short sentences in the student's language. No numbers that aren't in the facts. */
  reply: z.string(),
});
export type AiReply = z.infer<typeof AiReply>;

/** The facts about the student's attendance the AI may use. No name, no contact details. */
export interface ChatFacts {
  readonly today: string;
  readonly weekday: string;
  /** "75% college minimum, own target 80%". */
  readonly rules: string;
  readonly overall: string;
  readonly subjects: readonly { readonly code: string; readonly name: string; readonly status: string }[];
  /** Day → classes in order, for the past week, today and the next week. */
  readonly days: readonly { readonly date: string; readonly weekday: string; readonly classes: string }[];
  /** "Monday: last 14/12/2026, next 21/12/2026 · …" so the AI doesn't mix weeks up. */
  readonly dayNames?: string;
}

export interface ChatTurn {
  readonly from: 'me' | 'bunty';
  readonly text: string;
}

/** What the device sends. The key is used once and never stored. */
export interface ChatRequest {
  readonly message: string;
  readonly lang: 'hinglish' | 'english';
  readonly facts: ChatFacts;
  readonly history: readonly ChatTurn[];
  readonly own?: { readonly provider: string; readonly key: string; readonly model?: string; readonly first?: boolean };
  /** AI messages already used today on KYA KARU's key, counted on the device. */
  readonly used: number;
}

export type ChatError = 'not-configured' | 'daily-limit' | 'own-key-bad' | 'own-key-credit' | 'busy' | 'failed' | 'bad-request';

/** Whose AI answered: KYA KARU's key (counts toward the daily limit) or the student's own. */
export type ChatReader = 'kyakaru' | 'own';

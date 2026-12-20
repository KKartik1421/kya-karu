'use client';

/**
 * Bunty's ears and hands, shared by the chat screen and the quick mic (ADR 0027, ADR 0040):
 * - the browser's own speech-to-text (Chrome / Edge / Safari; no audio reaches our server),
 * - one call to the AI helper for sentences his phrases miss (ADR 0028),
 * - a signal that lights up the classes Bunty just marked, so the student sees it happen.
 */
import { useEffect, useState } from 'react';
import { chatAiUsedToday, countChatAi, ownKeyForRequest } from './ai-key';
import { chatFacts } from './bunty-chat';
import type { AiReply, ChatError, ChatReader } from './chat-ai/schema';
import { readData, type AppData, type BuntyLang } from './store';

// ---------------------------------------------------------------- speech

export interface SpeechResultEvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<{ readonly isFinal: boolean; readonly 0: { readonly transcript: string } }>;
}
export interface Recognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

/** The browser's speech recogniser, or null where it can't listen (Firefox, some in-app browsers). */
export function recognizer(): Recognizer | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer };
  const R = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return R ? new R() : null;
}

/** Whether this browser can listen at all (checked without asking for the mic). */
export function canListen(): boolean {
  return typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
}

/** Hindi recognition also catches English words, so it suits Hinglish best. */
export const speechLang = (lang: BuntyLang): string => (lang === 'english' ? 'en-IN' : 'hi-IN');

/** What went wrong with the mic, in the student's language. */
export function micProblem(error: string, lang: BuntyLang): string | null {
  const en = lang === 'english';
  if (error === 'not-allowed' || error === 'service-not-allowed') return en ? 'Mic is blocked. Allow the microphone for this site in your browser settings.' : 'Mic block hai. Browser settings mein is site ko microphone allow kar.';
  if (error === 'network') return en ? 'Voice needs internet. Type instead, I work offline 🙂' : 'Voice ke liye internet chahiye. Type kar de, main offline bhi chalta hoon 🙂';
  if (error === 'no-speech') return en ? 'I didn’t hear anything. Tap the mic and try again.' : 'Kuch suna nahi. Mic dabaa ke phir bol.';
  return null;
}

// ---------------------------------------------------------------- AI helper

export type AiResult = { readonly ok: true; readonly body: AiReply & { readonly reader?: ChatReader } } | { readonly ok: false; readonly error: ChatError };

/** Ask the AI helper what a sentence meant (it never edits data; Bunty's code does). */
export async function callBuntyAi(text: string, lang: BuntyLang, today: string, history: readonly { from: 'me' | 'bunty'; text: string }[] = []): Promise<AiResult> {
  const own = ownKeyForRequest();
  let res: Response | null = null;
  try {
    res = await fetch('/api/bunty', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        message: text,
        lang,
        facts: chatFacts(readData(), today),
        history: history.slice(-6),
        ...(own ? { own } : {}),
        used: chatAiUsedToday(today),
      }),
    });
  } catch {
    res = null;
  }
  const body = res ? ((await res.json().catch(() => null)) as (AiReply & { reader?: ChatReader; error?: ChatError }) | null) : null;
  if (res?.ok && body && !body.error) {
    if (body.reader === 'kyakaru') countChatAi(today);
    return { ok: true, body };
  }
  return { ok: false, error: body?.error ?? 'failed' };
}

// ---------------------------------------------------------------- "Bunty marked this"

export interface BuntyMarked {
  /** Session keys (`date|slotId`) whose mark Bunty changed. */
  readonly keys: readonly string[];
  readonly at: number;
}

const EVENT = 'kk:bunty-marked';

/** Which marks differ between two versions of the data. */
export function changedMarks(before: AppData, after: AppData): string[] {
  const keys = new Set([...Object.keys(before.marks), ...Object.keys(after.marks)]);
  return [...keys].filter((k) => before.marks[k] !== after.marks[k]);
}

/** Tell the screen which classes Bunty just marked (they flash on Today). */
export function announceMarks(keys: readonly string[]): void {
  if (keys.length === 0 || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<BuntyMarked>(EVENT, { detail: { keys, at: Date.now() } }));
}

/** The latest classes Bunty marked, for a screen to light them up. */
export function useBuntyMarked(): BuntyMarked | null {
  const [last, setLast] = useState<BuntyMarked | null>(null);
  useEffect(() => {
    const on = (e: Event) => setLast((e as CustomEvent<BuntyMarked>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return last;
}

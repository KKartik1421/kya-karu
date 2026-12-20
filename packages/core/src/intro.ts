/**
 * The questions each guide asks right after login (ADR 0054). Every feature brings its own
 * questions in its registry entry (`Feature.intro`), so a new feature gets its own step in the
 * welcome flow without touching the flow. Sheru asks the common ones first.
 *
 * Everything is optional: a student can skip any question or a whole guide.
 */

export interface IntroOption {
  readonly value: string;
  readonly label: string;
  readonly emoji?: string;
}

interface IntroBase {
  /** Stable id: answers are stored under it, so never rename one that has shipped. */
  readonly id: string;
  /** How the guide asks it, in Hinglish. */
  readonly ask: string;
  /** The same question in plain English. */
  readonly askEn: string;
  /** Ask only when an earlier answer of this guide includes `value`. */
  readonly showIf?: { readonly question: string; readonly value: string };
}

export interface IntroText extends IntroBase {
  readonly kind: 'text';
  readonly placeholder: string;
  readonly maxLength?: number;
}

export interface IntroChoice extends IntroBase {
  /** `one`: pick one. `many`: pick any number. */
  readonly kind: 'one' | 'many';
  readonly options: readonly IntroOption[];
}

export type IntroQuestion = IntroText | IntroChoice;

/** An answer: text, one value, or several values. */
export type IntroAnswer = string | readonly string[];
export type IntroAnswers = Readonly<Record<string, IntroAnswer>>;

/** Sheru's own questions, asked first. `name` is what every guide calls the student. */
export const SHERU_INTRO: readonly IntroQuestion[] = [
  {
    id: 'name',
    kind: 'text',
    ask: 'Main Sheru. Tujhe kya bulaun?',
    askEn: "I'm Sheru. What should I call you?",
    placeholder: 'Naam ya nickname',
    maxLength: 24,
  },
  {
    id: 'lang',
    kind: 'one',
    ask: 'Kis bhasha mein baat karein?',
    askEn: 'Which language should we talk in?',
    options: [
      { value: 'hinglish', label: 'Hinglish', emoji: '🗣️' },
      { value: 'english', label: 'English', emoji: '🔤' },
    ],
  },
];

/** Whether a question should be shown, given the answers so far for the same guide. */
export function introVisible(q: IntroQuestion, answers: IntroAnswers): boolean {
  if (!q.showIf) return true;
  const a = answers[q.showIf.question];
  return Array.isArray(a) ? a.includes(q.showIf.value) : a === q.showIf.value;
}

/** True when the answer counts as given (not blank, not an empty pick). */
export function isAnswered(a: IntroAnswer | undefined): boolean {
  if (a === undefined) return false;
  return Array.isArray(a) ? a.length > 0 : (a as string).trim() !== '';
}

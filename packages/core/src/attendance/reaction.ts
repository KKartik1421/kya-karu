/**
 * Bunty's live reactions (ADR 0022): when the student marks or plans a class,
 * work out what changed so Bunty can say something useful. Pure maths; the
 * words live in the app.
 */
import { afterAttending, afterSkipping, classesToRecover, percent, suggest } from './maths';
import type { AttendanceInput, VerdictReason } from './types';

export type Reaction =
  /** After the skip the subject is below what the college requires. */
  | { readonly kind: 'below-college'; readonly percent: number; readonly collegeMin: number; readonly toRecover: number | null }
  /** Still above the college minimum, but below the student's own target. */
  | { readonly kind: 'below-target'; readonly percent: number; readonly target: number; readonly toRecover: number | null }
  /** Above both, but the class was a must-go (too few classes left, or flagged important). */
  | { readonly kind: 'must-go'; readonly reason: VerdictReason; readonly safeSkipsLeft: number }
  /** Safe, but it eats into the emergency bunks. */
  | { readonly kind: 'uses-reserve'; readonly safeSkipsLeft: number }
  /** The professor doesn't check attendance here (ADR 0024): no warning, just the number. */
  | { readonly kind: 'relaxed'; readonly percent: number }
  /** Comfortable skip. */
  | { readonly kind: 'fine'; readonly safeSkipsLeft: number }
  /** Attending pulled the subject back above the college minimum. */
  | { readonly kind: 'back-above-college'; readonly percent: number; readonly collegeMin: number }
  /** Attending pulled the subject back to the student's target. */
  | { readonly kind: 'back-above-target'; readonly percent: number; readonly target: number };

export interface ReactionInput {
  /** The subject before this class is decided; `minPercent` is the student's target. */
  readonly before: AttendanceInput;
  /** Units this class counts as. */
  readonly weight: number;
  readonly collegeMin: number;
  readonly reserve?: number;
  readonly important?: boolean;
}

/** Make sure the class being decided is counted as still to come. */
function withClass(input: AttendanceInput, weight: number): AttendanceInput {
  return input.remaining >= weight ? input : { ...input, remaining: input.remaining + weight };
}

export function reactToSkip({ before, weight, collegeMin, reserve, important }: ReactionInput): Reaction {
  const planned = withClass(before, weight);
  const s = suggest(planned, { weight, ...(reserve !== undefined ? { reserve } : {}), ...(important ? { important } : {}) });
  const after = afterSkipping(planned, weight);
  const p = percent(after.attended, after.held)!;
  // A flagged test or viva still counts; otherwise a lenient professor means no warning.
  if (before.relaxed && !important) return { kind: 'relaxed', percent: p };
  const target = before.minPercent;
  if (100 * after.attended < collegeMin * after.held) {
    return { kind: 'below-college', percent: p, collegeMin, toRecover: classesToRecover({ ...after, minPercent: collegeMin }) };
  }
  if (100 * after.attended < target * after.held) {
    return { kind: 'below-target', percent: p, target, toRecover: classesToRecover(after) };
  }
  if (s.verdict === 'must-go') return { kind: 'must-go', reason: s.reason, safeSkipsLeft: Math.max(0, s.safeSkipsAfterSkip) };
  if (s.verdict === 'your-call') return { kind: 'uses-reserve', safeSkipsLeft: s.safeSkipsAfterSkip };
  return { kind: 'fine', safeSkipsLeft: s.safeSkipsAfterSkip };
}

/** Only worth a word when attending crosses a line; otherwise `null` (Bunty stays quiet). */
export function reactToGo({ before, weight, collegeMin }: ReactionInput): Reaction | null {
  if (before.relaxed) return null;
  const after = afterAttending(withClass(before, weight), weight);
  const p = percent(after.attended, after.held)!;
  const wasBelow = (m: number) => before.held > 0 && 100 * before.attended < m * before.held;
  const isAbove = (m: number) => 100 * after.attended >= m * after.held;
  if (wasBelow(collegeMin) && isAbove(collegeMin)) return { kind: 'back-above-college', percent: p, collegeMin };
  if (wasBelow(before.minPercent) && isAbove(before.minPercent)) return { kind: 'back-above-target', percent: p, target: before.minPercent };
  return null;
}

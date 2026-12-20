/**
 * The student's own target next to the college minimum (ADR 0021).
 * The college minimum is the rule; the target is what the student plans to.
 * It may be above the minimum (85%) or, by the student's choice, below it (70%).
 */
export type TargetSetting = 'min' | 'min+5' | number;

/** The target as a whole percent for a subject whose college minimum is `collegeMin`. */
export function targetPercent(setting: TargetSetting | undefined, collegeMin: number): number {
  if (setting === undefined || setting === 'min') return collegeMin;
  if (setting === 'min+5') return Math.min(100, collegeMin + 5);
  if (!Number.isFinite(setting)) throw new RangeError(`target must be a number, got ${setting}`);
  return Math.max(1, Math.min(100, Math.round(setting)));
}

/** True when the student has chosen to plan below what the college requires. */
export function isBelowCollege(setting: TargetSetting | undefined, collegeMin: number): boolean {
  return targetPercent(setting, collegeMin) < collegeMin;
}

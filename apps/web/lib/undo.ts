import type { AppData } from './store';

type Bag = Record<string, unknown>;
const isBag = (x: unknown): x is Bag => typeof x === 'object' && x !== null && !Array.isArray(x);
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const isList = (x: unknown): x is readonly { id: string }[] => Array.isArray(x) && x.every((i) => isBag(i) && typeof i.id === 'string');

function revert(before: unknown, after: unknown, now: unknown): unknown {
  if (same(before, after)) return now;
  if (same(now, after)) return before;
  if (isList(before) && isList(after) && isList(now)) {
    const by = (l: readonly { id: string }[]) => Object.fromEntries(l.map((i) => [i.id, i]));
    return Object.values(revert(by(before), by(after), by(now)) as Bag);
  }
  if (isBag(before) && isBag(after) && isBag(now)) {
    const out: Bag = { ...now };
    for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const v = revert(before[k], after[k], now[k]);
      if (v === undefined) delete out[k];
      else out[k] = v;
    }
    return out;
  }
  return now; // changed again since: the later change wins
}

/** Undoes one change (`before` → `after`) and keeps everything done since. */
export function undoChange(before: AppData, after: AppData, now: AppData): AppData {
  return revert(before, after, now) as AppData;
}

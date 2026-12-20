/**
 * Bunty's words (ADR 0022). Numbers always come from @kyakaru/core; this file only
 * turns reason codes and reactions into a line, in Hinglish or English.
 */
import type { Reaction, Suggestion, Verdict } from '@kyakaru/core/attendance';
import { DEFAULT_BUNTY, type AppData, type BuntyLang, type BuntyPrefs } from './store';

export const VERDICT: Record<Verdict, { label: string; className: string; emoji: string }> = {
  'can-skip': { label: 'Can skip', className: 'bg-skip/15 text-skip', emoji: '🟢' },
  'your-call': { label: 'Your call', className: 'bg-call/20 text-[#a86a00]', emoji: '🟡' },
  'must-go': { label: 'Must go', className: 'bg-must/15 text-must', emoji: '🔴' },
};

export function buntyPrefs(data: AppData): BuntyPrefs {
  return data.bunty ?? DEFAULT_BUNTY;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : /s$/.test(word) ? 'es' : 's'}`;

export function buntySays(subject: string, s: Suggestion, lang: BuntyLang = 'hinglish'): string {
  const left = s.safeSkipsAfterSkip;
  if (lang === 'english') {
    switch (s.reason) {
      case 'important':
        return `${subject} is flagged important. You should go today.`;
      case 'below-minimum':
        return `${subject} is below your target. Get up, you need to go today ⏰`;
      case 'no-safe-skips':
        return `No safe bunks left in ${subject}. Skipping drops you below your target.`;
      case 'uses-reserve':
        return `Skipping ${subject} is safe, but only ${plural(left, 'bunk')} left after. Your call.`;
      case 'comfortable':
        return `${subject}? Relax. ${plural(left, 'bunk')} still left after this one 😎`;
      case 'relaxed':
        return `${subject}'s prof doesn't check attendance. Your call, no tension 😎`;
    }
  }
  switch (s.reason) {
    case 'important':
      return `${subject} is flagged important. Aaj toh jaana padega.`;
    case 'below-minimum':
      return `${subject} target se neeche hai. Uth ja yaar, aaj jaana padega ⏰`;
    case 'no-safe-skips':
      return `${subject} mein ek bhi safe bunk nahi bacha. Skip kiya toh target se neeche.`;
    case 'uses-reserve':
      return `${subject} skip safe hai, par uske baad sirf ${plural(left, 'bunk')} bachega. Tera call.`;
    case 'comfortable':
      return `${subject}? Chill. Iske baad bhi ${plural(left, 'bunk')} bache hain 😎`;
    case 'relaxed':
      return `${subject} wale sir attendance nahi dekhte. Tera mann, no tension 😎`;
  }
}

export type Tone = 'danger' | 'warn' | 'ok' | 'cheer';

export interface Line {
  readonly tone: Tone;
  readonly title: string;
  readonly text: string;
}

const pct = (v: number) => `${Math.floor(v)}%`;
const recover = (n: number | null, lang: BuntyLang) =>
  n === null
    ? lang === 'english'
      ? "It can't get back above this semester."
      : 'Is semester wapas upar nahi aa payega.'
    : lang === 'english'
      ? `Go to the next ${plural(n, 'class')} in a row to get back.`
      : `Wapas aane ke liye agli ${plural(n, 'class')} lagaatar jaana.`;

/** What Bunty says when the student skips, bunks or attends. */
export function reactionLine(r: Reaction, subject: string, lang: BuntyLang): Line {
  const en = lang === 'english';
  switch (r.kind) {
    case 'below-college':
      return {
        tone: 'danger',
        title: en ? `I think you should go 🙏` : 'Mujhe lagta hai तुझे जाना चाहिए 🙏',
        text: en
          ? `${subject} drops to ${pct(r.percent)}, below the college's ${r.collegeMin}%. Below that you may not be allowed to sit the exam. ${recover(r.toRecover, lang)}`
          : `${subject} ${pct(r.percent)} pe aa jayega, college ke ${r.collegeMin}% se neeche. Isse neeche exam se rok sakte hain. ${recover(r.toRecover, lang)}`,
      };
    case 'below-target':
      return {
        tone: 'warn',
        title: en ? 'Below your own target' : 'Tere target se neeche',
        text: en
          ? `${subject} goes to ${pct(r.percent)}, under your ${r.target}%. College is still fine. ${recover(r.toRecover, lang)}`
          : `${subject} ${pct(r.percent)} pe jayega, tere ${r.target}% se neeche. College wala minimum abhi safe hai. ${recover(r.toRecover, lang)}`,
      };
    case 'must-go':
      return {
        tone: 'warn',
        title: en ? 'This one was a must-go' : 'Ye wali toh jaani thi',
        text:
          r.reason === 'important'
            ? en
              ? `You flagged ${subject} as important. Sure you want to skip?`
              : `${subject} tune important mark kiya tha. Pakka skip?`
            : en
              ? `${subject} has no spare bunks after this. One more and you fall below your target.`
              : `${subject} mein iske baad koi extra bunk nahi. Ek aur gaya toh target se neeche.`,
      };
    case 'uses-reserve':
      return {
        tone: 'ok',
        title: en ? 'Okay, but careful' : 'Theek hai, par dhyan se',
        text: en
          ? `${subject} is safe, but only ${plural(r.safeSkipsLeft, 'bunk')} left. Keep them for a fever day.`
          : `${subject} safe hai, par sirf ${plural(r.safeSkipsLeft, 'bunk')} bache. Bukhaar wale din ke liye bacha ke rakh.`,
      };
    case 'relaxed':
      return {
        tone: 'ok',
        title: en ? 'Chill prof, no tension 😎' : 'Chill prof hai, tension nahi 😎',
        text: en
          ? `${subject}'s attendance isn't checked, so I won't nag. It's at ${pct(r.percent)} if you're curious.`
          : `${subject} ki attendance check nahi hoti, toh main kuch nahi bolunga. Waise ${pct(r.percent)} pe hai.`,
      };
    case 'fine':
      return {
        tone: 'ok',
        title: en ? 'Chill, this one is fine 😎' : 'Chill, ye chalega 😎',
        text: en ? `${subject} still has ${plural(r.safeSkipsLeft, 'safe bunk')} left.` : `${subject} mein abhi bhi ${plural(r.safeSkipsLeft, 'safe bunk')} bache hain.`,
      };
    case 'back-above-college':
      return {
        tone: 'cheer',
        title: en ? 'Back above the line! 🎉' : 'Wapas line ke upar! 🎉',
        text: en ? `${subject} is at ${pct(r.percent)}, above the college's ${r.collegeMin}% again.` : `${subject} ab ${pct(r.percent)} pe hai, college ke ${r.collegeMin}% se upar.`,
      };
    case 'back-above-target':
      return {
        tone: 'cheer',
        title: en ? 'Target reached 💪' : 'Target pe pahunch gaya 💪',
        text: en ? `${subject} is back at ${pct(r.percent)}, your ${r.target}% target.` : `${subject} wapas ${pct(r.percent)} pe, tera ${r.target}% target.`,
      };
  }
}

/** The worst of several reactions, for "Bunked all". */
const SEVERITY: Record<Reaction['kind'], number> = {
  'below-college': 6,
  'below-target': 5,
  'must-go': 4,
  'uses-reserve': 3,
  fine: 2,
  relaxed: 2,
  'back-above-college': 1,
  'back-above-target': 0,
};
export function worst<T extends { reaction: Reaction }>(items: readonly T[]): T | undefined {
  return [...items].sort((a, b) => SEVERITY[b.reaction.kind] - SEVERITY[a.reaction.kind])[0];
}

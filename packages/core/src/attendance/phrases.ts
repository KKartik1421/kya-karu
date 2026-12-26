/**
 * Bunty's phrase understanding (ADR 0027): what a student types or says, in
 * English, Hindi (Devanagari) or Hinglish, turned into a structured intent.
 * No AI and no network: plain rules over a normalised sentence, so it is free,
 * instant, works offline and is tested phrase by phrase.
 *
 *   "aaj sir nahi aaye"            → mark today's classes as cancelled
 *   "पहली दो नहीं गया, बाकी गया"     → first two missed, the rest attended
 *   "sirf third class jaunga"       → plan today: attend the 3rd, skip the rest
 *   "25 ko local holiday hai"       → calendar: the 25th is a holiday
 *   "kitne bunk bache?"             → a question Bunty answers from the numbers
 */
import { addDays, compareDates, weekdayOf, type IsoDate, type Weekday } from '../calendar/dates';
import type { SessionStatus } from './types';

export type MarkStatus = Exclude<SessionStatus, 'unmarked'>;

/** Which of a day's classes a phrase is about. Positions are 1-based, in time order. */
export type Scope =
  | { readonly kind: 'all' }
  | { readonly kind: 'subjects'; readonly ids: readonly string[] }
  | { readonly kind: 'positions'; readonly positions: readonly number[] }
  | { readonly kind: 'first'; readonly n: number }
  | { readonly kind: 'last'; readonly n: number }
  | { readonly kind: 'after-lunch' }
  | { readonly kind: 'before-lunch' }
  /** "9 baje wali class": the class starting at that hour. */
  | { readonly kind: 'time'; readonly hour: number; readonly minute?: number }
  /** Everything not named in an earlier part of the sentence ("baaki", "the rest"). */
  | { readonly kind: 'rest' };

export interface MarkPart {
  readonly scope: Scope;
  readonly status: MarkStatus;
}

export interface PlanPart {
  readonly scope: Scope;
  readonly choice: 'attend' | 'skip';
}

export type CalendarKind = 'holiday' | 'local-holiday' | 'vacation' | 'exam-period';

/** exams: "exams kab khatam honge?"; trip: "ticket kab book karu?", "ghar kab ja sakta hoon?" */
/** routine: "aaj ka routine kya hai", "DBMS ki class kab hai" (ADR 0061). */
export type AskTopic = 'routine' | 'bunks' | 'percent' | 'go' | 'danger' | 'subject' | 'leave' | 'days-off' | 'exams' | 'trip';

export type Intent =
  /** `to`: the same marks for every class day up to this date ("monday se wednesday nahi gaya"). */
  | { readonly kind: 'mark'; readonly date: IsoDate; readonly to?: IsoDate; readonly parts: readonly MarkPart[] }
  /** `only`: everything not mentioned gets the opposite choice ("sirf third class jaunga"). */
  | { readonly kind: 'plan'; readonly date: IsoDate; readonly parts: readonly PlanPart[]; readonly only: boolean }
  | { readonly kind: 'calendar'; readonly from: IsoDate; readonly to: IsoDate; readonly entry: CalendarKind }
  /** "OS ka syllabus khatam": the subject's classes are over from this date (ADR 0057). */
  | { readonly kind: 'ended'; readonly subjectIds: readonly string[]; readonly date: IsoDate }
  /** "Sharma sir 2 hafte chhutti pe hain": their subjects' classes don't happen (ADR 0057). */
  | { readonly kind: 'teacher-leave'; readonly subjectIds: readonly string[]; readonly from: IsoDate; readonly to: IsoDate }
  /** "aaj DBMS ki jagah OS hua": that slot counts for another subject (ADR 0057). */
  | { readonly kind: 'swap'; readonly date: IsoDate; readonly from: string; readonly to: string }
  /** "7 din seminar hai, HOD attendance denge": attendance given for any reason (ADR 0061). */
  | { readonly kind: 'duty'; readonly from: IsoDate; readonly to: IsoDate; readonly name: string }
  /** "chill mode on". `sure: false` for a grumble ("kya rakha hai class mein"): offer it, don't switch. */
  | { readonly kind: 'chill'; readonly sure: boolean }
  /** "aaj se start kar raha hoon class attend karna": attending from this day (ADR 0061). */
  | { readonly kind: 'start'; readonly date: IsoDate }
  | {
      readonly kind: 'ask';
      readonly topic: AskTopic;
      readonly date?: IsoDate;
      readonly to?: IsoDate;
      readonly subjectIds?: readonly string[];
      /** Routine only: the whole week. */
      readonly week?: true;
      /** Which exams a question is about, if it says. */
      readonly exam?: 'mid' | 'end';
    }
  | { readonly kind: 'help' }
  | { readonly kind: 'greeting' }
  | { readonly kind: 'thanks' }
  | { readonly kind: 'undo' }
  | { readonly kind: 'unknown' };

export interface PhraseSubject {
  readonly id: string;
  readonly name: string;
  readonly code?: string;
  /** "Sharma sir": lets the student name the class by its teacher. */
  readonly teacher?: string;
}

export interface PhraseContext {
  readonly today: IsoDate;
  readonly subjects: readonly PhraseSubject[];
}

// ---------------------------------------------------------------------------
// Normalising: Devanagari → Hinglish words, spelling variants → one form.
// ---------------------------------------------------------------------------

const DEVANAGARI_WORDS: Record<string, string> = {
  आज: 'aaj', कल: 'kal', परसों: 'parso', अभी: 'abhi',
  क्लास: 'class', क्लासेस: 'class', क्लासेज: 'class', कक्षा: 'class', लेक्चर: 'class', पीरियड: 'class', लैब: 'lab',
  नहीं: 'nahi', नही: 'nahi', ना: 'nahi', मत: 'nahi',
  हुई: 'hui', हुआ: 'hui', हुए: 'hui', हुयी: 'hui', हुवा: 'hui', लगी: 'hui', लगा: 'hui',
  गया: 'gaya', गई: 'gaya', गयी: 'gaya', गए: 'gaya', गये: 'gaya',
  सर: 'teacher', मैम: 'teacher', मैडम: 'teacher', टीचर: 'teacher', प्रोफेसर: 'teacher', सरजी: 'teacher',
  आए: 'aaye', आये: 'aaye', आया: 'aaye', आई: 'aaye', आयी: 'aaye', आएंगे: 'aaye',
  छुट्टी: 'chutti', छुट्टियां: 'chutti', छुट्टियाँ: 'chutti', छुट्टि: 'chutti', अवकाश: 'chutti',
  बंक: 'bunk', मारा: 'mara', मारी: 'mara', मार: 'mara', किया: 'kiya', करी: 'kiya', कर: 'kar', करूंगा: 'karunga', करूँगा: 'karunga', करूंगी: 'karunga', करूँगी: 'karunga', करना: 'karna',
  सब: 'sab', सारी: 'sab', सारे: 'sab', सभी: 'sab', पूरी: 'sab', पूरे: 'sab', सारा: 'sab', पूरा: 'sab',
  पहली: 'pehli', पहला: 'pehli', दूसरी: 'dusri', दूसरा: 'dusri', तीसरी: 'teesri', तीसरा: 'teesri', चौथी: 'chauthi', चौथा: 'chauthi',
  पांचवी: 'paanchvi', पाँचवी: 'paanchvi', पांचवीं: 'paanchvi', पाँचवीं: 'paanchvi', आखिरी: 'aakhri', आख़िरी: 'aakhri', अंतिम: 'aakhri',
  लास्ट: 'last', फर्स्ट: 'first', सेकंड: 'second', सेकेंड: 'second', थर्ड: 'third', फोर्थ: 'fourth',
  एक: 'ek', दो: 'do', तीन: 'teen', चार: 'chaar',
  की: 'ki', का: 'ka', जगह: 'jagah', जग़ह: 'jagah', बदले: 'badle', बजाय: 'bajaye', सिलेबस: 'syllabus', कोर्स: 'course', पोर्शन: 'portion',
  खत्म: 'khatam', ख़त्म: 'khatam', खतम: 'khatam', हफ्ते: 'hafte', हफ़्ते: 'hafte', हफ्ता: 'hafta', हफ़्ता: 'hafta', महीना: 'mahina', महीने: 'mahine',
  बाकी: 'baaki', बाक़ी: 'baaki', बची: 'bache', बचे: 'bache', बचा: 'bache',
  बीमार: 'bimaar', बुखार: 'bukhar', तबीयत: 'tabiyat', ख़राब: 'kharab', खराब: 'kharab',
  था: 'tha', थी: 'tha', थे: 'tha', है: 'hai', हैं: 'hai', होगी: 'hoga', होगा: 'hoga', होंगे: 'hoga', हो: 'ho',
  जाऊंगा: 'jaunga', जाऊँगा: 'jaunga', जाऊंगी: 'jaunga', जाऊँगी: 'jaunga', जाउंगा: 'jaunga', जाउंगी: 'jaunga', जाएंगे: 'jaunga',
  जाऊं: 'jaun', जाऊँ: 'jaun', जाऊ: 'jaun', जाउं: 'jaun', जाना: 'jaana', जा: 'ja', जाता: 'jata',
  कैंसिल: 'cancel', कैंसल: 'cancel', रद्द: 'cancel', ऑफ: 'off', फ्री: 'free', बंद: 'band', कॉलेज: 'college', कोलेज: 'college',
  लोकल: 'local', स्थानीय: 'local', परीक्षा: 'exam', परीक्षाएं: 'exam', एग्जाम: 'exam', एग्ज़ाम: 'exam', एग्जाम्स: 'exam', इम्तिहान: 'exam',
  वेकेशन: 'vacation', त्योहार: 'festival', मिड: 'mid', सेम: 'sem', एंड: 'end',
  से: 'se', तक: 'tak', को: 'ko', तारीख: 'tarikh', तारीख़: 'tarikh', तरीख: 'tarikh',
  लंच: 'lunch', के: 'ke', बाद: 'baad', पहले: 'pehle', सिर्फ: 'sirf', सिर्फ़: 'sirf', बस: 'sirf', केवल: 'sirf',
  कितने: 'kitne', कितना: 'kitne', कितनी: 'kitne', अटेंडेंस: 'attendance', हाजिरी: 'attendance', हाज़िरी: 'attendance', प्रतिशत: 'percent', परसेंट: 'percent',
  चाहिए: 'chahiye', घर: 'ghar', सकता: 'sakta', सकती: 'sakta', हूं: 'hoon', हूँ: 'hoon', क्या: 'kya', कौन: 'kaun', कौनसा: 'kaunsa', कौनसी: 'kaunsa',
  मेडिकल: 'medical', लीव: 'leave', ली: 'li', लिया: 'li', ले: 'le', लूं: 'lu', लूँ: 'lu',
  अटेंड: 'attend', प्रेजेंट: 'present', एब्सेंट: 'absent', स्किप: 'skip', मिस: 'miss', गायब: 'absent',
  नमस्ते: 'hello', हाय: 'hello', हेलो: 'hello', हैलो: 'hello', धन्यवाद: 'thanks', शुक्रिया: 'thanks', थैंक्स: 'thanks', मदद: 'help', हेल्प: 'help',
  अनडू: 'undo', वापस: 'wapas', गलत: 'galat', ग़लत: 'galat',
  सोमवार: 'monday', मंगलवार: 'tuesday', बुधवार: 'wednesday', गुरुवार: 'thursday', बृहस्पतिवार: 'thursday', शुक्रवार: 'friday', शनिवार: 'saturday', रविवार: 'sunday',
  जनवरी: 'january', फरवरी: 'february', मार्च: 'march', अप्रैल: 'april', मई: 'may', जून: 'june', जुलाई: 'july', अगस्त: 'august',
  सितंबर: 'september', सितम्बर: 'september', अक्टूबर: 'october', अक्तूबर: 'october', नवंबर: 'november', नवम्बर: 'november', दिसंबर: 'december', दिसम्बर: 'december',
  मैथ्स: 'maths', मैथ: 'maths', गणित: 'maths', फिजिक्स: 'physics', केमिस्ट्री: 'chemistry', नेटवर्क्स: 'networks', नेटवर्क: 'networks',
  डेटाबेस: 'database', ऑपरेटिंग: 'operating', सिस्टम: 'system', सिस्टम्स: 'systems', इंग्लिश: 'english', अंग्रेजी: 'english', हिंदी: 'hindi',
  सेमेस्टर: 'semester', दिन: 'din', डेंजर: 'danger', खतरे: 'danger', ख़तरे: 'danger', में: 'mein', मेरा: 'mera', मेरी: 'mera', मेरे: 'mera',
  रूटीन: 'routine', रुटीन: 'routine', टाइमटेबल: 'timetable', टाइम: 'time', टेबल: 'table', शेड्यूल: 'schedule', अगली: 'agli', अब: 'ab', कब: 'kab',
  शुरू: 'shuru', शुरु: 'shuru', स्टार्ट: 'start', रहा: 'raha', रही: 'raha', चिल: 'chill', मोड: 'mode', ऑन: 'on', रखा: 'rakha', इस: 'is', परवाह: 'parwah', फिक्र: 'fikar',
  सेमिनार: 'seminar', सेमीनार: 'seminar', वर्कशॉप: 'workshop', वर्कशाप: 'workshop', प्रोग्राम: 'program', कार्यक्रम: 'program', कल्चरल: 'cultural', फेस्ट: 'fest', स्पोर्ट्स: 'sports', एचओडी: 'hod',
  मिलेगी: 'milegi', मिलेगा: 'milegi', मिल: 'mil', देंगे: 'denge', देगा: 'denge', देगी: 'denge', दी: 'di', दिया: 'di', सात: 'saat', पांच: 'paanch', पाँच: 'paanch', दस: 'das', पिछले: 'pichle',
  और: 'aur', पर: 'par', लेकिन: 'lekin', फिर: 'phir', सिर्फ़ही: 'sirf',
};

/** Letter names as Hindi speech recognition writes them: "डीबीएमएस" → "dbms". */
const LETTER_NAMES: readonly [string, string][] = [
  ['डब्लू', 'w'], ['डबल्यू', 'w'], ['एक्स', 'x'], ['क्यू', 'q'], ['वाई', 'y'], ['ज़ेड', 'z'], ['जेड', 'z'], ['एफ', 'f'], ['एच', 'h'],
  ['एल', 'l'], ['एम', 'm'], ['एन', 'n'], ['एस', 's'], ['आर', 'r'], ['आई', 'i'], ['बी', 'b'], ['सी', 'c'], ['डी', 'd'], ['जी', 'g'],
  ['जे', 'j'], ['के', 'k'], ['पी', 'p'], ['टी', 't'], ['यू', 'u'], ['वी', 'v'], ['ओ', 'o'], ['ई', 'e'], ['ए', 'a'],
];

function lettersToAcronym(word: string): string | null {
  let rest = word;
  let out = '';
  while (rest.length) {
    const hit = LETTER_NAMES.find(([deva]) => rest.startsWith(deva));
    if (!hit) return null;
    out += hit[1];
    rest = rest.slice(hit[0].length);
  }
  return out.length >= 2 ? out : null;
}

const VARIANTS: readonly [RegExp, string][] = [
  [/\b(nhi|nahin|nahi|nai|nahee|nhin|naa|nah)\b/g, 'nahi'],
  [/\b(hui|huyi|hua|huwa|hue|huye|hoyi|hoi)\b/g, 'hui'],
  [/\b(gaya|gya|gayi|gyi|gaye|gye|gai|gae)\b/g, 'gaya'],
  [/\b(aaj|aj|aaja)\b/g, 'aaj'],
  [/\b(kl)\b/g, 'kal'],
  [/\b(classes|clas|klass|lecture|lectures|lec|period|periods)\b/g, 'class'],
  [/\b(sir|sirr|maam|mam|madam|mem|teacher|teachers|prof|professor|faculty|sirji)\b/g, 'teacher'],
  [/\b(aaye|aye|aya|aaya|aayi|ayi|aai|aae|aaye|aaya|aay)\b/g, 'aaye'],
  [/\b(chutti|chhutti|chhuti|chuti|chuttiyan|chhuttiyan|chutiya?n)\b/g, 'chutti'],
  [/\b(bunked|bunking)\b/g, 'bunk'],
  [/\b(maara|maari|mari|mara)\b/g, 'mara'],
  [/\b(kiya|kia|kiyaa|kari)\b/g, 'kiya'],
  [/\b(jaunga|jaaunga|jaungi|jaaungi|jaoonga|jaunga|jaoongi|jayenge|jaenge)\b/g, 'jaunga'],
  [/\b(jaun|jau|jaaun|jaau|jaaon|jaon|jaoon)\b/g, 'jaun'],
  [/\b(karunga|karungi|karoonga|krunga|krungi)\b/g, 'karunga'],
  [/\b(bache|bachey|bachi|bacha|bachhe)\b/g, 'bache'],
  [/\b(baaki|baki|baaqi|bakki)\b/g, 'baaki'],
  [/\b(pehli|pehla|pahli|pahla|pehle wali|pehle wala)\b/g, 'pehli'],
  [/\b(dusri|doosri|dusra|doosra)\b/g, 'dusri'],
  [/\b(teesri|tisri|teesra|tisra)\b/g, 'teesri'],
  [/\b(chauthi|chouthi|chautha|choutha)\b/g, 'chauthi'],
  [/\b(aakhri|akhri|aakhiri|akhiri)\b/g, 'aakhri'],
  [/\b(bimaar|bimar|beemar|beemaar)\b/g, 'bimaar'],
  [/\b(tarikh|tareekh|tarik|tareek)\b/g, 'tarikh'],
  [/\b(kitne|kitna|kitni|kitney)\b/g, 'kitne'],
  [/\b(sirf|sirff|srf|only|just)\b/g, 'sirf'],
  [/\b(didn't|didnt|did not)\b/g, 'didnt'],
  [/\b(wasn't|wasnt|was not)\b/g, 'wasnt'],
  [/\b(won't|wont|will not)\b/g, 'wont'],
  [/\b(i'll|ill|i will|i am going to|im going to|i'm going to|going to|gonna)\b/g, 'willgo'],
  [/\b(today's|todays)\b/g, 'today'],
  [/\b(cancelled|canceled|cancell|cancle|cancelld)\b/g, 'cancel'],
  [/\b(holidays)\b/g, 'holiday'],
  [/\b(exams|examination|examinations|paper|papers)\b/g, 'exam'],
  [/\b(mid-sem|midsem|midsems)\b/g, 'mid sem'],
  [/\b(end-sem|endsem)\b/g, 'end sem'],
  [/\b(vacations)\b/g, 'vacation'],
  [/\b(thank you|thankyou|thanku|thnx|thx|thanks)\b/g, 'thanks'],
  [/\b(hii+|hello|helo|hey|namaste|namaskar|yo)\b/g, 'hello'],
  [/\b(percentage|%)\b/g, 'percent'],
  [/\b(bunks)\b/g, 'bunk'],
  [/\b(maths|math|mathematics)\b/g, 'maths'],
];

const DEVANAGARI = /[\u0900-\u097F]+/g;
const HINDI_DIGITS = '०१२३४५६७८९';

/** Lower-case Hinglish with one spelling per word. Exported for tests. */
export function normalise(text: string): string {
  let t = text.replace(/[०-९]/g, (d) => String(HINDI_DIGITS.indexOf(d)));
  t = t.replace(DEVANAGARI, (w) => DEVANAGARI_WORDS[w] ?? lettersToAcronym(w) ?? w);
  t = t.toLowerCase().replace(/[’‘`]/g, "'");
  // Dates like 25/12 or 25-12 stay together; other punctuation becomes a space or a clause break.
  t = t.replace(/(\d)\s*[/.-]\s*(\d)/g, '$1/$2');
  t = t.replace(/[?!]/g, ' ? ').replace(/[,;।|]/g, ' , ').replace(/[^\p{L}\p{N}/'?,\s%]/gu, ' ');
  for (const [re, to] of VARIANTS) t = t.replace(re, to);
  return t.replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const MONTHS: Record<string, number> = {
  january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4, may: 5, june: 6, jun: 6, july: 7, jul: 7,
  august: 8, aug: 8, september: 9, sep: 9, sept: 9, october: 10, oct: 10, november: 11, nov: 11, december: 12, dec: 12,
};
const MONTH_RE = Object.keys(MONTHS).join('|');
const WEEKDAYS: Record<string, Weekday> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2, wednesday: 3, wed: 3, thursday: 4, thu: 4, thurs: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
  somvar: 1, mangalvar: 2, budhvar: 3, guruvar: 4, shukravar: 5, shanivar: 6, ravivar: 0,
};

// "present" and "absent" count as past too: you can only be present at a class that already
// happened, so "mark OS present on Friday" said on a Sunday means the Friday just gone (ADR 0040).
const PAST = /\b(tha|thi|the|hui|gaya|kiya|mara|li|was|were|wasnt|did|didnt|went|missed|attended|cancel|had|bunk mara|absent|present|bunked|aaye|pahucha|pahuncha|pohcha|reached|lagi|lag gayi|came|late)\b/;
/** Whether a message talks about something that already happened ("sir nahi aaye the"). */
export function isPastTense(text: string): boolean {
  return isPast(normalise(text));
}

function isPast(t: string): boolean {
  return PAST.test(t) && !/\b(jaunga|jaungi|willgo|hoga|karunga|rahunga|rahungi|will be)\b/.test(t);
}

function iso(y: number, m: number, d: number): IsoDate | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  // Reject 31 Feb and friends: adding 0 days round-trips only valid dates.
  return addDays(s, 0) === s ? s : null;
}

/** A day-of-month with no month: this month or the next/previous one, whichever fits the tense. */
function dayOnly(d: number, today: IsoDate, past: boolean): IsoDate | null {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const here = iso(y, m, d);
  if (past) {
    if (here && compareDates(here, today) <= 0) return here;
    return m === 1 ? iso(y - 1, 12, d) : iso(y, m - 1, d);
  }
  if (here && compareDates(here, today) >= 0) return here;
  return m === 12 ? iso(y + 1, 1, d) : iso(y, m + 1, d);
}

/** Day + month with no year: the nearest one that fits the tense. */
function dayMonth(d: number, m: number, today: IsoDate, past: boolean): IsoDate | null {
  const y = Number(today.slice(0, 4));
  const here = iso(y, m, d);
  if (!here) return null;
  if (past) return compareDates(here, today) <= 0 ? here : iso(y - 1, m, d);
  // Calendar dates months ahead are fine; only go to next year when this year's date is over 2 months gone.
  return compareDates(here, addDays(today, -60)) >= 0 ? here : iso(y + 1, m, d);
}

interface DateHit {
  readonly from: IsoDate;
  readonly to: IsoDate;
  readonly explicit: boolean;
}

const DAY = '(\\d{1,2})(?:st|nd|rd|th)?';

function findDates(t: string, today: IsoDate, past: boolean): DateHit | null {
  const one = (s: string): IsoDate | null => {
    let m = new RegExp(`^${DAY}\\s*(${MONTH_RE})$`).exec(s);
    if (m) return dayMonth(Number(m[1]), MONTHS[m[2]!]!, today, past);
    m = new RegExp(`^(${MONTH_RE})\\s*${DAY}$`).exec(s);
    if (m) return dayMonth(Number(m[2]), MONTHS[m[1]!]!, today, past);
    m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(s);
    if (m) {
      const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : null;
      return y ? iso(y, Number(m[2]), Number(m[1])) : dayMonth(Number(m[1]), Number(m[2]), today, past);
    }
    m = new RegExp(`^${DAY}$`).exec(s);
    if (m) return dayOnly(Number(m[1]), today, past);
    return null;
  };
  const DATE = `(?:${DAY}\\s*(?:${MONTH_RE})|(?:${MONTH_RE})\\s*${DAY}|\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?|${DAY})`;
  // A range: "25 se 30 tak", "25 to 30", "from 25 dec to 2 jan", "25-30".
  const range = new RegExp(`(?:from\\s+)?(${DATE})(?:\\s*tarikh)?\\s*(?:se|to|till|until|-|–)\\s*(${DATE})(?:\\s*tarikh)?`).exec(t);
  if (range) {
    // Find the two date strings inside the match.
    const parts = range[0].replace(/^from\s+/, '').split(/\s*(?:\bse\b|\bto\b|\btill\b|\buntil\b|-|–)\s*/);
    const a = parts[0]?.replace(/\s*tarikh$/, '').trim();
    let b = parts[parts.length - 1]?.replace(/\s*(tarikh|tak)$/, '').trim();
    if (a && b) {
      // "25 to 30 dec": the month on the second date applies to the first too.
      const monthOfB = new RegExp(`(${MONTH_RE})`).exec(b)?.[1];
      const aFull = /^\d{1,2}(?:st|nd|rd|th)?$/.test(a) && monthOfB ? `${a.replace(/\D/g, '')} ${monthOfB}` : a;
      const from = one(aFull);
      let to = one(b);
      if (from && to && compareDates(to, from) < 0 && /^\d{1,2}(?:st|nd|rd|th)?$/.test(b)) {
        // "28 se 2 tak": the end is in the next month.
        const next = Number(from.slice(5, 7)) === 12 ? `${Number(from.slice(0, 4)) + 1}-01` : `${from.slice(0, 4)}-${String(Number(from.slice(5, 7)) + 1).padStart(2, '0')}`;
        b = b.replace(/\D/g, '');
        to = iso(Number(next.slice(0, 4)), Number(next.slice(5, 7)), Number(b));
      }
      // "20 dec to 2 jan": the end is next year.
      if (from && to && compareDates(to, from) < 0 && !/^\d{1,2}(?:st|nd|rd|th)?$/.test(b)) to = addDays(to, 0).replace(/^\d{4}/, String(Number(to.slice(0, 4)) + 1));
      if (from && to && compareDates(from, to) <= 0) return { from, to, explicit: true };
    }
  }
  // A single date with a marker: "25 ko", "25th", "25 tarikh", "on 25", "25 dec".
  const single = new RegExp(
    `(?:\\bon\\s+)?\\b(${DAY}\\s*(?:${MONTH_RE})|(?:${MONTH_RE})\\s*${DAY}|\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?|\\d{1,2}(?:st|nd|rd|th)|\\d{1,2}(?=\\s*(?:tarikh|ko|date)\\b))`,
  ).exec(t);
  if (single) {
    const d = one(single[1]!.trim());
    if (d) return { from: d, to: d, explicit: true };
  }
  // Weekday ranges: "monday se wednesday tak", "from mon to wed".
  const names = Object.keys(WEEKDAYS).join('|');
  const wr = new RegExp(`\\b(${names})\\s*(?:se|to|till|until|-|–)\\s*(${names})\\b`).exec(t);
  if (wr) {
    const a = WEEKDAYS[wr[1]!]!;
    const b = WEEKDAYS[wr[2]!]!;
    const now = weekdayOf(today);
    const from = past ? addDays(today, -(((now - a + 7) % 7) || 7)) : addDays(today, (a - now + 7) % 7);
    return { from, to: addDays(from, (b - a + 7) % 7), explicit: true };
  }
  // Weekdays: "monday ko", "somvar".
  const wd = new RegExp(`\\b(${Object.keys(WEEKDAYS).join('|')})\\b`).exec(t);
  if (wd) {
    const target = WEEKDAYS[wd[1]!]!;
    const now = weekdayOf(today);
    const d = past ? addDays(today, -(((now - target + 7) % 7) || 7)) : addDays(today, (target - now + 7) % 7);
    return { from: d, to: d, explicit: true };
  }
  return null;
}

/** Today / yesterday / tomorrow words. Hindi "kal" means yesterday in the past tense and tomorrow otherwise. */
function relativeDay(t: string, today: IsoDate, past: boolean): IsoDate | null {
  if (/\b(day before yesterday)\b/.test(t)) return addDays(today, -2);
  if (/\b(day after tomorrow)\b/.test(t)) return addDays(today, 2);
  if (/\byesterday\b/.test(t)) return addDays(today, -1);
  if (/\btomorrow\b/.test(t)) return addDays(today, 1);
  if (/\bparso\b/.test(t)) return addDays(today, past ? -2 : 2);
  if (/\bkal\b/.test(t)) return addDays(today, past ? -1 : 1);
  if (/\b(aaj|today|abhi|tonight|this morning)\b/.test(t)) return today;
  return null;
}

// ---------------------------------------------------------------------------
// Subjects
// ---------------------------------------------------------------------------

const STOP = new Set(['and', 'of', 'the', 'for', 'in', 'to', 'lab', 'theory', 'introduction', 'intro', 'basic', 'basics', 'principles', 'fundamentals']);

/** Words a student might use for a subject: its code, its initials, and its main words. */
function aliases(s: PhraseSubject): string[] {
  const out = new Set<string>();
  const name = normaliseLatin(s.name);
  const code = s.code ? normaliseLatin(s.code) : '';
  if (code) {
    out.add(code);
    out.add(code.replace(/\s+/g, ''));
  }
  out.add(name);
  const words = name.split(' ').filter((w) => w && !STOP.has(w));
  // "Database" is said as two letters: Database Management Systems → DBMS.
  const initials = words.map((w) => (/^database/.test(w) ? 'db' : w[0])).join('');
  if (initials.length >= 2) out.add(initials);
  if (words.some((w) => /^database/.test(w))) out.add(words.map((w) => w[0]).join(''));
  for (const w of words) if (w.length >= 4) out.add(w);
  const isLab = /\blab\b/.test(name) || /\blab\b/.test(code);
  // A lab is only named with "lab": "dbms lab" or just "the lab", never plain "dbms".
  const list = [...out].filter(Boolean).map((a) => (isLab && !/\blab\b/.test(a) ? `${a} lab` : a));
  // The teacher's name works too: "Sharma sir ki class", "sharma ma'am", or just "sharma".
  const teacher = s.teacher ? normaliseLatin(s.teacher) : '';
  const titles = new Set(['sir', 'mam', 'maam', 'madam', 'ma', 'am', 'dr', 'prof', 'professor', 'mr', 'mrs', 'ms', 'miss', 'ji']);
  const teacherWords = teacher ? [teacher, ...teacher.split(' ').filter((w) => w.length >= 3 && !titles.has(w))] : [];
  return [...(isLab ? [...list, 'lab', 'practical'] : list), ...teacherWords];
}

function normaliseLatin(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\b(maths|math|mathematics)\b/g, 'maths')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Subjects named in a clause, longest match first so "dbms lab" beats "dbms". */
function findSubjects(clause: string, subjects: readonly PhraseSubject[]): string[] {
  const hits: { id: string; at: number; len: number }[] = [];
  for (const s of subjects) {
    for (const a of aliases(s)) {
      const re = new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
      const m = re.exec(clause);
      if (m) hits.push({ id: s.id, at: m.index, len: a.length });
    }
  }
  hits.sort((x, y) => y.len - x.len);
  const taken: { at: number; end: number }[] = [];
  const ids: string[] = [];
  for (const h of hits) {
    if (taken.some((r) => h.at < r.end && h.at + h.len > r.at)) continue;
    taken.push({ at: h.at, end: h.at + h.len });
    if (!ids.includes(h.id)) ids.push(h.id);
  }
  return ids;
}

// ---------------------------------------------------------------------------
// Scope and status of one clause
// ---------------------------------------------------------------------------

const ORDINALS: Record<string, number> = {
  pehli: 1, first: 1, '1st': 1, dusri: 2, second: 2, '2nd': 2, teesri: 3, third: 3, '3rd': 3,
  chauthi: 4, fourth: 4, '4th': 4, paanchvi: 5, fifth: 5, '5th': 5, sixth: 6, '6th': 6,
};
const COUNTS: Record<string, number> = { ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, chaar: 4, four: 4, '1': 1, '2': 2, '3': 3, '4': 4 };

function scopeOf(clause: string, subjects: readonly PhraseSubject[]): Scope | null {
  const ids = findSubjects(clause, subjects);
  if (ids.length) return { kind: 'subjects', ids };
  const at = /\b(\d{1,2})(?::(\d{2}))?\s*(?:baje|bje|o'?clock|am|pm)\b|\bat (\d{1,2})(?::(\d{2}))?\b/.exec(clause);
  if (at) {
    let hour = Number(at[1] ?? at[3]);
    const minute = at[2] ?? at[4];
    // Classes run 8 am to 7 pm: "2 baje" is 2 pm.
    if (hour < 8) hour += 12;
    if (/\bpm\b/.test(clause) && hour < 12) hour += 12;
    if (hour <= 23) return { kind: 'time', hour, ...(minute ? { minute: Number(minute) } : {}) };
  }
  if (/\b(baaki|rest|remaining|others|other)\b/.test(clause)) return { kind: 'rest' };
  if (/\b(lunch ke baad|after lunch|afternoon|dopahar)\b/.test(clause)) return { kind: 'after-lunch' };
  if (/\b(lunch se pehle|lunch ke pehle|before lunch|morning|subah)\b/.test(clause)) return { kind: 'before-lunch' };
  // "pehli do", "first two", "first 2"
  let m = /\b(pehli|first|shuru ki)\s+(ek|one|do|two|teen|three|chaar|four|[1-4])\b/.exec(clause);
  if (m) return { kind: 'first', n: COUNTS[m[2]!]! };
  m = /\b(aakhri|last)\s+(ek|one|do|two|teen|three|chaar|four|[1-4])\b/.exec(clause);
  if (m) return { kind: 'last', n: COUNTS[m[2]!]! };
  if (/\b(aakhri|last)\b/.test(clause)) return { kind: 'last', n: 1 };
  const positions = [...clause.matchAll(/\b(pehli|first|1st|dusri|second|2nd|teesri|third|3rd|chauthi|fourth|4th|paanchvi|fifth|5th|sixth|6th)\b/g)].map((x) => ORDINALS[x[1]!]!);
  if (positions.length) return { kind: 'positions', positions: [...new Set(positions)] };
  if (/\b(sab|all|every|full|poora|puri)\b/.test(clause)) return { kind: 'all' };
  return null;
}

function statusOf(clause: string): MarkStatus | null {
  // Attendance not taken for you (late, no proxy) counts as missed; a proxy counts as attended.
  if (/\battendance (nahi|nhi) (lagi|lag|mili)\b|\b(absent|nahi) lag (gaya|gayi|gya)\b|\bmarked absent\b|\bgot absent\b/.test(clause)) return 'missed';
  if (/\bproxy (lag|lagi|lagwa|laga|mil|di)|\battendance (lag gayi|lagi|lag gaya|mil gayi)\b|\bmarked present\b/.test(clause)) return 'attended';
  // No class / teacher didn't come / cancelled.
  if (
    /\bno class\b/.test(clause) ||
    /\bcancel\b/.test(clause) ||
    /\bclass (nahi|didnt|wasnt) (hui|tha|hai|happen|happened|hold|held)\b/.test(clause) ||
    /\b(class|lab)\b.*\bnahi (hui|tha|hoga|hai)\b/.test(clause) ||
    /\bnahi hui\b/.test(clause) ||
    /\bteacher\b.*\b(nahi aaye|didnt come|absent|not come|chutti pe|leave pe|on leave)\b/.test(clause) ||
    /\bteacher nahi\b/.test(clause) ||
    /\b(free period|class off|off tha|class nahi lagi)\b/.test(clause)
  )
    return 'cancelled';
  if (/\b(bimaar|sick|ill|fever|bukhar|medical|duty leave|tabiyat kharab|hospital|on leave|took leave)\b/.test(clause) || /\b(chutti|leave) (li|le li|liya|le)\b/.test(clause))
    return 'excused';
  if (
    /\b(bunk|skip|skipped|missed|miss|absent)\b/.test(clause) ||
    /\b(attend|ja|jaa|pahunch|pahuch|class kar)\s+(nahi|nhi)\s+(kar|ho|pa)?\s*(paya|payi|saka|saki|pa|paaya|hua|hui)\b/.test(clause) ||
    /\b(attend|gaya)\s+nahi\b/.test(clause) ||
    /\bnahi gaya\b/.test(clause) ||
    /\bgaya nahi\b/.test(clause) ||
    /\bdidnt (go|attend)\b/.test(clause) ||
    /\b(not|nahi) (attend|attended|went)\b/.test(clause) ||
    /\bsoya\b|\bso gaya\b|\boverslept\b/.test(clause)
  )
    return 'missed';
  // "din kharab gaya", "time nikal gaya": gaya that isn't about going to class.
  const going = clause.replace(/\b(kharab|bekar|waste|bigad|ho|chala|nikal|bhool|mil|reh|rah|ruk|thak|pad|lag|so|beet|guzar)\s+gaya\b/g, '');
  if (/\b(gaya|went|attend|attended|present|full attendance|done)\b/.test(going)) return 'attended';
  return null;
}

function splitClauses(t: string): string[] {
  return t
    .replace(/\b(baaki|rest|remaining)\b/g, ', $1')
    .split(/\s*(?:,|\baur\b|\band\b|\bbut\b|\bpar\b|\blekin\b|\bphir\b|\bthen\b)\s*/)
    .map((c) => c.trim())
    .filter(Boolean);
}

/** "DBMS gaya, OS nahi": a bare "nahi" flips the previous clause's status. */
function negate(s: MarkStatus): MarkStatus {
  return s === 'attended' ? 'missed' : s === 'missed' ? 'attended' : s;
}

function markParts(t: string, subjects: readonly PhraseSubject[]): MarkPart[] | null {
  const clauses = splitClauses(t);
  const parts: MarkPart[] = [];
  let pending: Scope[] = [];
  let last: MarkStatus | null = null;
  for (const c of clauses) {
    const scope = scopeOf(c, subjects);
    let status = statusOf(c);
    if (!status && last && /\b(nahi|not|no)\b/.test(c)) status = negate(last);
    if (!status && last && scope && pending.length === 0 && parts.length > 0 && !/\b(nahi|not)\b/.test(c) && /\b(bhi|too|also)\b/.test(c)) status = last;
    if (!status) {
      if (scope) pending.push(scope);
      continue;
    }
    const hadPending = pending.length > 0;
    for (const p of pending) parts.push({ scope: p, status });
    pending = [];
    // "9 baje wali class mein late pahucha, attendance nahi lagi": the status belongs to the class named before.
    if (scope || !hadPending) parts.push({ scope: scope ?? (parts.length ? { kind: 'rest' } : { kind: 'all' }), status });
    last = status;
  }
  // "went to OS and CN": a subject after the verb shares it.
  if (last) for (const p of pending) parts.push({ scope: p, status: last });
  // "Everything" and then something else with no class named: too unclear to guess.
  const allAt = parts.findIndex((p) => p.scope.kind === 'all');
  if (allAt >= 0 && parts.some((p, i) => i > allAt && p.status !== parts[allAt]!.status)) return null;
  return parts.length ? parts : null;
}

function planParts(t: string, subjects: readonly PhraseSubject[]): PlanPart[] | null {
  const parts: PlanPart[] = [];
  const pending: Scope[] = [];
  for (const c of splitClauses(t)) {
    const named = scopeOf(c, subjects);
    const scope = named ?? (parts.length ? { kind: 'rest' as const } : { kind: 'all' as const });
    let choice: 'attend' | 'skip' | null = null;
    if (/\b(nahi jaunga|nahi jaun|wont go|not go|not going|skip|bunk|chhod|chod)\b/.test(c)) choice = 'skip';
    else if (/\b(jaunga|willgo|go|attend|karunga)\b/.test(c)) choice = 'attend';
    if (!choice) {
      // "dbms aur cn jaunga" / "go to dbms and cn": the subject shares the verb.
      if (named) {
        const prev = parts[parts.length - 1];
        if (prev) parts.push({ scope: named, choice: prev.choice });
        else pending.push(named);
      }
      continue;
    }
    for (const p of pending.splice(0)) parts.push({ scope: p, choice });
    parts.push({ scope, choice });
  }
  return parts.length ? parts : null;
}

// ---------------------------------------------------------------------------
// The intent
// ---------------------------------------------------------------------------

/** What the student wants, from one message. */
export function understand(text: string, ctx: PhraseContext): Intent {
  const t = normalise(text);
  if (!t) return { kind: 'unknown' };
  const past = isPast(t);
  const isQuestion = /\?/.test(t) || /\b(kya|kitne|how|should|can i|kaunsa|kaun|which|kab|when|what|chahiye)\b/.test(t) || /\bjaun\b/.test(t);

  if (/^(undo|wapas|galat|galat hai|galat ho gaya|undo kar|undo karo|wrong|that's wrong|thats wrong)$/.test(t)) return { kind: 'undo' };
  if (/\b(help|madad|what can i say|kya bol sakta|kya bolu|kya kar sakte|commands|options)\b/.test(t)) return { kind: 'help' };
  if (/^(thanks|thanks bunty|thanks bro|thanks yaar|ok thanks|shukriya)$/.test(t) || /^thanks\b/.test(t)) return { kind: 'thanks' };
  if (/^(hello|hi|hey|bunty|kaise ho|how are you|sup|whats up|kya haal|good morning|gm)( bunty| bro| yaar)?$/.test(t)) return { kind: 'greeting' };

  const dates = findDates(t, ctx.today, past);
  const rel = relativeDay(t, ctx.today, past);

  // Attendance given, chill mode, starting late, the routine (ADR 0061).
  const away = timeAway(t, ctx, dates, rel, past, isQuestion);
  if (away) return away;

  // Changes to a subject's classes (ADR 0057), before holidays: "chutti pe" is about a teacher here.
  const special = classChange(t, ctx, dates, rel, past);
  if (special) return special;

  // Calendar: holidays, vacations, exams on a date or range.
  const holidayWord = /\b(chutti|holiday|college band|college closed|band rahega|band hai|band tha|off hai|off rahega|off tha)\b/.test(t) && !/\b(chutti|leave) (li|le li|liya|le|lu)\b/.test(t);
  const vacationWord = /\b(vacation|break|vacations)\b/.test(t) && !/\blunch break\b/.test(t);
  const examWord = /\b(exam|mid sem|end sem|sessional|sessionals|practicals?|viva)\b/.test(t);
  if (!isQuestion && (holidayWord || vacationWord || (examWord && (dates?.explicit ?? false)))) {
    const when = dates ?? (rel ? { from: rel, to: rel, explicit: false } : null);
    if (when) {
      const entry: CalendarKind = examWord && !holidayWord ? 'exam-period' : vacationWord ? 'vacation' : /\blocal\b/.test(t) ? 'local-holiday' : 'holiday';
      return { kind: 'calendar', from: when.from, to: when.to, entry };
    }
  }

  // Questions Bunty answers from the numbers.
  if (isQuestion) {
    const subjectIds = findSubjects(t, ctx.subjects);
    const exam = /\bmid\b|\bmid sem\b|sessional|internal/.test(t) ? ('mid' as const) : /\bend sem\b|\bfinal|semester exam/.test(t) ? ('end' as const) : undefined;
    // Exams and the trip home (spec §4.9).
    if (/\b(ticket|tickets|booking|irctc|tatkal|train|bus)\b/.test(t) || (/\b(ghar|home)\b/.test(t) && /\b(kab|when)\b/.test(t) && !dates)) {
      return { kind: 'ask', topic: 'trip', ...(exam ? { exam } : {}) };
    }
    if (examWord && /\b(kab|when|date|dates|start|shuru|khatam|end|over|honge|hoga|hogi|hai)\b/.test(t)) {
      return { kind: 'ask', topic: 'exams', ...(exam ? { exam } : {}) };
    }
    if (/\b(ghar|home)\b/.test(t) || /\b(chutti|leave|off) (le sakta|le lu|lu|le loon|take)\b/.test(t)) {
      if (/\b(kitne din|how many days|kitni chutti|kitne chutti)\b/.test(t)) return { kind: 'ask', topic: 'days-off' };
      const when = dates ?? (rel ? { from: rel, to: rel, explicit: false } : null);
      return when ? { kind: 'ask', topic: 'leave', date: when.from, to: when.to } : { kind: 'ask', topic: 'days-off' };
    }
    if (/\b(kitne din|how many days)\b/.test(t)) return { kind: 'ask', topic: 'days-off' };
    if (/\b(danger|risk|kam|low|kharab|short|neeche|below)\b/.test(t)) return { kind: 'ask', topic: 'danger' };
    if (/\b(bunk|skip|miss|chhod)\b/.test(t) && /\b(kitne|how many|bache|left|remaining)\b/.test(t)) return { kind: 'ask', topic: 'bunks' };
    if (/\b(jaun|jaana chahiye|should i go|go or not|jaun ya nahi|chalu|class jaun|skip karu|bunk karu|bunk kar sakta|skip kar sakta|can i skip|can i bunk)\b/.test(t)) {
      return { kind: 'ask', topic: 'go', date: dates?.from ?? rel ?? ctx.today, ...(subjectIds.length ? { subjectIds } : {}) };
    }
    if (subjectIds.length) return { kind: 'ask', topic: 'subject', subjectIds };
    if (/\b(attendance|percent|kitni hai|kitna hai|how much|mera score)\b/.test(t)) return { kind: 'ask', topic: 'percent' };
    if (/\b(bunk|skip)\b/.test(t)) return { kind: 'ask', topic: 'bunks' };
  }

  const date = dates?.from ?? rel ?? ctx.today;

  // Plans for today or a later day: "second class jaunga", "pehli do nahi jaunga".
  if (/\b(jaunga|willgo|wont go|karunga|not going|nahi jaunga)\b/.test(t) && compareDates(date, ctx.today) >= 0) {
    const parts = planParts(t, ctx.subjects);
    if (parts) return { kind: 'plan', date, parts, only: /\bsirf\b/.test(t) };
  }

  // Several separate days or a whole week in one sentence: too easy to get wrong, so leave it
  // to the AI helper (or ask the student to say one day at a time).
  const dayNames = t.match(new RegExp(`\\b(${Object.keys(WEEKDAYS).join('|')})\\b`, 'g')) ?? [];
  const severalDays = (dayNames.length >= 2 && !(dates && dates.to !== dates.from)) || /\b(hafte|hafta|week|mahine|mahina|month)\b/.test(t);
  // Marking what happened.
  const parts = severalDays ? null : markParts(t, ctx.subjects);
  if (parts) {
    // "kal" already means yesterday in the past tense. A future date stays as said; the app only lets
    // "No class" be set ahead ("kal class nahi hogi") and offers a plan for the rest.
    const to = dates && dates.to !== dates.from && Date.parse(dates.to) - Date.parse(dates.from) <= 31 * 86400000 ? dates.to : undefined;
    return { kind: 'mark', date, ...(to ? { to } : {}), parts };
  }

  // A bare question about a subject or numbers without a question word.
  if (/\b(bunk|bunks)\b/.test(t) && /\b(bache|left|kitne)\b/.test(t)) return { kind: 'ask', topic: 'bunks' };
  if (/\b(attendance|percent)\b/.test(t) && t.split(' ').length <= 4) return { kind: 'ask', topic: 'percent' };
  const ids = findSubjects(t, ctx.subjects);
  if (ids.length && t.split(' ').length <= 3) return { kind: 'ask', topic: 'subject', subjectIds: ids };
  return { kind: 'unknown' };
}

// ---------------------------------------------------------------------------
// Classes over, teacher on leave, class swaps (ADR 0057)
// ---------------------------------------------------------------------------

const UNITS: Record<string, number> = { din: 1, day: 1, days: 1, hafte: 7, hafta: 7, week: 7, weeks: 7, mahina: 30, mahine: 30, month: 30, months: 30 };
const NUM: Record<string, number> = { ...COUNTS, paanch: 5, five: 5, das: 10, ten: 10, aath: 8, saat: 7, chhe: 6, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, '14': 14, '15': 15, '20': 20, '30': 30 };

/** Subjects a teacher teaches, when the sentence names the teacher: "sharma teacher …". */
function subjectsOfTeacher(t: string, subjects: readonly PhraseSubject[]): string[] {
  const titles = /^(teacher|sir|mam|maam|madam|dr|prof|professor|mr|mrs|ms|miss|ji)$/;
  return subjects
    .filter((s) => {
      if (!s.teacher) return false;
      const words = normaliseLatin(s.teacher).split(' ').filter((w) => w.length >= 3 && !titles.test(w));
      return words.some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(t));
    })
    .map((s) => s.id);
}

function classChange(t: string, ctx: PhraseContext, dates: DateHit | null, rel: IsoDate | null, past: boolean): Intent | null {
  // Swap: "DBMS ki jagah OS hua", "OS instead of DBMS".
  const swap = /\b(ki jagah|ke jagah|ki jaga|ke badle|ki badle|ke bajaye|instead of|in place of)\b/.exec(t);
  if (swap) {
    const left = findSubjects(t.slice(0, swap.index), ctx.subjects);
    const right = findSubjects(t.slice(swap.index + swap[0].length), ctx.subjects);
    if (left.length && right.length && left.at(-1) !== right[0]) {
      const english = /instead|in place/.test(swap[1]!);
      const date = dates?.from ?? rel ?? ctx.today;
      return { kind: 'swap', date, from: english ? right[0]! : left.at(-1)!, to: english ? left.at(-1)! : right[0]! };
    }
  }

  // Classes over: "OS ka syllabus khatam", "DBMS ki classes khatam ho gayi", "maths course complete".
  const over = /\b(khatam|complete|completed|over|finish|finished|done|pura|poora)\b/.test(t);
  // "DBMS ki class khatam" with no day named means the subject, not today's class.
  const course = /\b(syllabus|course|portion|padhai|padhana)\b/.test(t) || /\b(saari class|sab class|no more class|ab class nahi|ab koi class nahi)\b/.test(t) || (/\bclass (khatam|over|finished|complete)\b/.test(t) && !dates && !rel);
  if (over && course && !/\?/.test(t)) {
    const ids = findSubjects(t, ctx.subjects);
    if (ids.length) return { kind: 'ended', subjectIds: ids, date: dates?.from ?? rel ?? ctx.today };
  }

  // Teacher on leave: "Sharma sir 2 hafte chhutti pe hain", "DBMS sir 15 tak nahi aayenge".
  const awayWords = /\b(chutti|leave|chhutti)\b\s*(pe|par|on|mein)\b|\bon leave\b|\b(nahi aayenge|nahi aaenge|nahi aayegi|nahi aaegi|nahi aaengi|wont come|won t come|not coming|away|bahar gaye|bahar hai|bahar hain)\b/.test(t);
  const span = /\b(\d{1,2}|ek|do|teen|chaar|paanch|das|one|two|three|four|five|ten|saat|aath|chhe)\s*(din|days?|hafte|hafta|weeks?|mahina|mahine|months?)\b/.exec(t);
  const until = dates && (dates.to !== dates.from || /\b(tak|till|until)\b/.test(t));
  if (awayWords && (span || until) && !/\?/.test(t)) {
    const byTeacher = subjectsOfTeacher(t, ctx.subjects);
    const ids = byTeacher.length ? byTeacher : /\bteacher\b/.test(t) ? findSubjects(t, ctx.subjects) : [];
    if (ids.length) {
      let from = rel ?? ctx.today;
      let to: IsoDate;
      if (dates && dates.to !== dates.from) {
        from = dates.from;
        to = dates.to;
      } else if (until && dates) {
        to = dates.from;
      } else {
        const n = NUM[span![1]!] ?? 1;
        to = addDays(from, n * (UNITS[span![2]!] ?? 1) - 1);
      }
      if (compareDates(to, from) >= 0) return { kind: 'teacher-leave', subjectIds: ids, from, to };
    }
  }
  void past;
  return null;
}

// ---------------------------------------------------------------------------
// Attendance given, chill mode, starting late, the routine (ADR 0061)
// ---------------------------------------------------------------------------

/** Reasons a college gives attendance for, and how to name them. Any other reason works with "attendance milegi". */
const REASONS: readonly [RegExp, string][] = [
  [/\bworkshops?\b/, 'Workshop'],
  [/\bseminars?\b/, 'Seminar'],
  [/\bwebinars?\b/, 'Webinar'],
  [/\bcultural\b|\bprogram(me)?s?\b|\bannual (day|function)\b/, 'Cultural program'],
  [/\bhackathons?\b/, 'Hackathon'],
  [/\b(tech ?fest|fest|fests)\b/, 'Fest'],
  [/\b(sports?|tournament|match|khel)\b/, 'Sports'],
  [/\b(ncc|nss)\b/, 'NCC / NSS'],
  [/\bconference\b/, 'Conference'],
  [/\b(competition|contest|quiz)\b/, 'Competition'],
  [/\b(industrial|industry|college|field) (visit|trip)\b/, 'College visit'],
  [/\b(training|bootcamp|camp)\b/, 'Training'],
  [/\bplacement (drive|talk|training)\b/, 'Placement drive'],
  [/\b(volunteer|volunteering|event)\b/, 'College event'],
  [/\bduty\b/, 'Duty'],
];
const GIVEN = /\battendance\b.*\b(milegi|milega|milegy|mil|mili|denge|dega|degi|de|di|given|give|gives|granted|grant|count|lagegi|lagega|lagi|lag)\b|\b(give|gives|gave|giving|get|got|given|granted)\b.*\battendance\b/;
const REFUSED = /\battendance (nahi|not)\b|\bnahi (milegi|milega|mili|mil|denge|dega|degi|di|de|lagegi|lagi|count)\b|\b(no|without) attendance\b|\b(wont|not|didnt|dont) (give|get|count|be given)\b/;
const SPAN = /\b(\d{1,3}|ek|do|teen|chaar|paanch|chhe|saat|aath|das|one|two|three|four|five|ten)\s*(din|days?|hafte|hafta|weeks?|mahina|mahine|months?)\b/;

function timeAway(t: string, ctx: PhraseContext, dates: DateHit | null, rel: IsoDate | null, past: boolean, isQuestion: boolean): Intent | null {
  const ids = findSubjects(t, ctx.subjects);

  // Attendance given: "kal se 7 din workshop hai, HOD attendance denge".
  const reason = REASONS.find(([re]) => re.test(t))?.[1];
  const given = GIVEN.test(t);
  const span = SPAN.exec(t);
  const ranged = !!dates && dates.to !== dates.from;
  const teacherAway = /\bteacher\b/.test(t) && !given;
  if (!isQuestion && !ids.length && !teacherAway && !REFUSED.test(t) && !/\b(exam|proxy)\b/.test(t) && (reason ? given || span || ranged : given && (span || ranged || /\bhod\b/.test(t)))) {
    // The length is taken out first: "20 se 7 din" isn't the 20th to the 7th.
    const rest = span ? t.replace(span[0], ' ').replace(/\b(\d{1,2})(?:st|nd|rd|th)? se\b/, '$1 tarikh') : t;
    const at = span ? findDates(rest, ctx.today, past) : dates;
    const n = span ? Math.min(120, (NUM[span[1]!] ?? (Number(span[1]) || 1)) * (UNITS[span[2]!] ?? 1)) : 1;
    const back = /\b(pichle|last|past|previous)\b/.test(t) || /\b(tha|was)\b/.test(t);
    let from: IsoDate;
    let to: IsoDate;
    if (at && at.to !== at.from) ({ from, to } = at);
    else if (!span && at && /\b(tak|till|until)\b/.test(t)) [from, to] = [ctx.today, at.from];
    else if (span && !at && !rel && back) [from, to] = [addDays(ctx.today, 1 - n), ctx.today];
    else {
      from = at?.from ?? rel ?? ctx.today;
      to = addDays(from, n - 1);
    }
    if (compareDates(from, to) <= 0) return { kind: 'duty', from, to, name: reason ?? 'Attendance given' };
  }

  // Starting: "aaj se class attend karna start kar raha hoon", "chill mode off".
  if (/\bchill mode (off|band|hata|hatao|khatam|over)\b/.test(t)) return { kind: 'start', date: rel ?? ctx.today };
  const fromDay = /\b(aaj|kal|parso|ab|abhi|today|tomorrow|tarikh|\d{1,2}(?:st|nd|rd|th)?|\w+day|\w+var) (hi )?se\b|\b(from|starting) (today|now|tomorrow|next|\d|\w+day)/.test(t) || /\b(ab|now)\b.*\b(start|shuru)\b/.test(t);
  const doing = /\b(start|shuru) (kar|karunga|karna|karta|karti|karte|kiya|attending|going|coming)\b|\b(attend|jaunga|willgo|regular|aaunga|aaungi)\b|\bclass (jaana|ja|jaa) ?(raha|rahi|shuru|start)?\b/.test(t);
  const otherThing = /\b(exam|chutti|holiday|vacation|leave|workshop|seminar|gym|padhai|study|studying|ghar|home|trip|diet|nahi|not|wont|dont|bunk|skip|lunch|lab|pehli|dusri|teesri|sirf|first|second|third|last)\b/.test(t);
  if (!isQuestion && fromDay && doing && !otherThing && !ids.length && !ranged) {
    const at = dates ?? findDates(t.replace(/\b(\d{1,2})(?:st|nd|rd|th)? se\b/, '$1 tarikh'), ctx.today, past);
    return { kind: 'start', date: at?.from ?? rel ?? ctx.today };
  }

  // Chill mode: said plainly, or only grumbled about.
  if (
    /\bchill mode\b/.test(t) ||
    /\b(attendance|class) ki (koi )?(parwah|parvah|fikar|fikr|tension) nahi\b/.test(t) ||
    /\b(don't|dont|don t|do not) (really )?care\b.*\b(attendance|class|bunk)\b/.test(t) ||
    /\b(attendance|bunk) (mat|nahi) (gin|ginna|count|track)\b/.test(t) ||
    /\b(stop|dont|don't) (count|counting|track|tracking)\b.*\b(attendance|bunk|class)?\b/.test(t)
  )
    return { kind: 'chill', sure: true };
  if (!ids.length && /\bkya rakha\b/.test(t) && /\bclass\b/.test(t)) return { kind: 'chill', sure: false };

  // The routine: which classes, when.
  const examWord = /\b(exam|mid sem|end sem|viva|date sheet)\b/.test(t);
  const deciding = /\b(jaun|jaunga|jaana|skip|bunk|miss|attend|chhod|gaya|went|nahi|bache|left|safe|percent)\b/.test(t);
  const named = /\b(routine|rutin|time ?table|schedule)\b/.test(t) && !/\b(change|edit|add|upload|photo|daal|dal|badal|badalna|banana|set)\b/.test(t);
  const which = /\b(next|agli) class\b|\b(kaunsi|kaunsa|kaun si|kaun kaun si|kitne|which|what) class\b|\bhow many class\b/.test(t) || (isQuestion && /\bclass hai\b/.test(t));
  const whenIs = ids.length > 0 && /\b(kab|kitne baje|when|what time)\b/.test(t);
  if (!examWord && !deciding && (named || which || whenIs)) {
    const week = /\b(hafte|hafta|week|weekly|sab)\b/.test(t);
    const date = dates?.from ?? rel;
    return { kind: 'ask', topic: 'routine', ...(date ? { date } : {}), ...(ids.length ? { subjectIds: ids } : {}), ...(week ? { week: true as const } : {}) };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Applying a scope to a day's classes
// ---------------------------------------------------------------------------

/** One class on the day, in time order. */
export interface DaySlot {
  readonly slotId: string;
  readonly subjectId: string;
  /** `HH:MM`. */
  readonly start: string;
}

const LUNCH = '12:30';

function pick(scope: Scope, day: readonly DaySlot[], used: ReadonlySet<string>): DaySlot[] {
  switch (scope.kind) {
    case 'all':
      return [...day];
    case 'subjects':
      return day.filter((s) => scope.ids.includes(s.subjectId));
    case 'positions':
      return scope.positions.flatMap((p) => (day[p - 1] ? [day[p - 1]!] : []));
    case 'first':
      return day.slice(0, scope.n);
    case 'last':
      return day.slice(Math.max(0, day.length - scope.n));
    case 'time': {
      // The class starting nearest that time, within half an hour ("9 baje" also finds 8:50).
      const target = scope.hour * 60 + (scope.minute ?? 0);
      const gap = (s: DaySlot) => Math.abs(Number(s.start.slice(0, 2)) * 60 + Number(s.start.slice(3, 5)) - target);
      const best = [...day].sort((a, b) => gap(a) - gap(b))[0];
      return best && gap(best) <= 30 ? [best] : [];
    }
    case 'after-lunch':
      return day.filter((s) => s.start >= LUNCH);
    case 'before-lunch':
      return day.filter((s) => s.start < LUNCH);
    case 'rest':
      return day.filter((s) => !used.has(s.slotId));
  }
}

/** Which status each class gets. Later parts don't override earlier ones. */
export function resolveMarks(parts: readonly MarkPart[], day: readonly DaySlot[]): { slotId: string; status: MarkStatus }[] {
  const used = new Set<string>();
  const out: { slotId: string; status: MarkStatus }[] = [];
  for (const p of parts) {
    for (const s of pick(p.scope, day, used)) {
      if (used.has(s.slotId)) continue;
      used.add(s.slotId);
      out.push({ slotId: s.slotId, status: p.status });
    }
  }
  return out;
}

/** The attend/skip choice per class; with `only`, unmentioned classes get the opposite of what was said. */
export function resolvePlan(parts: readonly PlanPart[], only: boolean, day: readonly DaySlot[]): Record<string, 'attend' | 'skip'> {
  const used = new Set<string>();
  const out: Record<string, 'attend' | 'skip'> = {};
  for (const p of parts) {
    for (const s of pick(p.scope, day, used)) {
      if (used.has(s.slotId)) continue;
      used.add(s.slotId);
      out[s.slotId] = p.choice;
    }
  }
  if (only && parts.length) {
    const other = parts[0]!.choice === 'attend' ? 'skip' : 'attend';
    for (const s of day) if (!used.has(s.slotId)) out[s.slotId] = other;
  }
  return out;
}

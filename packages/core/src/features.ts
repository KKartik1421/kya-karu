import type { IntroQuestion } from './intro';

/**
 * The feature registry: the one list of every KYA KARU feature.
 *
 * Navigation, the Squad hub, the home page cards/roadmap and the orchestrator
 * all read from here. Never hard-code a feature list anywhere else
 * (ADR 0011, docs/adding-a-feature.md). To add a feature, add one entry.
 */

/** Where a feature is in its life. Only `live` and `beta` can be opened. */
export type FeatureStatus = 'live' | 'beta' | 'coming-soon' | 'off';

/** A mascot guide: the face and voice of a feature or of the orchestrator (ADR 0010). */
export interface Guide {
  /** Stable id, also used for asset file names (e.g. `bunty.webp`). */
  readonly id: string;
  readonly name: string;
  readonly animal: string;
  /** Placeholder until the 3D render exists. */
  readonly emoji: string;
}

export interface Feature {
  /** Stable id, also the folder name of the feature module. */
  readonly id: string;
  readonly name: string;
  /** One line shown on cards: what this feature does for the student. */
  readonly tagline: string;
  /** What the guide does, as a short verb phrase after their name ("Bunty …"): the website hero lists every guide this way. */
  readonly pitch: string;
  /** What it does, in a few short student-language points (website, squad cards). Built or planned, per `status`. */
  readonly highlights: readonly string[];
  /**
   * Everything behind each highlight, in the same order (ADR 0057): shown when a homepage card is
   * opened. Optional: a guide not built yet can leave it out.
   */
  readonly details?: readonly (readonly string[])[];
  readonly guide: Guide;
  /** App route, under `apps/web/app/(features)/`. */
  readonly route: `/${string}`;
  /** Roadmap phase it ships in (docs/01-vision.md). */
  readonly phase: number;
  readonly status: FeatureStatus;
  /**
   * What this guide asks right after login (ADR 0054), even before the feature ships, so it
   * already knows the student on day one. All optional.
   */
  readonly intro?: readonly IntroQuestion[];
  /** How the guide says hello before those questions, in Hinglish (the English uses `pitch`). */
  readonly introHello?: string;
}

/** Sheru leads the squad and is the "Kya Karu?" assistant; not a feature of his own. */
export const SHERU: Guide = { id: 'sheru', name: 'Sheru', animal: 'Lion', emoji: '🦁' };

export const FEATURES = [
  {
    id: 'attendance',
    name: 'Attendance & classes',
    tagline: 'Bunk smart, never fall short. Know exactly when you can sleep in.',
    pitch: 'counts your bunks and plans the trip home',
    highlights: [
      'Exact % and safe bunks, with your own target overall or per subject',
      'Bunty’s plan: go or skip for today, this week and the whole semester',
      'Timetable from a photo, PDF or Excel: your subjects drop straight in',
      'Holidays & exams: breaks, home trips, days off and local holidays',
      'Plan the day: skip the first two, go for the last two, or log an extra class',
      'Real college life: seminar days, sir on leave, swaps',
      'Starting late? A comeback plan. Or just chill mode',
      'Leave analysis: every trip checked, a warning before a risky one',
      'Exam dates, rough or exact, and the day to book the train home',
      'Tap the mic: “aaj sir nahi aaye” and it’s marked, live',
      'You vs Bunty’s plan graphs, attendance sheet, locked semester reports',
      'Bunty on Telegram: your plan at the time you pick, mark in 3 taps',
      'Bunty in your browser: reminders even with the app closed',
    ],
    details: [
      [
        'Your exact % overall and for every subject, updated the moment you mark',
        'Safe bunks left: how many classes you can still skip and stay at your target',
        'Your own target: one for everything, or per subject (a lab that needs 80%)',
        'The college minimum and your target, shown side by side',
        'Starting mid-semester? Enter your portal numbers and carry on',
        'Below the line? Bunty says exactly how many classes in a row get you back',
      ],
      [
        'Every class gets a call: 🔴 must go · 🟠 go · 🟡 your call · 🟢 can skip',
        'Plans for this week, any month, and the whole semester, ready the moment setup is done',
        'Changes live: go to a class he said you could skip, and that bunk is saved for later',
        'Flag a test or viva ⭐ and that class becomes a must-go',
        'See when you followed Bunty and when you didn’t',
      ],
      [
        'Snap a photo, or upload a PDF, Excel, Word or CSV file',
        'Read free on your own device; you check every row before anything is saved',
        'Or build it yourself: add subjects, then just set the days and times',
        'Labs count as one class, or more if your college counts them so',
        'On Android, share a timetable photo straight from WhatsApp',
      ],
      [
        'The whole year as a calendar: every holiday at a glance',
        'National and festival holidays for every religion, built in',
        'Upload your college calendar, or add dates yourself',
        'Local holidays: Bunty asks again next year if it’s still a holiday',
        'Mid-sems, end-sems, lab exams and semester breaks, all in one list',
        'Home trips after any exam, and days off for weddings, fests and hikes',
        '👨‍🏫 Teacher on leave: just their classes drop out for those days',
        '🎓 Attendance given: a week of seminar, fest or sports counts as attended',
      ],
      [
        '“Skip the first two, go for the last two”: Bunty checks it’s safe',
        'Extra class, workshop or seminar on a weekend: add it in a tap',
        'A whole day: no class, holiday, or classes on a day that’s normally off',
        'Went to all, or bunked all: one tap',
        '🔁 Swapped class: say which subject was actually taught',
      ],
      [
        '🎓 Attendance given by the HOD: seminar, workshop, cultural program, sports, any reason, any number of days',
        '🏁 Classes over: when a subject’s syllabus ends early, its % becomes final',
        '👨‍🏫 Teacher on leave: their classes don’t count for those days; nothing else changes',
        '🔁 Classes swapped: the slot counts for the subject actually taught, both ways',
        '😎 Lenient prof: that subject goes on its own, with your own aim, never in your overall',
        'Just say it: “OS ka syllabus khatam”, “Sharma sir 2 hafte chhutti pe”, “DBMS ki jagah OS hua”',
        'Everything re-plans instantly: %, bunks, graphs, Telegram and the extension',
      ],
      [
        '🚀 “Aaj se start kar raha hoon”: Bunty counts what’s gone and what’s left till the last class',
        'How many classes in a row bring you back, and the exact date, for every subject',
        'Honest when it’s too late: “75% ab possible nahi, max 68%”, so you talk to your HOD in time',
        'Went to some of them? Set how many, and the plan updates',
        '😴 Chill mode: no numbers, no reminders. Bunty still tells you your routine when you ask',
      ],
      [
        'Every trip and day off checked against your target',
        'Which subjects fall short, and by how many classes',
        'A safer date suggested when yours is risky',
        'Tickets already booked? What to do so you stay safe',
        'Bunty warns you the moment you plan a risky trip',
      ],
      [
        'Exam dates rough (“2nd week of March”) or exact, paper by paper',
        'Bunty guesses the dates from seniors’ or past date sheets',
        'An exam timetable for mid-sems and end-sems',
        'The best day to travel home, and when to book (Tatkal too)',
      ],
      [
        'Talk or type in Hindi, English or Hinglish',
        'Dozens of everyday phrases: “aaj sir nahi aaye”, “pehli do nahi gaya”',
        '“25 ko local holiday hai”, “kitne bunk bache?”, “kal jaun?”',
        'New: “DBMS ki jagah OS hua”, “OS ka syllabus khatam”, “sir 2 hafte chhutti pe”',
        '“Aaj ka routine kya hai?”, “DBMS ki class kab hai?”, “7 din seminar hai, HOD attendance denge”',
        'You see it mark live, with Undo',
        'Anything unusual? Optional AI with your own free key',
      ],
      [
        'You vs Bunty’s plan, week by week or month by month',
        'Your pace: where you’ll end up if you keep going like this',
        'Attendance sheet: every class of every subject, like a register',
        'Save the sheet for a week, a month or the whole semester',
        'The semester locks itself as a report when it ends; browse every semester',
      ],
      [
        'Your day’s plan the night before, in the morning, or before your first class',
        'Mark in 3 taps: pick the class, say what happened, done',
        'A warning if you bunk a class Bunty said was a must-go',
        'Ticket reminders before your trips',
        'Type /mark, /time, /routine, or a line like “aaj DBMS ki jagah OS hua”',
      ],
      [
        'A small note in the corner of your screen, even with the tab closed',
        'Your plan at the time you pick, a mark reminder in the evening',
        'Trip and ticket reminders',
        'Uses almost no memory and reads nothing else in your browser',
      ],
    ],
    intro: [
      { id: 'home', kind: 'text', ask: 'Ghar kahan hai? Trip ki yaad main dilaunga.', askEn: "Where's home? I'll remind you about trips.", placeholder: 'Jaise: Patna', maxLength: 40 },
      { id: 'travel', kind: 'one', ask: 'Ghar kaise jaata hai?', askEn: 'How do you usually go home?', options: [{ value: 'train', label: 'Train', emoji: '🚆' }, { value: 'bus', label: 'Bus', emoji: '🚌' }] },
    ],
    introHello: 'Main tere bunks ginta hoon aur ghar ki trip plan karta hoon.',
    guide: { id: 'bunty', name: 'Bunty', animal: 'rooster', emoji: '🐓' },
    route: '/attendance',
    phase: 1,
    status: 'beta',
  },
  {
    id: 'money',
    name: 'Money',
    tagline: 'Know where every rupee went, and whether this month’s money will last.',
    pitch: 'makes your money last the month',
    highlights: ['Monthly budget built around your allowance', 'Split bills with roommates and friends', '“Will my money last?” forecast', 'Fee and scholarship deadline reminders'],
    intro: [
      { id: 'budget', kind: 'one', ask: 'Mahine ka kitna paisa milta hai?', askEn: 'How much money do you get a month?', options: [{ value: 'u3k', label: 'Under ₹3k' }, { value: '3-6k', label: '₹3–6k' }, { value: '6-10k', label: '₹6–10k' }, { value: '10k+', label: '₹10k+' }] },
      { id: 'spends', kind: 'many', ask: 'Paisa sabse zyada kahan jaata hai?', askEn: 'Where does most of your money go?', options: [{ value: 'food', label: 'Food & outings', emoji: '🍕' }, { value: 'travel', label: 'Travel', emoji: '🚆' }, { value: 'gym', label: 'Gym & protein', emoji: '💪' }, { value: 'gadgets', label: 'Gadgets', emoji: '🎧' }, { value: 'courses', label: 'Books & courses', emoji: '📚' }, { value: 'subs', label: 'Recharge & subscriptions', emoji: '📱' }] },
      { id: 'gym', kind: 'one', ask: 'Gym jaata hai?', askEn: 'Do you go to the gym?', options: [{ value: 'yes', label: 'Haan, regular', emoji: '🏋️' }, { value: 'sometimes', label: 'Kabhi kabhi', emoji: '🙂' }, { value: 'no', label: 'Nahi', emoji: '🛋️' }] },
      { id: 'protein', kind: 'many', ask: 'Protein ka kya scene hai?', askEn: "What's your protein plan?", showIf: { question: 'gym', value: 'yes' }, options: [{ value: 'powder', label: 'Protein powder', emoji: '🥤' }, { value: 'eggs', label: 'Eggs', emoji: '🥚' }, { value: 'chicken', label: 'Chicken', emoji: '🍗' }, { value: 'paneer', label: 'Paneer / soya', emoji: '🧀' }, { value: 'pb', label: 'Peanut butter', emoji: '🥜' }] },
    ],
    introHello: 'Main tera paisa mahine bhar chalaunga.',
    guide: { id: 'gilli', name: 'Gilli', animal: 'squirrel', emoji: '🐿️' },
    route: '/money',
    phase: 2,
    status: 'coming-soon',
  },
  {
    id: 'study',
    name: 'Help me study',
    tagline: 'Notes, PYQs, a study plan and a focus mode that keeps your phone out of the way.',
    pitch: 'plans your study hours and runs focus mode',
    highlights: [
      'Notes, PYQs and lectures matched to your syllabus',
      'Planned study hours that work back from your exam dates',
      'Focus mode: a timer, no distractions, streaks you can show off',
      'Assignment and lab deadline reminders',
    ],
    intro: [
      { id: 'prep', kind: 'many', ask: 'Kisi exam ki taiyari chal rahi hai?', askEn: 'Preparing for any exam?', options: [{ value: 'gate', label: 'GATE', emoji: '🎯' }, { value: 'cat', label: 'CAT', emoji: '📈' }, { value: 'upsc', label: 'UPSC / State PSC', emoji: '🏛️' }, { value: 'abroad', label: 'GRE / IELTS', emoji: '✈️' }, { value: 'govt', label: 'SSC / Bank', emoji: '🏦' }, { value: 'placements', label: 'Placements', emoji: '💼' }, { value: 'none', label: 'Abhi kuch nahi', emoji: '😌' }] },
      { id: 'hours', kind: 'one', ask: 'Roz kitne ghante padhna chahta hai?', askEn: 'How many hours a day do you want to study?', options: [{ value: '1', label: '1 hr' }, { value: '2', label: '2 hrs' }, { value: '3', label: '3 hrs' }, { value: '4+', label: '4+ hrs' }] },
      { id: 'when', kind: 'one', ask: 'Sabse achha kab padh paata hai?', askEn: 'When do you study best?', options: [{ value: 'morning', label: 'Subah', emoji: '🌅' }, { value: 'day', label: 'Din mein', emoji: '☀️' }, { value: 'night', label: 'Raat ko', emoji: '🦉' }] },
    ],
    introHello: 'Main tere padhai ke ghante plan karta hoon, focus mode bhi.',
    guide: { id: 'gajju', name: 'Gajju', animal: 'elephant', emoji: '🐘' },
    route: '/study',
    phase: 3,
    status: 'coming-soon',
  },
  {
    id: 'opportunities',
    name: 'Future & opportunities',
    tagline: 'Internships, jobs, hackathons, competitions and exams: your future, planned from today.',
    pitch: 'plans your future: internships, jobs, hackathons and exams',
    highlights: [
      'Internships and jobs that match your profile',
      'Hackathons, competitions and scholarships before the deadline',
      'Competitive exams: GATE, CAT, GRE, UPSC and more, with a prep plan',
      'Skills to learn next, with weekly goals',
      'Higher studies in India and abroad, step by step',
      'A resume that updates itself',
    ],
    intro: [
      { id: 'chase', kind: 'many', ask: 'Kya dhoondh raha hai?', askEn: 'What are you looking for?', options: [{ value: 'internships', label: 'Internships', emoji: '🧑‍💻' }, { value: 'jobs', label: 'Jobs & placements', emoji: '💼' }, { value: 'hackathons', label: 'Hackathons', emoji: '⚡' }, { value: 'competitions', label: 'Competitions', emoji: '🏆' }, { value: 'exams', label: 'Competitive exams', emoji: '📝' }, { value: 'opensource', label: 'Open source', emoji: '🌐' }, { value: 'research', label: 'Research', emoji: '🔬' }, { value: 'startup', label: 'Startup', emoji: '🚀' }] },
      { id: 'skills', kind: 'many', ask: 'Kaunsi skills banani hain?', askEn: 'Which skills do you want to build?', options: [{ value: 'dsa', label: 'DSA & coding', emoji: '🧩' }, { value: 'dev', label: 'Web / app dev', emoji: '📱' }, { value: 'ai', label: 'AI / ML', emoji: '🤖' }, { value: 'data', label: 'Data', emoji: '📊' }, { value: 'design', label: 'Design', emoji: '🎨' }, { value: 'core', label: 'Core branch', emoji: '⚙️' }, { value: 'talk', label: 'Communication', emoji: '🎤' }, { value: 'finance', label: 'Finance', emoji: '💹' }] },
      { id: 'dream', kind: 'text', ask: 'Sapno ki company ya role? (optional)', askEn: 'Dream company or role? (optional)', placeholder: 'Jaise: Google, ISRO, apna startup', maxLength: 60 },
    ],
    introHello: 'Main tera future dhoondhta hoon: internships, jobs, hackathons, exams.',
    guide: { id: 'cheeku', name: 'Cheeku', animal: 'kite', emoji: '🦅' },
    route: '/opportunities',
    phase: 3,
    status: 'coming-soon',
  },
  {
    id: 'food',
    name: 'Food',
    tagline: 'Mess, Maggi or a proper meal: eat well on a hostel budget.',
    pitch: 'sorts your food on a hostel budget',
    highlights: ['Make the mess meal balanced', 'Kettle and induction recipes', 'Good cheap food near campus', 'Water and sleep nudges'],
    intro: [
      { id: 'diet', kind: 'one', ask: 'Khaana kaisa khaata hai?', askEn: 'What do you eat?', options: [{ value: 'veg', label: 'Veg', emoji: '🥦' }, { value: 'egg', label: 'Eggetarian', emoji: '🥚' }, { value: 'nonveg', label: 'Non-veg', emoji: '🍗' }, { value: 'jain', label: 'Jain', emoji: '🌿' }, { value: 'vegan', label: 'Vegan', emoji: '🌱' }] },
      { id: 'where', kind: 'one', ask: 'Roz ka khaana kahan se?', askEn: 'Where does your daily food come from?', options: [{ value: 'mess', label: 'Mess', emoji: '🍛' }, { value: 'outside', label: 'Canteen / bahar', emoji: '🛵' }, { value: 'cook', label: 'Khud banata hoon', emoji: '🍳' }, { value: 'mix', label: 'Thoda sab', emoji: '🔀' }] },
      { id: 'avoid', kind: 'text', ask: 'Kuch nahi kha sakta? Allergy wagairah (optional)', askEn: 'Anything you can\'t eat? Allergies etc. (optional)', placeholder: 'Jaise: peanuts', maxLength: 60 },
    ],
    introHello: 'Main hostel ke budget mein tera khaana set karti hoon.',
    guide: { id: 'mausi', name: 'Mausi', animal: 'cat', emoji: '🐈' },
    route: '/food',
    phase: 4,
    status: 'coming-soon',
  },
  {
    id: 'wellbeing',
    name: 'Wellbeing',
    tagline: 'Slow down, check in, and reach real help when you need it.',
    pitch: 'checks on you when it gets heavy',
    highlights: ['Quick mood check-ins', 'Homesickness and stress, talked through', 'Real counsellors and helplines when it matters'],
    intro: [
      { id: 'checkin', kind: 'one', ask: 'Kabhi bhaari lage, toh main kaise check karun?', askEn: 'When things feel heavy, how should I check on you?', options: [{ value: 'weekly', label: 'Hafte mein ek hello', emoji: '👋' }, { value: 'ask', label: 'Jab main bolun tab', emoji: '🙋' }, { value: 'never', label: 'Rehne de', emoji: '🙅' }] },
      { id: 'sleep', kind: 'one', ask: 'Raat ko kab tak sota hai?', askEn: 'When do you usually sleep?', options: [{ value: 'early', label: '11 se pehle', emoji: '😴' }, { value: 'mid', label: '11 – 1', emoji: '🌙' }, { value: 'late', label: '1 ke baad', emoji: '🦉' }] },
    ],
    introHello: 'Jab sab bhaari lage, main haal-chaal poochta hoon.',
    guide: { id: 'kachhu', name: 'Kachhu', animal: 'turtle', emoji: '🐢' },
    route: '/wellbeing',
    phase: 4,
    status: 'coming-soon',
  },
] as const satisfies readonly Feature[];

export type FeatureId = (typeof FEATURES)[number]['id'];

/** Features a student can see in the app (everything except `off`), in registry order. */
export function visibleFeatures(features: readonly Feature[] = FEATURES): Feature[] {
  return features.filter((f) => f.status !== 'off');
}

/** Whether a feature can be opened, rather than shown as "coming soon". */
export function isOpenable(feature: Feature): boolean {
  return feature.status === 'live' || feature.status === 'beta';
}

export function getFeature(id: FeatureId): Feature {
  const feature = FEATURES.find((f) => f.id === id);
  if (!feature) throw new Error(`Unknown feature: ${id}`);
  return feature;
}

/** The whole squad: Sheru first, then each visible feature's guide. */
export function squad(features: readonly Feature[] = FEATURES): Guide[] {
  return [SHERU, ...visibleFeatures(features).map((f) => f.guide)];
}

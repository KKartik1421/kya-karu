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
      'Leave analysis: every trip checked, a warning before a risky one',
      'Exam dates, rough or exact, and the day to book the train home',
      'Tap the mic: “aaj sir nahi aaye” and it’s marked, live',
      'You vs Bunty’s plan graphs, attendance sheet, locked semester reports',
      'Bunty on Telegram: your plan at the time you pick, mark in 3 taps',
      'Bunty in your browser: reminders even with the app closed',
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

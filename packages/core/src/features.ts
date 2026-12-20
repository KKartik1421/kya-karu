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
      'Bunty in your browser: reminders even with the app closed',
    ],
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

/**
 * What each guide's page on the website says (ADR 0039): who they are, how they're built, what
 * they do for a normal student, and exactly what they can and can't see. Names, phases and the
 * feature list come from the registry (ADR 0011); this file only holds the words.
 *
 * Keep it true: "can see" / "can't see" must match the code and docs/agents/<guide>.md.
 * A guide that isn't live yet describes the plan, and says so.
 */
import { DOWNLOAD, TELEGRAM, forDownload } from './edition';

export interface GuideProfile {
  /** One line under the name, in their voice. */
  readonly hello: string;
  /** "What is <guide>?" in plain words. */
  readonly what: readonly string[];
  /** How they're built: three layers, top to bottom. */
  readonly built: readonly { readonly title: string; readonly text: string }[];
  /** A normal day (or month) with them. */
  readonly day: readonly { readonly when: string; readonly text: string }[];
  readonly canSee: readonly string[];
  readonly cantSee: readonly string[];
  /** Things to say to them (chat or voice). */
  readonly say?: readonly string[];
}

/** The same three layers for every guide: our code, phrases, a ready-made AI. */
const layers = (guide: string, live: boolean) => [
  {
    title: 'Our code does the maths',
    text: `Every number ${guide} tells you is worked out by tested code in KYA KARU, not guessed by an AI. Same answer every time, works offline.`,
  },
  {
    title: 'Phrases he understands',
    text: live
      ? `${guide} understands about 60 everyday phrases in English, Hindi and Hinglish, typed or spoken. Free, instant, no internet needed.`
      : `${guide} will understand the everyday phrases students actually say, in English, Hindi and Hinglish, typed or spoken.`,
  },
  {
    title: 'A ready-made AI for the rest',
    text: `For sentences the phrases miss, ${guide} asks a ready-made AI (like Google's Gemini) to work out what you meant. The AI never changes your data: it only picks which of ${guide}'s phrases you meant. We didn't train a brain from scratch; we gave a ready-made one ${guide}'s job, rules and personality.`,
  },
];

const PLANNED_PRIVACY = [
  'Your data stays on your phone, like Bunty',
  'Never your name or phone number sent to any AI',
  'Nothing shared with your college, friends or anyone else',
];

const PROFILES: Readonly<Record<string, GuideProfile>> = {
  bunty: {
    hello: '“Uth ja yaar, OS 74% pe hai. Aaj toh jaana padega.” ⏰',
    what: [
      'Bunty is an AI agent: a helper that reads your real attendance and acts for you, not a chatbot that just talks.',
      'He knows your timetable, your marks and your college’s rules, so every answer is about you: “skip DBMS today, 6 bunks left”, not “attendance is important”.',
      'He talks like a chill senior: honest with numbers, Hinglish by default, English if you prefer.',
    ],
    built: layers('Bunty', true),
    day: [
      { when: 'Night before or morning', text: 'Your day’s plan arrives when you chose: the night before, a morning time, or an hour before your first class. On Telegram he texts it (🔴 must go · 🟡 your call · 🟢 can skip); the browser extension pops it up. In the app, Bunty’s workspace has the same plan for the day, the week and the semester.' },
      { when: 'Before class', text: 'Thinking of skipping? Mark it, and Bunty pops up if it drops a subject below 75%: “Mujhe lagta hai तुझे जाना चाहिए 🙏”, with Undo.' },
      { when: 'Sir didn’t come', text: 'Tap the 🎤 and say “aaj sir nahi aaye”. Bunty marks it as No class right there and shows exactly what he changed. Then he asks if sir is away for longer: “Sharma sir 2 hafte chhutti pe hain” and only that teacher’s classes drop out for those days.' },
      { when: 'Class swapped', text: 'Teachers swapped slots? Tap 🔁 on the class, or say “aaj DBMS ki jagah OS hua”. That slot counts for OS, and Bunty offers to swap the other one back too.' },
      { when: 'Seminar, fest or sports', text: 'HOD giving attendance for 7 days? Add it in Holidays & exams, or say “7 din seminar hai, HOD attendance denge”. Any reason works. Those classes count as attended, each on its own day.' },
      { when: 'Not in the mood', text: 'Say “chill mode on”. No numbers, no reminders; he still tells you your routine when you ask. A month later say “aaj se class start kar raha hoon” and he works out what’s gone, what’s left and the date you’re back at your target.' },
      { when: 'Evening', text: 'At 8 PM (your pick) he reminds you to mark today, if you haven’t. On Telegram it’s three taps: which class → what happened → “Analysis update ho gaya”. Bunk a must-go class and a moment later he warns you that your plan has a problem.' },
      { when: 'Planning a trip', text: 'Add it in Holidays & exams: after mid-sem, after end-sems or any dates. Bunty says till when it’s fine, warns you before a risky one, and Leave analysis shows every subject before and after.' },
      { when: 'Before exams', text: 'Set your exam dates in Dates & target: a rough guess is fine. From seniors’ date sheets he predicts when exams end and the day train booking opens. Two days before the trip: “ticket abhi book kar”.' },
      { when: 'Syllabus over early', text: 'A subject finished a month early? Mark “Classes over” (or say “OS ka syllabus khatam”). Its % becomes final and locked, Bunty stops planning it, and warns you once if it ended below your target.' },
      { when: 'Semester over', text: 'Confirm the final date and the whole semester moves to My semesters by itself: report, graphs and attendance sheet, locked.' },
    ],
    canSee: [
      'Your timetable, subjects and class timings',
      'Your attendance marks (went, bunked, no class, leave)',
      'Your semester dates, college minimum and your own target %',
      'A lenient prof’s subject on its own, with your own aim for it, never mixed into your overall %',
      'Days your college gives attendance for, teacher leaves, swapped classes and subjects whose classes are over, as you tell him',
      'Holidays: India’s calendar plus the college and local holidays you add',
      'Exam dates you set (mid-sem, end-sem, labs), seniors’ date sheets you add, and trips you plan',
      'The Bunty browser extension, if you install it: only the next 7 days’ reminders, handed over by KYA KARU on your device',
      'Bunty on Telegram, if you connect it: the next 7 days’ class names, times and his call on each, your overall %, your trips, and the taps and lines you send him there',
      'Your email and password, only to sign you in: a 6-digit code is emailed to you, and your password is stored only in locked (hashed) form on your device',
      'Your microphone, only while you tap the 🎤 (your browser turns speech into text; in Chrome that’s Google’s speech service)',
      'A timetable photo or file you pick, read right on your phone',
      'When his phrases don’t understand you: your message, subject names and attendance numbers go to the AI so it can work it out (20 a day, never your name)',
    ],
    cantSee: [
      'Your name, phone number or email: none of it is ever sent to an AI, and never to Telegram',
      'Your college portal or ERP: he never logs in anywhere',
      'Your WhatsApp, SMS, contacts, gallery or location',
      'Your bank, UPI or money',
      'Other students’ data, or anyone else seeing yours',
      'Other websites you visit: the extension runs only on KYA KARU and never reads other tabs',
      'Anything in the background: with the app closed, only the reminders you set (extension or Telegram) go out, nothing is tracked',
      'Other Telegram chats: the bot sees only what you send to Bunty',
    ],
    say: ['/mark (on Telegram)', 'aaj sir nahi aaye', 'aaj DBMS ki jagah OS hua', 'OS ka syllabus khatam', 'Sharma sir 2 hafte chhutti pe hain', 'pehli do nahi gaya, baaki gaya', 'kitne bunk bache?', 'kal jaun?', '25 ko local holiday hai', '20 se 24 ghar ja sakta hoon?', 'sirf third class jaunga', 'aaj sab classes gaya'],
  },
  sheru: {
    hello: '“Kya karu? Bata, kis cheez mein help chahiye.” 🦁',
    what: [
      'Sheru leads the squad. Ask him anything about hostel life and he sends you to the right guide: bunks to Bunty, money to Gilli, exams prep to Gajju.',
      'He’ll also give you a morning brief: today’s classes, safe bunks, deadlines and money left, in one screen.',
      'Coming as the squad grows. Bunty is live today.',
    ],
    built: layers('Sheru', false),
    day: [
      { when: 'Morning', text: 'One brief: classes, bunks, deadlines and money left.' },
      { when: 'Any time', text: '“Kya karu?” and Sheru hands you to the guide who knows.' },
    ],
    canSee: ['Only what each guide already has, to point you the right way', ...PLANNED_PRIVACY],
    cantSee: ['Anything outside the app', 'Your college portal, WhatsApp, contacts or location'],
  },
  gilli: {
    hello: '“Mahine ke end tak paisa chalega? Chal dekhte hain.” 🐿️',
    what: ['Gilli will look after your money: a monthly budget built around your allowance, splitting bills with roommates, and a “will my money last?” forecast.'],
    built: layers('Gilli', false),
    day: [
      { when: 'Start of month', text: 'Set your allowance; Gilli splits it into a daily limit.' },
      { when: 'Month end', text: '“Will my money last?” answered with your real spending.' },
    ],
    canSee: ['Only the spends you add yourself', ...PLANNED_PRIVACY],
    cantSee: ['Your bank, UPI or SMS', 'Anything you don’t type in'],
  },
  gajju: {
    hello: '“Exam 19 ko hai. Aaj 2 ghante DBMS, phone side mein.” 🐘',
    what: ['Gajju will help you study: notes, PYQs and lectures matched to your syllabus, study hours planned back from your exam dates, and a focus mode that keeps your phone out of the way.'],
    built: layers('Gajju', false),
    day: [
      { when: 'Exam month', text: 'A study plan that works back from your exam dates (from Bunty’s predictor).' },
      { when: 'Study time', text: 'Focus mode: a timer, no distractions, streaks you can show off.' },
    ],
    canSee: ['Your subjects and exam dates (from Bunty)', ...PLANNED_PRIVACY],
    cantSee: ['Your other apps', 'Anything you don’t add'],
  },
  cheeku: {
    hello: '“Hackathon ki deadline Friday hai. Team bana le?” 🦅',
    what: ['Cheeku will plan your future: internships and jobs, hackathons, competitions and scholarships before the deadline, competitive exams (GATE, CAT, GRE, UPSC and more), the skills to learn next and higher studies.'],
    built: layers('Cheeku', false),
    day: [
      { when: 'Every week', text: 'New internships, hackathons and scholarships that fit your profile.' },
      { when: 'Long term', text: 'An exam prep plan and a skills roadmap with weekly goals.' },
    ],
    canSee: ['Your branch, year and the interests you choose', ...PLANNED_PRIVACY],
    cantSee: ['Your LinkedIn or email unless you connect them', 'Anything you don’t share'],
  },
  mausi: {
    hello: '“Maggi teesri baar? Chal, aaj dal-chawal.” 🐈',
    what: ['Mausi will sort your food on a hostel budget: a balanced mess meal, kettle and induction recipes, good cheap food near campus, and water and sleep nudges.'],
    built: layers('Mausi', false),
    day: [{ when: 'Meal time', text: 'What to eat from today’s mess menu, or a quick kettle recipe.' }],
    canSee: ['The mess menu and food choices you add', ...PLANNED_PRIVACY],
    cantSee: ['Your location, unless you ask for food nearby', 'Your health records'],
  },
  kachhu: {
    hello: '“Ghar ki yaad aa rahi hai? Thoda baat karte hain.” 🐢',
    what: ['Kachhu will check on you: quick mood check-ins, homesickness and stress talked through, and a straight path to real counsellors and helplines when it matters (Tele-MANAS 14416, free, 24×7).'],
    built: layers('Kachhu', false),
    day: [{ when: 'Heavy day', text: 'A short check-in, and a real person to call if you need one.' }],
    canSee: ['Only the check-ins you choose to write', ...PLANNED_PRIVACY],
    cantSee: ['Your messages, contacts or other apps', 'Anything shared with your college or family'],
  },
};

/** Bunty without the extension or an email account: the download version (ADR 0064). */
function downloaded(p: GuideProfile): GuideProfile {
  const day: Record<string, string> = {
    'Night before or morning': 'Open KYA KARU and Bunty pops up with today’s must-go classes. His workspace has the plan for the day, the week and the semester.' + (TELEGRAM ? ' Connect Telegram and the plan comes there too, with the app closed.' : ''),
    Evening: 'If today isn’t marked by 8 PM (your pick), Bunty reminds you while KYA KARU is open. Bunk a must-go class and he warns you that your plan has a problem.' + (TELEGRAM ? ' On Telegram, marking is three taps.' : ''),
  };
  const lines = (xs: readonly string[]) => forDownload(xs.filter((x) => !x.startsWith('Your email and password') && !x.startsWith('Anything in the background')).map((x) => (TELEGRAM ? x : x.replace(', and never to Telegram', ''))));
  return {
    ...p,
    day: p.day.map((d) => (day[d.when] ? { ...d, text: day[d.when]! } : d)),
    canSee: [...lines(p.canSee), 'Your app lock, only as a locked (hashed) copy on this laptop'],
    cantSee: [...lines(p.cantSee), TELEGRAM ? 'Anything while KYA KARU is closed: only the Telegram reminders you set go out, nothing is tracked' : 'Anything while KYA KARU is closed: nothing runs, nothing is tracked'],
    say: p.say ? forDownload(p.say) : p.say,
  };
}

export const GUIDE_PROFILES: Readonly<Record<string, GuideProfile>> = DOWNLOAD ? { ...PROFILES, bunty: downloaded(PROFILES.bunty!) } : PROFILES;

'use client';

/**
 * Talk to Bunty (ADR 0027, spec §4.8): type or speak in English, Hindi or
 * Hinglish. Bunty's own phrase rules (core `understand`) work out what you
 * meant, with no AI and no network; marking happens at once with Undo.
 */
import Link from 'next/link';
import { scopedKey } from '@/lib/account';
import { useEffect, useRef, useState } from 'react';
import { brief } from '@/components/bunty-host';
import { PageHeader } from '@/components/ui';
import { buntyPrefs, type Tone } from '@/lib/bunty';
import { AiKeySheet } from '@/components/ai-key-sheet';
import { chatAiUsedToday, countChatAi, ownKeyForRequest, useSavedKey } from '@/lib/ai-key';
import { DOWNLOAD } from '@/lib/edition';
import { EXAMPLES, buntyReply, chatFacts, replyLanguage, runAiReply, type ChatReply } from '@/lib/bunty-chat';
import type { AiReply, ChatError, ChatReader } from '@/lib/chat-ai/schema';
import { announceMarks, changedMarks, micProblem, recognizer, speechLang, type Recognizer } from '@/lib/bunty-voice';
import { localToday, useModel } from '@/lib/model';
import { readData, updateData, useAppData, useHydrated, type AppData, type BuntyLang } from '@/lib/store';
import { undoChange } from '@/lib/undo';

interface ChatMessage {
  readonly id: string;
  readonly from: 'me' | 'bunty';
  readonly text: string;
  readonly tone?: Tone;
  readonly chips?: readonly string[];
  /** Chips are example phrases to tap, not information. */
  readonly tapChips?: boolean;
  readonly link?: { readonly href: string; readonly label: string };
  readonly suggestions?: readonly string[];
  /** Bunty changed something; Undo puts it back. */
  readonly undoable?: boolean;
  readonly undone?: boolean;
  /** Understood with the AI helper, not Bunty's own phrases. */
  readonly ai?: boolean;
  /** Offer the "add your own AI key" button. */
  readonly keyButton?: boolean;
  /** A small grey line under the message. */
  readonly note?: string;
  readonly day: string;
}

const AI_NOTE_KEY = 'kyakaru:bunty-ai-note';
const DAILY = 20;

const HISTORY_KEY = 'kyakaru:bunty-chat';
const GUIDE_KEY = 'kyakaru:bunty-chat-guide';
const MIC_NOTE_KEY = 'kyakaru:bunty-mic-note';
const KEEP = 80;

function loadHistory(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(scopedKey(HISTORY_KEY));
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}
const saveHistory = (m: readonly ChatMessage[]) => {
  try {
    // Undo only works in this visit, so stored messages lose their Undo button.
    localStorage.setItem(scopedKey(HISTORY_KEY), JSON.stringify(m.slice(-KEEP).map((x) => (x.undoable ? { ...x, undoable: false } : x))));
  } catch {
    /* full storage: history is a nice-to-have */
  }
};
let seq = 0;
const id = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** The phrase guide, by what it does. Every line here is covered by core's phrase tests. */
export const GUIDE: readonly { title: string; emoji: string; hinglish: readonly string[]; english: readonly string[] }[] = [
  {
    title: 'Mark today',
    emoji: '✅',
    hinglish: ['aaj sir nahi aaye', 'आज क्लास नहीं हुई', 'aaj sab classes gaya', 'aaj bunk mara', 'pehli do nahi gaya, baaki gaya', 'DBMS gaya, OS nahi', 'lunch ke baad bunk mara', 'aaj bimaar tha'],
    english: ['no class today', 'teacher didn’t come today', 'went to all classes today', 'skipped today', 'missed the first two, attended the rest', 'went to OS and CN', 'skipped the lab', 'was sick today, medical leave'],
  },
  {
    title: 'Mark another day',
    emoji: '📆',
    hinglish: ['kal class nahi hui', 'कल सब क्लास गया', 'monday ko sab gaya'],
    english: ['yesterday I bunked', 'no class yesterday', 'went to everything on monday'],
  },
  {
    title: 'Plan a day',
    emoji: '🗓️',
    hinglish: ['aaj second class jaunga', 'sirf third class jaunga', 'आज सिर्फ तीसरी क्लास जाऊँगा', 'pehli do nahi jaunga', 'kal sirf lab jaunga'],
    english: ["I'll only go to the third class", "I'll only go to DBMS and CN", 'not going after lunch'],
  },
  {
    title: 'Holidays, vacations & exams',
    emoji: '📅',
    hinglish: ['25 ko local holiday hai', '25 को छुट्टी है', 'kal chutti hai', '5 se 10 tak chhuttiyan hain', 'mid sem exams 15 se 22 feb tak'],
    english: ['25th is a local holiday', 'the 9th was a holiday', 'winter vacation 20 dec to 2 jan', 'end sem exams from 10 may to 25 may'],
  },
  {
    title: 'Ask me',
    emoji: '💬',
    hinglish: ['kitne bunk bache?', 'meri attendance kitni hai', 'kal jaun?', 'kaunsa subject danger mein hai', '25 se 28 ghar ja sakta hoon?', 'kitne din chutti le sakta hoon?'],
    english: ['how many bunks left?', "what's my attendance?", 'should I go tomorrow?', 'can I skip DBMS today?', 'which subject is low?', 'can I go home from 25th to 28th?'],
  },
  {
    title: 'Exams & going home',
    emoji: '🚆',
    hinglish: ['exams kab khatam honge?', 'mid sem kab se hai?', 'ghar kab ja sakta hoon?', 'ticket kab book karu?'],
    english: ['when do end sem exams start?', 'when are mid sems?', 'when can I go home?', 'when should I book my ticket?'],
  },
];

// The browser's own speech-to-text (Chrome, Edge, Safari). Not in TypeScript's DOM types yet.
const TONE_FACE: Record<Tone, string> = {
  danger: 'bg-must text-white',
  warn: 'bg-call text-ink',
  ok: 'bg-indigo text-white',
  cheer: 'bg-skip text-white',
};

export default function BuntyChatPage() {
  const hydrated = useHydrated();
  const data = useAppData();
  if (!hydrated) return null;
  return <Chat data={data} />;
}

function Chat({ data }: { data: AppData }) {
  const today = localToday();
  const model = useModel(data, today);
  const prefs = buntyPrefs(data);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadHistory());
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [showGuide, setShowGuide] = useState(() => {
    try {
      return localStorage.getItem(GUIDE_KEY) !== 'seen';
    } catch {
      return true;
    }
  });
  const [voiceLang, setVoiceLang] = useState<BuntyLang>(prefs.lang);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [keySheet, setKeySheet] = useState(false);
  const savedKey = useSavedKey();
  const [aiUsed, setAiUsed] = useState(() => chatAiUsedToday(today));
  const snapshots = useRef(new Map<string, { before: AppData; after: AppData }>());
  const rec = useRef<Recognizer | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const opened = useRef(false);

  const push = (m: Omit<ChatMessage, 'id' | 'day'>) =>
    setMessages((x) => {
      const next = [...x, { ...m, id: id(), day: today }];
      saveHistory(next);
      return next;
    });

  // Bunty opens with his take on today, once a day.
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const last = [...messages].reverse().find((m) => m.from === 'bunty');
    if (last?.day === today) return;
    const line = brief(data, model, today);
    push({ from: 'bunty', text: `${line.title}. ${line.text}`, tone: line.tone });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, typing]);

  const doneGuide = () => {
    setShowGuide(false);
    try {
      localStorage.setItem(GUIDE_KEY, 'seen');
    } catch {
      /* ignore */
    }
  };

  const undoLast = (targetId?: string): boolean => {
    const target = targetId ?? [...messages].reverse().find((m) => m.undoable && !m.undone && snapshots.current.has(m.id))?.id;
    const snap = target ? snapshots.current.get(target) : undefined;
    if (!target || !snap) return false;
    updateData((d) => undoChange(snap.before, snap.after, d));
    snapshots.current.delete(target);
    setMessages((x) => {
      const next = x.map((m) => (m.id === target ? { ...m, undone: true, undoable: false } : m));
      saveHistory(next);
      return next;
    });
    return true;
  };

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    setInput('');
    if (showGuide) doneGuide();
    push({ from: 'me', text });
    setTyping(true);
    // A short pause so Bunty feels like he's thinking, not a vending machine.
    setTimeout(() => {
      setTyping(false);
      const current = readData();
      const reply = buntyReply(text, current, today);
      const en = replyLanguage(text, prefs.lang) === 'english';
      if (reply.intent === 'undo') {
        const ok = undoLast();
        push({
          from: 'bunty',
          tone: ok ? 'ok' : 'warn',
          text: ok ? (en ? '↩️ Done, put it back the way it was.' : '↩️ Ho gaya, wapas pehle jaisa kar diya.') : en ? 'Nothing to undo right now.' : 'Abhi undo karne ko kuch nahi hai.',
        });
        return;
      }
      if (reply.intent === 'unknown') {
        void askAi(text, reply);
        return;
      }
      show(reply, current);
    }, 380 + Math.random() * 320);
  };

  /** Shows Bunty's reply and applies its change, keeping a snapshot for Undo. */
  const show = (reply: ChatReply, before: AppData, extra: Partial<ChatMessage> = {}) => {
    const msgId = id();
    if (reply.change) {
      updateData(reply.change);
      snapshots.current.set(msgId, { before, after: readData() });
      announceMarks(changedMarks(before, readData()));
    }
    setMessages((x) => {
      const next = [
        ...x,
        {
          id: msgId,
          day: today,
          from: 'bunty' as const,
          text: reply.text,
          tone: reply.tone,
          ...(reply.chips ? { chips: reply.chips } : {}),
          ...(reply.tapChips ? { tapChips: true } : {}),
          ...(reply.link ? { link: reply.link } : {}),
          ...(reply.suggestions ? { suggestions: reply.suggestions } : {}),
          ...(reply.change ? { undoable: true } : {}),
          ...extra,
        },
      ];
      saveHistory(next);
      return next;
    });
  };

  /** Bunty's phrases didn't get it: ask the AI helper (ADR 0028). */
  const askAi = async (text: string, fallback: ChatReply) => {
    const lang = replyLanguage(text, prefs.lang);
    const en = lang === 'english';
    const own = ownKeyForRequest();
    setTyping(true);
    let res: Response | null = null;
    try {
      res = await fetch('/api/bunty', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message: text,
          lang,
          facts: chatFacts(readData(), today),
          history: messages.slice(-6).map((m) => ({ from: m.from, text: m.text })),
          ...(own ? { own } : {}),
          used: chatAiUsedToday(today),
        }),
      });
    } catch {
      res = null;
    }
    setTyping(false);
    const body = res ? ((await res.json().catch(() => null)) as (AiReply & { reader?: ChatReader; error?: ChatError }) | null) : null;
    if (res?.ok && body && !body.error) {
      if (body.reader === 'kyakaru') {
        countChatAi(today);
        setAiUsed(chatAiUsedToday(today));
      }
      let note: string | undefined;
      try {
        if (localStorage.getItem(AI_NOTE_KEY) !== 'seen') {
          localStorage.setItem(AI_NOTE_KEY, 'seen');
          note = en
            ? '✨ My phrases didn’t cover this, so an AI helped me understand it. Only your message and your attendance numbers went to it, never your name. Don’t type anything private.'
            : '✨ Ye mere phrases mein nahi tha, toh AI se samjha. Sirf tera message aur attendance ke numbers gaye, naam nahi. Kuch private mat likhna.';
        }
      } catch {
        /* ignore */
      }
      const current = readData();
      const reply = runAiReply(body, current, today, lang, body.reader === 'own', Math.random, text);
      show(reply, current, { ai: true, ...(note ? { note } : {}), ...(reply.intent === 'off-topic' && body.reader !== 'own' ? { keyButton: true } : {}) });
      return;
    }
    const error: ChatError = body?.error ?? 'failed';
    const why: Record<ChatError, string> = en
      ? {
          'daily-limit': `That was today’s ${DAILY} AI chats on KYA KARU. My phrases still work, and with your own AI key you can chat as much as you like.`,
          'not-configured': 'For anything beyond my phrases, add your own AI key. Then you can chat with me about anything.',
          'own-key-bad': 'Your AI key didn’t work. Check it in the key settings.',
          'own-key-credit': 'Your AI key is out of credit or free quota for now.',
          busy: 'The AI is busy right now. Try again in a minute, or use one of these:',
          failed: 'I couldn’t reach the AI right now (no internet?). My phrases still work offline:',
          'bad-request': 'That message was too long for me. Try a shorter one.',
        }
      : {
          'daily-limit': `Aaj ke ${DAILY} AI sawaal ho gaye. Mere phrases chalte rahenge, aur apni AI key daal ke jitna chahe baat kar.`,
          'not-configured': 'Phrases se aage ki baat ke liye apni AI key daal de. Phir kuch bhi pooch.',
          'own-key-bad': 'Teri AI key nahi chali. Key settings mein check kar.',
          'own-key-credit': 'Teri AI key ka credit ya free quota abhi khatam hai.',
          busy: 'AI abhi busy hai. Thodi der mein try kar, ya ye bol:',
          failed: 'AI tak nahi pahunch paya (internet?). Mere phrases offline bhi chalte hain:',
          'bad-request': 'Message bahut lamba hai. Chhota karke bol.',
        };
    const keyHelps = error === 'daily-limit' || error === 'not-configured' || error === 'own-key-bad' || error === 'own-key-credit';
    show({ ...fallback, text: `${fallback.text.split(':')[0]}. ${why[error]}`, tone: 'warn' }, readData(), keyHelps ? { keyButton: true } : {});
  };

  const toggleMic = () => {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const r = recognizer();
    if (!r) {
      setMicNote(
        voiceLang === 'english'
          ? 'This browser can’t listen. Use the 🎤 on your phone’s keyboard instead, or open KYA KARU in Chrome.'
          : 'Ye browser sun nahi sakta. Keyboard ka 🎤 use kar, ya KYA KARU Chrome mein khol.',
      );
      return;
    }
    try {
      if (localStorage.getItem(MIC_NOTE_KEY) !== 'seen') {
        setMicNote('🎤 Your browser turns your voice into text using its own speech service (in Chrome, that’s Google). Bunty only gets the text.');
        localStorage.setItem(MIC_NOTE_KEY, 'seen');
      }
    } catch {
      /* ignore */
    }
    // Hindi recognition also catches English words, so it suits Hinglish best.
    r.lang = speechLang(voiceLang);
    r.interimResults = true;
    r.continuous = false;
    let finalText = '';
    r.onresult = (e) => {
      let heard = '';
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i]!;
        heard += res[0].transcript;
        if (res.isFinal) finalText = heard;
      }
      setInput(heard);
    };
    r.onerror = (e) => {
      const why = micProblem(e.error, voiceLang);
      if (why) setMicNote(why);
    };
    r.onend = () => {
      setListening(false);
      rec.current = null;
      if (finalText.trim()) send(finalText);
    };
    rec.current = r;
    setListening(true);
    r.start();
  };

  useEffect(() => () => rec.current?.stop(), []);

  const lastSuggestions = [...messages].reverse().find((m) => m.from === 'bunty')?.suggestions;
  const quick = lastSuggestions ?? EXAMPLES[prefs.lang].slice(0, 4);
  const face = [...messages].reverse().find((m) => m.from === 'bunty')?.tone ?? 'ok';

  return (
    <main className="mx-auto max-w-2xl">
      <PageHeader
        back="/attendance"
        eyebrow="Bunty · attendance guide"
        title={
          <span className="flex items-center gap-3">
            <span key={face} className={`grid size-12 place-items-center rounded-full text-3xl animate-pop ${TONE_FACE[face]}`}>
              🐓
            </span>
            Ask Bunty
          </span>
        }
        action={
          <button
            onClick={() => setGuideOpen(true)}
            className="rounded-full bg-white/70 px-3.5 py-2 text-xs font-black tracking-wider uppercase shadow-sm transition-transform hover:scale-105"
          >
            💡 What can I say?
          </button>
        }
      />

      <p className="mt-3 text-sm text-mute">
        Talk like you talk to a friend, in English, Hindi or Hinglish. Bunty marks things right away, and every change has an <b>Undo</b>.
      </p>

      {showGuide && (
        <section className="mt-5 rounded-[28px] bg-indigo p-5 text-white shadow-[0_20px_50px_rgb(91_61_245/0.3)] animate-rise">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold tracking-[.3em] text-white/60 uppercase">First time?</p>
              <h2 className="mt-1 text-xl leading-tight font-black uppercase [font-stretch:115%]">Things you can say to Bunty</h2>
            </div>
            <button onClick={doneGuide} aria-label="Hide" className="grid size-8 place-items-center rounded-full bg-white/15 transition-transform hover:rotate-90">
              ×
            </button>
          </div>
          <p className="mt-2 text-sm text-white/75">Tap one to try it. Type it, or press 🎤 and say it out loud.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {[...GUIDE[0]!.hinglish.slice(0, 3), GUIDE[2]!.hinglish[1]!, GUIDE[3]!.hinglish[0]!, GUIDE[4]!.hinglish[0]!, GUIDE[0]!.english[0]!, GUIDE[4]!.english[2]!].map((p, i) => (
              <button
                key={p}
                onClick={() => send(p)}
                style={{ animationDelay: `${i * 50}ms` }}
                className="rounded-full bg-white/15 px-3.5 py-2 text-sm font-semibold transition-all animate-rise hover:-translate-y-0.5 hover:bg-white hover:text-ink"
              >
                “{p}”
              </button>
            ))}
          </div>
        </section>
      )}

      <ol className="mt-6 space-y-3" aria-live="polite">
        {messages.map((m) => (
          <Bubble key={m.id} m={m} onUndo={() => undoLast(m.id)} onSend={send} onKey={() => setKeySheet(true)} />
        ))}
        {typing && (
          <li className="flex items-end gap-2">
            <span className="grid size-8 place-items-center rounded-full bg-ink text-lg">🐓</span>
            <span className="flex gap-1 rounded-[20px] rounded-bl-md bg-white px-4 py-3 shadow-sm" aria-label="Bunty is typing">
              {[0, 150, 300].map((d) => (
                <span key={d} style={{ animationDelay: `${d}ms` }} className="size-2 animate-bounce rounded-full bg-mute" />
              ))}
            </span>
          </li>
        )}
      </ol>
      <div ref={bottom} className="h-4 scroll-mb-64 lg:scroll-mb-40" />

      {/* Composer: sits above the bottom menu on phones. */}
      <div className="sticky bottom-[92px] z-40 mt-4 lg:bottom-6">
        {micNote && (
          <div className="mb-2 flex items-start gap-2 rounded-2xl bg-ink px-4 py-3 text-xs leading-snug text-white/80 shadow-lg animate-rise">
            <p className="flex-1">{micNote}</p>
            <button onClick={() => setMicNote(null)} aria-label="Close" className="text-white/50 hover:text-white">
              ×
            </button>
          </div>
        )}
        <p className="mb-1.5 px-1 text-[10px] font-bold tracking-[.2em] text-mute uppercase">
          {savedKey ? '🔑 Your own AI key · no daily limit' : DOWNLOAD ? '✨ Phrases are free and unlimited · AI needs your own key' : `✨ ${Math.max(0, DAILY - aiUsed)} of ${DAILY} AI chats left today · phrases unlimited`}
        </p>
        <div className="-mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          {quick.map((q) => (
            <button
              key={q}
              onClick={() => send(q)}
              className="shrink-0 rounded-full bg-white/80 px-3 py-1.5 text-xs font-semibold shadow-sm ring-1 ring-line backdrop-blur transition-all hover:-translate-y-0.5 hover:bg-white"
            >
              {q}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className={`flex items-center gap-2 rounded-full bg-white p-1.5 shadow-[0_14px_40px_rgb(11_11_11/0.16)] transition-shadow ${listening ? 'ring-2 ring-indigo' : 'ring-1 ring-line'}`}
        >
          <button
            type="button"
            onClick={() => setVoiceLang((l) => (l === 'english' ? 'hinglish' : 'english'))}
            title="Which language the mic listens for"
            className="shrink-0 rounded-full bg-bone-2 px-2.5 py-2 text-[11px] font-black tracking-wider uppercase transition-colors hover:bg-line"
          >
            {voiceLang === 'english' ? 'EN' : 'हिं'}
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? (voiceLang === 'english' ? 'Listening…' : 'Bol, sun raha hoon…') : voiceLang === 'english' ? 'Tell Bunty…' : 'Bunty ko bol…'}
            aria-label="Message to Bunty"
            className="min-w-0 flex-1 bg-transparent px-2 py-2 text-[15px] outline-none placeholder:text-mute"
          />
          <button
            type="button"
            onClick={toggleMic}
            aria-label={listening ? 'Stop listening' : 'Speak to Bunty'}
            aria-pressed={listening}
            className={`relative grid size-11 shrink-0 place-items-center rounded-full text-lg transition-all ${listening ? 'bg-must text-white' : 'bg-bone-2 hover:scale-105 hover:bg-line'}`}
          >
            {listening && <span className="absolute inset-0 animate-ping rounded-full bg-must/40" aria-hidden />}
            <span className="relative">{listening ? '■' : '🎤'}</span>
          </button>
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Send"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo text-lg text-white transition-all enabled:hover:scale-105 disabled:opacity-30"
          >
            ↑
          </button>
        </form>
      </div>

      {keySheet && <AiKeySheet onClose={() => setKeySheet(false)} />}
      {guideOpen && <GuideSheet lang={prefs.lang} onPick={(p) => { setGuideOpen(false); send(p); }} onClose={() => setGuideOpen(false)} />}
    </main>
  );
}

function Bubble({ m, onUndo, onSend, onKey }: { m: ChatMessage; onUndo: () => void; onSend: (t: string) => void; onKey: () => void }) {
  if (m.from === 'me') {
    return (
      <li className="flex justify-end animate-rise">
        <p className="max-w-[80%] rounded-[20px] rounded-br-md bg-ink px-4 py-2.5 text-[15px] text-white">{m.text}</p>
      </li>
    );
  }
  return (
    <li className="flex items-end gap-2 animate-rise">
      <span className={`grid size-8 shrink-0 place-items-center rounded-full text-lg ${TONE_FACE[m.tone ?? 'ok']}`}>🐓</span>
      <div className={`max-w-[85%] rounded-[20px] rounded-bl-md bg-white px-4 py-3 shadow-sm ${m.undone ? 'opacity-50' : ''}`}>
        <p className={`text-[15px] leading-snug ${m.undone ? 'line-through' : ''}`}>{m.text}</p>
        {m.chips && m.chips.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {m.chips.map((c, i) => (
              <li key={`${i}-${c}`}>
                {m.tapChips ? (
                  <button onClick={() => onSend(c)} className="rounded-full bg-bone-2 px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-indigo hover:text-white">
                    “{c}”
                  </button>
                ) : (
                  <span className="inline-block rounded-full bg-bone-2 px-2.5 py-1 text-xs font-semibold">{c}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {m.note && <p className="mt-2 rounded-xl bg-bone-2 px-3 py-2 text-xs leading-snug text-mute">{m.note}</p>}
        {m.ai && <p className="mt-1.5 text-[10px] font-bold tracking-[.2em] text-indigo uppercase">✨ Understood with AI</p>}
        {(m.undoable || m.undone || m.link || m.keyButton) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {m.undoable && (
              <button onClick={onUndo} className="rounded-full bg-ink px-3 py-1.5 text-[11px] font-black tracking-wider text-white uppercase transition-transform hover:scale-105">
                ↩ Undo
              </button>
            )}
            {m.keyButton && (
              <button onClick={onKey} className="rounded-full bg-indigo px-3 py-1.5 text-[11px] font-black tracking-wider text-white uppercase transition-transform hover:scale-105">
                🔑 Add my AI key
              </button>
            )}
            {m.undone && <span className="text-[11px] font-bold tracking-wider text-mute uppercase">Undone</span>}
            {m.link && (
              <Link href={m.link.href} className="rounded-full bg-indigo/10 px-3 py-1.5 text-[11px] font-black tracking-wider text-indigo uppercase transition-colors hover:bg-indigo hover:text-white">
                {m.link.label} →
              </Link>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function GuideSheet({ lang, onPick, onClose }: { lang: BuntyLang; onPick: (p: string) => void; onClose: () => void }) {
  const [show, setShow] = useState<BuntyLang>(lang);
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/40 backdrop-blur-sm animate-[fadeIn_.2s_ease-out] lg:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Things you can say to Bunty"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-[32px] bg-bone p-6 animate-[sheetUp_.45s_cubic-bezier(.16,1,.3,1)] lg:rounded-[32px]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">💡 Phrase guide</p>
            <h2 className="mt-1 text-2xl leading-tight font-black uppercase [font-stretch:115%]">Things Bunty understands</h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full bg-white text-lg transition-transform hover:rotate-90">
            ×
          </button>
        </div>
        <p className="mt-2 text-sm text-mute">Use your own subject names and dates. Tap any line to try it.</p>
        <div className="mt-4 inline-flex rounded-full bg-white p-1 text-xs font-black uppercase">
          {(['hinglish', 'english'] as const).map((l) => (
            <button key={l} onClick={() => setShow(l)} className={`rounded-full px-3.5 py-1.5 transition-colors ${show === l ? 'bg-ink text-white' : 'text-mute'}`}>
              {l === 'hinglish' ? 'Hindi / Hinglish' : 'English'}
            </button>
          ))}
        </div>
        <div className="mt-5 space-y-5">
          {GUIDE.map((g) => (
            <section key={g.title}>
              <h3 className="text-xs font-black tracking-[.2em] uppercase">
                {g.emoji} {g.title}
              </h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {g[show].map((p) => (
                  <li key={p}>
                    <button onClick={() => onPick(p)} className="rounded-full bg-white px-3 py-1.5 text-sm transition-all hover:-translate-y-0.5 hover:bg-indigo hover:text-white">
                      “{p}”
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Bunty on Telegram: reminds and records, never chats (founder, 2026-12-20; ADR 0056).
 *
 * - /start <code>: connects the chat to the student's KYA KARU account (one message back).
 * - Marking is three taps on one card: pick a class → what happened → "Analysis update ho gaya".
 *   A bunked must-go class gets a warning a few seconds later.
 * - Anything typed ("aaj DBMS nahi gaya"): recorded for the app's Bunty to understand; a 👍.
 * - /mark: today's mark buttons. /routine: the day's classes. /stop: disconnect.
 */
import {
  DEFAULT_BOT_PREFS,
  addDaysIso,
  bunkWarning,
  decodeButton,
  dueBotMessages,
  localNow,
  markClassMessage,
  markDoneMessage,
  markListMessage,
  morningMessage,
  notedLine,
  planAtLabel,
  planAtQuestion,
  routineMessage,
  type BotCall,
  type BotFeed,
  type BotMark,
  type BotPrefs,
  type InboxItem,
} from '@kyakaru/core/bot';
import { randomId, type Link, type Store } from './store';
import type { Telegram, TgUpdate } from './telegram';

const newId = () => randomId(6);

export class Bunty {
  constructor(
    readonly store: Store,
    readonly tg: Telegram,
    readonly now: () => Date = () => new Date(),
    /** How long Bunty "thinks" before warning about a bunked important class. */
    readonly warnDelayMs = 4000,
    /** Told about work that goes on after the answer, so a server doesn't stop before it's done. */
    readonly keepAlive: (work: Promise<unknown>) => void = () => {},
    /** Most reminders in one tick; the rest go in the next one. */
    readonly perTick = Infinity,
  ) {}

  // ------------------------------------------------------------ from Telegram

  async handle(u: TgUpdate): Promise<void> {
    if (u.callback_query) return this.onButton(u.callback_query);
    const m = u.message;
    if (!m?.text) return;
    const chatId = m.chat.id;
    const text = m.text.trim();
    const start = /^\/start(?:\s+([\w-]{6,64}))?$/.exec(text);
    if (start) return this.onStart(chatId, start[1], m.from?.first_name);

    const link = this.store.byChat(chatId);
    if (!link) {
      await this.tg.sendMessage(chatId, 'KYA KARU app mein <b>Bunty on Telegram → Connect</b> dabao, phir yahan Start. 🐓');
      return;
    }
    const en = link.feed?.lang === 'english';
    if (/^\/stop\b/.test(text)) {
      this.store.remove(link.token);
      await this.tg.sendMessage(chatId, en ? 'Bunty is off. Connect again from KYA KARU any time. 👋' : 'Bunty band. KYA KARU se kabhi bhi dobara connect kar sakta hai. 👋');
      return;
    }
    if (/^\/time\b/.test(text)) {
      const q = planAtQuestion(link.prefs, link.feed?.lang ?? 'hinglish');
      await this.tg.sendMessage(chatId, q.html, q.buttons);
      return;
    }
    if (/^\/mark\b/.test(text)) {
      // Today's classes still to mark, else the latest earlier day with some (the app sends 2 days back).
      const today = localNow(this.now(), link.prefs.tz).date;
      const day = [...(link.feed?.days ?? [])].reverse().find((d) => d.date <= today && !d.away && d.classes.some((c) => !c.mark));
      const msg = day && markListMessage(day, link.feed!.lang, {}, today);
      if (!day || !msg) {
        await this.tg.sendMessage(chatId, en ? 'Nothing left to mark. ✌️' : 'Mark karne ko kuch nahi bacha. ✌️');
        return;
      }
      const id = await this.tg.sendMessage(chatId, msg.html, msg.buttons);
      link.marks[String(id)] = { date: day.date, chosen: {} };
      this.store.save();
      return;
    }
    if (/^\/routine\b/.test(text) || (text.length <= 60 && /\b(routine|time ?table)\b|रूटीन|टाइम ?टेबल/i.test(text))) {
      const today = localNow(this.now(), link.prefs.tz).date;
      const date = /\b(kal|tomorrow)\b|कल/i.test(text) ? addDaysIso(today, 1) : today;
      await this.tg.sendMessage(chatId, link.feed ? routineMessage(link.feed, date, today) : 'KYA KARU ek baar khol de, phir routine bata dunga.');
      return;
    }
    if (text.startsWith('/')) return;
    // Typed marks: noted for the app's Bunty, who understands them with his phrases.
    link.inbox.push({ id: newId(), at: this.now().toISOString(), kind: 'text', text: text.slice(0, 300) });
    this.store.save();
    await this.tg.react(chatId, m.message_id, '👍').catch(() => {});
  }

  private async onStart(chatId: number, code: string | undefined, firstName?: string): Promise<void> {
    const link = code ? this.store.byCode(code) : null;
    if (!link) {
      const already = this.store.byChat(chatId);
      await this.tg.sendMessage(
        chatId,
        already
          ? 'Bunty already connected hai ✅. Subah ka plan aur shaam ke mark buttons aate rahenge.'
          : 'Ye link purana ho gaya. KYA KARU app mein <b>Bunty on Telegram → Connect</b> dobara dabao. 🐓',
      );
      return;
    }
    this.store.connect(link, chatId, firstName);
    const p = link.prefs;
    await this.tg.sendMessage(
      chatId,
      [
        `🐓 <b>Bunty connected${firstName ? `, ${firstName.replace(/[<>&]/g, '')}` : ''}!</b>`,
        '',
        '☀️ Roz ka plan: kaunsi class jaani hai, kaunsi skip kar sakta hai.',
        p.eveningOn ? `📝 Shaam ${p.evening} baje: classes mark karne ke buttons.` : '',
        p.tripOn ? `🎫 Trip se ${p.tripDays} din pehle: ticket book kar.` : '',
        '🗓️ /routine: aaj ki classes, jab chahe.',
        '',
        'Main chat nahi karta, bas yaad dilata hoon aur jo tu mark kare woh note karta hoon.',
      ]
        .filter((l, i, a) => l !== '' || a[i - 1] !== '')
        .join('\n'),
    );
    // First thing Bunty asks: when should the plan arrive?
    const q = planAtQuestion(p, link.feed?.lang ?? 'hinglish');
    await this.tg.sendMessage(chatId, q.html, q.buttons);
  }

  private async onButton(q: NonNullable<TgUpdate['callback_query']>): Promise<void> {
    const chatId = q.message?.chat.id;
    const link = chatId === undefined ? null : this.store.byChat(chatId);
    const d = q.data ? decodeButton(q.data) : null;
    if (!link || !d || !q.message || chatId === undefined) {
      await this.tg.answerButton(q.id, link ? '' : 'Pehle KYA KARU se connect kar');
      return;
    }
    if (d.kind === 'noop') {
      await this.tg.answerButton(q.id, '');
      return;
    }
    const lang = link.feed?.lang ?? 'hinglish';
    const en = lang === 'english';
    const messageId = q.message.message_id;
    if (d.kind === 'plan-at') {
      // Takes effect now; the app learns it on its next sync and keeps it.
      link.prefs = { ...link.prefs, planAt: d.planAt };
      link.inbox = [...link.inbox.filter((i) => i.kind !== 'plan-at'), { id: newId(), at: this.now().toISOString(), kind: 'plan-at', planAt: d.planAt }];
      this.store.save();
      await this.tg.answerButton(q.id, '✅');
      await this.tg
        .editMessage(chatId, messageId, `✅ <b>${en ? 'Done' : 'Ho gaya'}:</b> ${planAtLabel(d.planAt, link.prefs, lang)}\n<i>${en ? 'Change it any time with /time.' : 'Badalna ho to /time bhej.'}</i>`)
        .catch(() => {});
      return;
    }
    const date = d.kind === 'day' || d.kind === 'list' ? d.date : d.key.slice(0, 10);
    const day = link.feed?.days.find((x) => x.date === date);
    if (!day) {
      await this.tg.answerButton(q.id, en ? 'That day is gone. Send /mark.' : 'Ye din purana ho gaya. /mark bhej.');
      return;
    }
    const today = localNow(this.now(), link.prefs.tz).date;

    // Step 1 from the morning plan: a fresh list message, so the plan stays readable.
    if (d.kind === 'list' && d.fresh) {
      await this.tg.answerButton(q.id, '');
      const msg = markListMessage(day, lang, {}, today);
      if (!msg) {
        await this.tg.sendMessage(chatId, en ? 'Nothing left to mark. ✌️' : 'Mark karne ko kuch nahi bacha. ✌️');
        return;
      }
      const id = await this.tg.sendMessage(chatId, msg.html, msg.buttons);
      link.marks[String(id)] = { date, chosen: {} };
      this.store.save();
      return;
    }

    const state = (link.marks[String(messageId)] ??= { date, chosen: {} });

    // Step 1 again (‹ Wapas, Baaki classes, Badalna hai).
    if (d.kind === 'list') {
      await this.tg.answerButton(q.id, '');
      const msg = markListMessage(day, lang, state.chosen, today);
      if (msg) await this.tg.editMessage(chatId, messageId, msg.html, msg.buttons).catch(() => {});
      return;
    }

    // Step 2: what happened to this class?
    if (d.kind === 'select') {
      await this.tg.answerButton(q.id, '');
      const msg = markClassMessage(day, d.key, lang);
      if (msg) await this.tg.editMessage(chatId, messageId, msg.html, msg.buttons).catch(() => {});
      return;
    }

    // Step 3: record it, then "Analysis update ho gaya".
    const at = this.now().toISOString();
    let noted: string;
    let warn: string | null = null;
    if (d.kind === 'mark') {
      const before = state.chosen[d.key];
      link.inbox.push({ id: newId(), at, kind: 'mark', key: d.key, mark: d.mark });
      state.chosen[d.key] = d.mark;
      delete state.chosen[`day@${date}`];
      noted = notedLine(day, lang, { key: d.key, mark: d.mark });
      if (d.mark === 'missed' && before !== 'missed') warn = bunkWarning(day, d.key, lang);
    } else {
      link.inbox.push({ id: newId(), at, kind: 'day', date: d.date, mark: d.mark });
      if (d.mark === 'holiday') state.chosen[`day@${date}`] = 'holiday';
      else {
        delete state.chosen[`day@${date}`];
        for (const c of day.classes) if (!c.mark) state.chosen[c.key] = d.mark as BotMark;
      }
      noted = notedLine(day, lang, { mark: d.mark });
    }
    this.store.save();
    await this.tg.answerButton(q.id, '✅');
    const done = markDoneMessage(day, lang, state.chosen, noted, date > today);
    await this.tg.editMessage(chatId, messageId, done.html, done.buttons).catch(() => {});
    // An important class bunked: Bunty "thinks" for a moment, then warns in a message of its own.
    if (warn) {
      const html = warn;
      const send = () => this.tg.sendMessage(chatId, html).catch(() => {});
      if (this.warnDelayMs > 0) this.keepAlive(new Promise((r) => setTimeout(r, this.warnDelayMs)).then(send));
      else await send();
    }
  }

  // ------------------------------------------------------------ the clock

  /** Links whose reminders failed, so the log says it once instead of every half minute. */
  private readonly broken = new Set<string>();

  /**
   * Sends whatever is due. Called every half minute. Each student is on their own: if one link's
   * data can't be worked out, it is skipped and everyone else still gets their reminders.
   */
  async tick(): Promise<number> {
    let n = 0;
    let left = this.perTick;
    for (const link of this.store.linked()) {
      if (left <= 0) break;
      try {
        const tried = await this.remind(link, left);
        left -= tried.sent + tried.failed;
        n += tried.sent;
        this.broken.delete(link.token);
      } catch (e) {
        if (!this.broken.has(link.token)) console.error('[bunty] skipped one link', (e as Error).message);
        this.broken.add(link.token);
      }
    }
    this.store.tidy(localNow(this.now(), DEFAULT_BOT_PREFS.tz).date);
    if (n) this.store.save();
    return n;
  }

  /** One student's due messages. */
  private async remind(link: Link, max: number): Promise<{ sent: number; failed: number }> {
    const n = { sent: 0, failed: 0 };
    if (!link.feed) return n;
    const due = dueBotMessages(link.feed, link.prefs, localNow(this.now(), link.prefs.tz), new Set(link.sent));
    for (const m of due.slice(0, max)) {
      link.sent.push(m.key); // first, so a failure never repeats the message every 30 s
      try {
        const id = await this.tg.sendMessage(link.chatId!, m.html, m.buttons);
        if (m.markDate) link.marks[String(id)] = { date: m.markDate, chosen: {} };
        n.sent++;
      } catch (e) {
        n.failed++;
        console.error('[bunty] send failed', (e as Error).message);
      }
    }
    return n;
  }

  // ------------------------------------------------------------ from the app (through KYA KARU's server)

  link(): { token: string; code: string; url: string; username: string; test: boolean } {
    const l = this.store.create();
    return { token: l.token, code: l.code!, url: `https://t.me/${this.tg.username}?start=${l.code}`, username: this.tg.username, test: !!this.tg.test };
  }

  /** The app sends its feed and settings; it gets back whatever was tapped or typed since. */
  sync(token: unknown, feed: unknown, prefs: unknown): { linked: boolean; firstName?: string; inbox: InboxItem[] } | null {
    const link = this.store.byToken(token);
    if (!link) return null;
    const f = cleanFeed(feed);
    if (f) link.feed = f;
    const p = cleanPrefs(prefs);
    // A choice made in Telegram that the app hasn't picked up yet wins over the app's older copy.
    const pending = [...link.inbox].reverse().find((i) => i.kind === 'plan-at');
    if (p) link.prefs = pending?.kind === 'plan-at' ? { ...p, planAt: pending.planAt } : p;
    link.syncedAt = this.now().toISOString();
    this.store.save();
    return { linked: link.chatId !== undefined, ...(link.firstName ? { firstName: link.firstName } : {}), inbox: link.inbox.slice(0, 200) };
  }

  /** The app applied these: drop them. */
  ack(token: unknown, ids: unknown): boolean {
    const link = this.store.byToken(token);
    if (!link || !Array.isArray(ids)) return false;
    const done = new Set(ids.filter((x): x is string => typeof x === 'string'));
    link.inbox = link.inbox.filter((i) => !done.has(i.id));
    this.store.save();
    return true;
  }

  unlink(token: unknown): boolean {
    const link = this.store.byToken(token);
    if (!link) return false;
    if (link.chatId !== undefined) this.keepAlive(this.tg.sendMessage(link.chatId, 'Bunty band kar diya KYA KARU se. 👋 Dobara chahiye toh app se connect kar.').catch(() => {}));
    this.store.remove(link.token);
    return true;
  }

  /**
   * "Show me now": the morning plan or the evening mark buttons right away, whatever the time: for
   * today, or the next day with classes. Taps on a future day wait in the app until that day.
   */
  async test(token: unknown, kind: unknown = 'morning'): Promise<boolean> {
    const link = this.store.byToken(token);
    if (!link?.chatId || !link.feed) return false;
    const today = localNow(this.now(), link.prefs.tz).date;
    const upcoming = link.feed.days.filter((d) => d.date >= today && !d.away);
    if (kind === 'evening') {
      const day = upcoming.find((d) => d.classes.some((c) => !c.mark));
      const m = day && markListMessage(day, link.feed.lang, {}, today);
      if (!day || !m) {
        await this.tg.sendMessage(link.chatId, '🧪 Preview: mark karne ko koi class nahi ✌️');
        return true;
      }
      const id = await this.tg.sendMessage(link.chatId, `🧪 <i>Preview${day.date > today ? ': taps count on that day' : ''}</i>\n${m.html}`, m.buttons);
      link.marks[String(id)] = { date: day.date, chosen: {} };
      this.store.save();
      return true;
    }
    const day = upcoming.find((d) => d.date === today && d.classes.length) ?? upcoming.find((d) => d.classes.length);
    const m = day ? morningMessage(day, link.feed, today) : null;
    await this.tg.sendMessage(link.chatId, m ? `🧪 <i>Preview</i>\n${m.html}` : '🧪 Preview: Bunty yahan hai ✅ (aage koi class nahi)');
    return true;
  }
}

// ---------------------------------------------------------------- input checks

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
/** A day that exists: "2026-99-99" has the right shape but breaks every date sum after it. */
const isDate = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
/** A time zone this computer knows ("Asia/Kolkata"); a made-up one would throw at every reminder. */
const isZone = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^[A-Za-z_]+\/[A-Za-z_]+$/.test(v)) return false;
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: v });
    return true;
  } catch {
    return false;
  }
};
const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const CALLS: readonly BotCall[] = ['must', 'go', 'choice', 'skip'];
const MARKS: readonly BotMark[] = ['attended', 'missed', 'cancelled', 'excused'];

export function cleanFeed(v: unknown): BotFeed | null {
  if (!v || typeof v !== 'object') return null;
  const f = v as Record<string, unknown>;
  if (!Array.isArray(f.days) || !Array.isArray(f.trips)) return null;
  const days = f.days.slice(0, 10).flatMap((d: Record<string, unknown>) => {
    if (!isDate(d?.date) || !Array.isArray(d.classes)) return [];
    const classes = d.classes.slice(0, 16).flatMap((c: Record<string, unknown>) =>
      typeof c?.key === 'string' && c.key.length <= 60 && isTime(c.start) && CALLS.includes(c.call as BotCall)
        ? [{ key: c.key, name: str(c.name, 40) || 'Class', start: c.start, call: c.call as BotCall, ...(c.important ? { important: true } : {}), ...(MARKS.includes(c.mark as BotMark) ? { mark: c.mark as BotMark } : {}) }]
        : [],
    );
    const notes = Array.isArray(d.notes) ? d.notes.slice(0, 4).map((n) => str(n, 120)).filter(Boolean) : [];
    return [{ date: d.date, classes, ...(notes.length ? { notes } : {}), ...(d.away ? { away: true } : {}) }];
  });
  const trips = f.trips.slice(0, 10).flatMap((t: Record<string, unknown>) =>
    isDate(t?.from) && isDate(t.to) ? [{ id: str(t.id, 40) || 'trip', name: str(t.name, 60) || 'Trip', from: t.from, to: t.to }] : [],
  );
  return { v: 1, lang: f.lang === 'english' ? 'english' : 'hinglish', days, trips, ...(f.summary ? { summary: str(f.summary, 120) } : {}), ...(isDate(f.until) ? { until: f.until } : {}), ...(f.quiet === true ? { quiet: true } : {}) };
}

export function cleanPrefs(v: unknown): BotPrefs | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Record<string, unknown>;
  const days = Number(p.tripDays);
  return {
    morningOn: p.morningOn !== false,
    morning: isTime(p.morning) ? p.morning : DEFAULT_BOT_PREFS.morning,
    eveningOn: p.eveningOn !== false,
    evening: isTime(p.evening) ? p.evening : DEFAULT_BOT_PREFS.evening,
    tripOn: p.tripOn !== false,
    tripDays: Number.isInteger(days) && days >= 0 && days <= 30 ? days : DEFAULT_BOT_PREFS.tripDays,
    planAt: p.planAt === 'night' || p.planAt === 'before' ? p.planAt : 'morning',
    night: isTime(p.night) ? p.night : DEFAULT_BOT_PREFS.night!,
    beforeMins: [30, 45, 60, 90, 120].includes(Number(p.beforeMins)) ? Number(p.beforeMins) : DEFAULT_BOT_PREFS.beforeMins!,
    tz: isZone(p.tz) ? p.tz : DEFAULT_BOT_PREFS.tz,
  };
}

export type { Link };

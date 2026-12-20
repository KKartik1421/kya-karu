/**
 * What the bot keeps (ADR 0056): one record per connection. A small JSON file for now; a Supabase
 * table at launch, behind the same functions.
 *
 * A connection is made in the app: it gets a secret `token` (kept in the student's account on the
 * device) and a one-time `code` for Telegram's Start button. Only the token can read or change it.
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DEFAULT_BOT_PREFS, type BotFeed, type BotMark, type BotPrefs, type InboxItem } from '@kyakaru/core/bot';

export interface Link {
  readonly token: string;
  code: string | null;
  codeExp: number;
  chatId?: number;
  firstName?: string;
  linkedAt?: string;
  feed?: BotFeed;
  prefs: BotPrefs;
  inbox: InboxItem[];
  /** Keys of messages already sent: "morning@2026-12-21". Old ones are pruned. */
  sent: string[];
  /** Evening messages: what each button tap chose, to redraw the buttons. */
  marks: Record<string, { date: string; chosen: Record<string, BotMark | 'holiday'> }>;
  syncedAt?: string;
}

interface Data {
  links: Record<string, Link>;
}

const CODE_TTL_MS = 15 * 60_000;

export class Store {
  private data: Data = { links: {} };
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly file: string | null) {
    if (file) {
      try {
        this.data = JSON.parse(readFileSync(file, 'utf8')) as Data;
      } catch {
        // First run.
      }
    }
  }

  /** Debounced, atomic save. */
  save(): void {
    if (!this.file || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, 300);
  }

  flush(): void {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data));
    renameSync(tmp, this.file);
  }

  create(): Link {
    const link: Link = {
      token: randomBytes(24).toString('base64url'),
      code: randomBytes(9).toString('base64url'),
      codeExp: Date.now() + CODE_TTL_MS,
      prefs: DEFAULT_BOT_PREFS,
      inbox: [],
      sent: [],
      marks: {},
    };
    this.data.links[link.token] = link;
    this.save();
    return link;
  }

  byToken(token: unknown): Link | null {
    return typeof token === 'string' && token.length > 20 ? (this.data.links[token] ?? null) : null;
  }

  byCode(code: string): Link | null {
    const l = Object.values(this.data.links).find((x) => x.code === code);
    return l && l.codeExp > Date.now() ? l : null;
  }

  byChat(chatId: number): Link | null {
    return Object.values(this.data.links).find((x) => x.chatId === chatId) ?? null;
  }

  linked(): Link[] {
    return Object.values(this.data.links).filter((l) => l.chatId !== undefined);
  }

  /** Telegram's Start with the code: connects this chat (and drops any older link of the chat). */
  connect(link: Link, chatId: number, firstName?: string): void {
    for (const other of Object.values(this.data.links)) if (other !== link && other.chatId === chatId) this.remove(other.token);
    link.chatId = chatId;
    if (firstName) link.firstName = firstName;
    link.linkedAt = new Date().toISOString();
    link.code = null;
    this.save();
  }

  remove(token: string): void {
    delete this.data.links[token];
    this.save();
  }

  /** Forget unused codes and old sent-keys. */
  tidy(today: string): void {
    for (const l of Object.values(this.data.links)) {
      if (l.chatId === undefined && l.codeExp < Date.now()) delete this.data.links[l.token];
      l.sent = l.sent.filter((k) => (k.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? today) >= addDays(today, -10));
      for (const [id, m] of Object.entries(l.marks)) if (m.date < addDays(today, -10)) delete l.marks[id];
      if (l.inbox.length > 500) l.inbox = l.inbox.slice(-500);
    }
    this.save();
  }
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

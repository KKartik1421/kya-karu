/**
 * The few Telegram Bot API calls Bunty needs (https://core.telegram.org/bots/api), plus a fake for
 * test mode and tests: with no token, messages go to an outbox instead of Telegram.
 */
import type { BotButton } from '@kyakaru/core/bot';

export interface TgUser {
  readonly id: number;
  readonly first_name?: string;
}

export interface TgUpdate {
  readonly update_id: number;
  readonly message?: { readonly message_id: number; readonly chat: { readonly id: number }; readonly from?: TgUser; readonly text?: string };
  readonly callback_query?: {
    readonly id: string;
    readonly from: TgUser;
    readonly data?: string;
    readonly message?: { readonly message_id: number; readonly chat: { readonly id: number } };
  };
}

export interface Telegram {
  readonly username: string;
  /** Test mode: no real Telegram behind it. */
  readonly test?: boolean;
  getUpdates(offset: number, timeoutS: number): Promise<TgUpdate[]>;
  sendMessage(chatId: number, html: string, buttons?: readonly (readonly BotButton[])[]): Promise<number>;
  /** Replaces a message's text and buttons (each marking step edits the same card). */
  editMessage(chatId: number, messageId: number, html: string, buttons?: readonly (readonly BotButton[])[]): Promise<void>;
  answerButton(callbackId: string, text: string): Promise<void>;
  react(chatId: number, messageId: number, emoji: string): Promise<void>;
}

const keyboard = (buttons?: readonly (readonly BotButton[])[]) =>
  buttons ? { inline_keyboard: buttons.map((row) => row.map((b) => ({ text: b.text, callback_data: b.data }))) } : undefined;

/** With `username` given, Telegram isn't asked for it first. */
export async function realTelegram(token: string, username?: string): Promise<Telegram> {
  const call = async <T>(method: string, body: Record<string, unknown>, timeoutMs = 15_000): Promise<T> => {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!json.ok) throw new Error(`Telegram ${method}: ${json.description ?? res.status}`);
    return json.result as T;
  };
  return {
    username: username ?? (await call<{ username: string }>('getMe', {})).username,
    getUpdates: (offset, timeoutS) => call<TgUpdate[]>('getUpdates', { offset, timeout: timeoutS, allowed_updates: ['message', 'callback_query'] }, (timeoutS + 10) * 1000),
    sendMessage: async (chatId, html, buttons) => {
      const m = await call<{ message_id: number }>('sendMessage', { chat_id: chatId, text: html, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: keyboard(buttons) });
      return m.message_id;
    },
    editMessage: async (chatId, messageId, html, buttons) => {
      await call('editMessageText', { chat_id: chatId, message_id: messageId, text: html, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: keyboard(buttons) }).catch((e: Error) => {
        if (!/not modified/.test(e.message)) throw e;
      });
    },
    answerButton: async (callbackId, text) => {
      await call('answerCallbackQuery', { callback_query_id: callbackId, text });
    },
    react: async (chatId, messageId, emoji) => {
      await call('setMessageReaction', { chat_id: chatId, message_id: messageId, reaction: [{ type: 'emoji', emoji }] });
    },
  };
}

export interface FakeSent {
  readonly chatId: number;
  readonly messageId: number;
  html: string;
  buttons?: readonly (readonly BotButton[])[];
  reaction?: string;
}

/** Test mode: no Telegram. Incoming updates are pushed in by hand; sent messages are kept. */
export function fakeTelegram(username = 'KyaKaruBuntyBot'): Telegram & { outbox: FakeSent[]; toasts: string[]; push(u: Omit<TgUpdate, 'update_id'>): void } {
  let nextUpdate = 1;
  let nextMessage = 100;
  const queue: TgUpdate[] = [];
  const outbox: FakeSent[] = [];
  const toasts: string[] = [];
  return {
    username,
    test: true,
    outbox,
    toasts,
    push: (u) => {
      queue.push({ ...u, update_id: nextUpdate++ });
    },
    getUpdates: async (offset) => {
      const out = queue.filter((u) => u.update_id >= offset);
      if (!out.length) await new Promise((r) => setTimeout(r, 200));
      return out;
    },
    sendMessage: async (chatId, html, buttons) => {
      const messageId = nextMessage++;
      outbox.push({ chatId, messageId, html, ...(buttons ? { buttons } : {}) });
      return messageId;
    },
    editMessage: async (chatId, messageId, html, buttons) => {
      const m = outbox.find((x) => x.chatId === chatId && x.messageId === messageId);
      if (!m) return;
      m.html = html;
      if (buttons) m.buttons = buttons;
      else delete m.buttons;
    },
    answerButton: async (_id, text) => {
      toasts.push(text);
    },
    react: async (chatId, messageId, emoji) => {
      const m = outbox.find((x) => x.chatId === chatId && x.messageId === messageId);
      if (m) m.reaction = emoji;
      else outbox.push({ chatId, messageId, html: '(student message)', reaction: emoji });
    },
  };
}

import { describe, expect, it, vi } from 'vitest';
import type { BotFeed } from '@kyakaru/core/bot';
import { Bunty, cleanFeed, cleanPrefs } from './bot';
import { Store } from './store';
import { fakeTelegram } from './telegram';

const feed: BotFeed = {
  v: 1,
  lang: 'hinglish',
  days: [
    {
      date: '2026-12-21',
      classes: [
        { key: '2026-12-21|s1', name: 'DBMS', start: '09:00', call: 'must' },
        { key: '2026-12-21|s2', name: 'OS', start: '11:00', call: 'skip' },
      ],
    },
    ...['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'].map((date) => ({ date, classes: [] })),
  ],
  trips: [],
};

function setup(at: string) {
  const tg = fakeTelegram();
  let now = new Date(at);
  const bunty = new Bunty(new Store(), tg, () => now, 0);
  return { tg, bunty, setTime: (t: string) => (now = new Date(t)) };
}

describe('Bunty bot', () => {
  it('connects with Start, sends the morning plan once, then evening buttons that record taps', async () => {
    const { tg, bunty, setTime } = setup('2026-12-21T01:00:00Z'); // 6:30 IST
    const { token, code, url } = bunty.link();
    expect(url).toBe(`https://t.me/KyaKaruBuntyBot?start=${code}`);
    expect(bunty.sync(token, feed, { morning: '07:00', evening: '20:00' })!.linked).toBe(false);

    await bunty.handle({ update_id: 1, message: { message_id: 1, chat: { id: 42 }, from: { id: 42, first_name: 'Riya' }, text: `/start ${code}` } });
    expect(tg.outbox.at(-2)!.html).toContain('Bunty connected, Riya!');
    // Then Bunty asks when the plan should come; tapping a choice edits the question.
    const ask = tg.outbox.at(-1)!;
    expect(ask.html).toContain('Roz ka plan kab bheju?');
    await bunty.handle({ update_id: 2, callback_query: { id: 'q', from: { id: 42 }, data: 't|morning', message: { message_id: ask.messageId, chat: { id: 42 } } } });
    expect(ask.html).toContain('Ho gaya');
    // The app's older copy doesn't undo it before the app picks it up.
    bunty.sync(token, null, { morning: '07:00', evening: '20:00', planAt: 'night' });
    expect(bunty.store.byToken(token)!.prefs.planAt).toBe('morning');
    expect(bunty.sync(token, null, null)).toMatchObject({ linked: true, firstName: 'Riya' });

    expect(await bunty.tick()).toBe(0); // 6:30, too early
    setTime('2026-12-21T01:35:00Z'); // 7:05 IST
    expect(await bunty.tick()).toBe(1);
    expect(tg.outbox.at(-1)!.html).toContain('DBMS');
    expect(await bunty.tick()).toBe(0); // never twice

    setTime('2026-12-21T14:40:00Z'); // 20:10 IST
    expect(await bunty.tick()).toBe(1);
    const evening = tg.outbox.at(-1)!;
    expect(evening.html).toContain('Kaun si class mark karni hai?');
    expect(evening.buttons!.length).toBe(3);

    const tap = (data: string) =>
      bunty.handle({ update_id: 9, callback_query: { id: 'q', from: { id: 42 }, data, message: { message_id: evening.messageId, chat: { id: 42 } } } });
    // Step 2: pick OS → "Kya hua?"
    await tap('s|2026-12-21|s2');
    expect(evening.html).toContain('<b>OS</b>');
    expect(evening.html).toContain('Kya hua?');
    // Step 3: bunked a skippable class → "Analysis update ho gaya", no warning.
    const sent = tg.outbox.length;
    await tap('m|m|2026-12-21|s2');
    expect(evening.html).toContain('Analysis update ho gaya');
    expect(evening.html).toContain('<b>OS</b> · 11:00 AM → ❌ Bunk');
    expect(evening.buttons![0]![0]!.text).toBe('📝 Baaki 1 class mark kar');
    expect(tg.outbox.length).toBe(sent);
    // Back to the list: OS shows its pick.
    await tap('l|2026-12-21');
    expect(evening.buttons![1]![0]!.text).toBe('❌ OS · 11:00 AM → Bunk');
    // Bunking the must-go DBMS → a separate warning message.
    await tap('s|2026-12-21|s1');
    await tap('m|m|2026-12-21|s1');
    expect(tg.outbox.length).toBe(sent + 1);
    expect(tg.outbox.at(-1)!.html).toContain('routine mein problem');
    await tap('d|h|2026-12-21');
    expect(evening.html).toContain('chhutti');

    // Bunty never replies to typed text: a 👍 and it's noted.
    const before = tg.outbox.length;
    await bunty.handle({ update_id: 10, message: { message_id: 77, chat: { id: 42 }, text: 'aaj DBMS gaya' } });
    expect(tg.outbox.length).toBe(before + 1);
    expect(tg.outbox.at(-1)!.reaction).toBe('👍');

    const { inbox } = bunty.sync(token, null, null)!;
    expect(inbox.map((i) => i.kind)).toEqual(['plan-at', 'mark', 'mark', 'day', 'text']);
    expect(bunty.ack(token, inbox.slice(0, 4).map((i) => i.id))).toBe(true);
    expect(bunty.sync(token, null, null)!.inbox).toHaveLength(1);
  });

  it('ignores strangers, old codes and buttons from other chats', async () => {
    const { tg, bunty } = setup('2026-12-21T03:00:00Z');
    await bunty.handle({ update_id: 1, message: { message_id: 1, chat: { id: 7 }, text: '/start nope-nope-nope' } });
    expect(tg.outbox.at(-1)!.html).toContain('purana');
    await bunty.handle({ update_id: 2, callback_query: { id: 'q', from: { id: 7 }, data: 'm|a|2026-12-21|s1', message: { message_id: 5, chat: { id: 7 } } } });
    expect(tg.toasts.at(-1)).toContain('connect');
    expect(bunty.sync('x'.repeat(30), feed, null)).toBeNull();
  });

  it('drops days and time zones that do not exist', () => {
    const one = (date: string) => ({ date, classes: [] });
    const f = cleanFeed({ days: ['2026-99-99', '2026-02-30', '2026-12-21'].map(one), trips: [{ from: '2026-13-01', to: '2026-12-25' }, { from: '2026-12-24', to: '2026-12-32' }], until: '2026-99-99' })!;
    expect(f.days.map((d) => d.date)).toEqual(['2026-12-21']);
    expect(f.trips).toEqual([]);
    expect(f.until).toBeUndefined();
    expect(cleanPrefs({ tz: 'Foo/Bar' })!.tz).toBe('Asia/Kolkata');
    expect(cleanPrefs({ tz: 'Europe/London' })!.tz).toBe('Europe/London');
  });

  it("one student's broken data never stops the others' reminders", async () => {
    const { tg, bunty } = setup('2026-12-21T03:00:00Z'); // 8:30 IST
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const join = async (chat: number) => {
      const { token, code } = bunty.link();
      await bunty.handle({ update_id: chat, message: { message_id: chat, chat: { id: chat }, text: `/start ${code}` } });
      bunty.sync(token, feed, {});
      return bunty.store.byToken(token)!;
    };
    // Broken data already in the file, saved before it was checked: the first link in line.
    const bad = await join(1);
    bad.prefs = { ...bad.prefs, tz: 'Foo/Bar' };
    const alsoBad = await join(2);
    alsoBad.feed = { ...feed, until: '2026-99-99' };
    await join(3);
    const unused = bunty.link();
    bunty.store.byToken(unused.token)!.codeExp = 0;

    tg.outbox.length = 0;
    expect(await bunty.tick()).toBe(1);
    expect(tg.outbox.map((m) => m.chatId)).toEqual([3]);
    expect(await bunty.tick()).toBe(0); // still never twice
    expect(log).toHaveBeenCalledTimes(2); // once per broken link, not every tick
    expect(bunty.store.byToken(unused.token)).toBeNull(); // old codes are still cleared
    log.mockRestore();

    // The app's next sync sends good settings: that student's reminders are back.
    bunty.sync(bad.token, feed, {});
    expect(await bunty.tick()).toBe(1);
    expect(tg.outbox.at(-1)!.chatId).toBe(1);
  });

  it('chill mode: sends nothing, but /routine answers (ADR 0061)', async () => {
    const { tg, bunty, setTime } = setup('2026-12-21T03:00:00Z');
    const { token, code } = bunty.link();
    await bunty.handle({ update_id: 1, message: { message_id: 1, chat: { id: 9 }, text: `/start ${code}` } });
    bunty.sync(token, { ...feed, quiet: true, days: feed.days.map((d) => ({ ...d, away: true })) }, { morning: '07:00', evening: '20:00' });
    const before = tg.outbox.length;
    for (const at of ['2026-12-21T03:05:00Z', '2026-12-21T15:00:00Z', '2027-02-01T03:05:00Z']) {
      setTime(at);
      expect(await bunty.tick()).toBe(0);
    }
    expect(tg.outbox).toHaveLength(before);
    setTime('2026-12-21T03:10:00Z');
    for (const text of ['/routine', 'aaj ka routine kya hai']) {
      await bunty.handle({ update_id: 3, message: { message_id: 3, chat: { id: 9 }, text } });
      expect(tg.outbox.at(-1)!.html).toContain('DBMS');
    }
  });

  it('/stop disconnects', async () => {
    const { bunty } = setup('2026-12-21T03:00:00Z');
    const { token, code } = bunty.link();
    await bunty.handle({ update_id: 1, message: { message_id: 1, chat: { id: 9 }, text: `/start ${code}` } });
    await bunty.handle({ update_id: 2, message: { message_id: 2, chat: { id: 9 }, text: '/stop' } });
    expect(bunty.sync(token, null, null)).toBeNull();
  });

  it('cleans what the app sends', () => {
    expect(cleanFeed({ days: 'x', trips: [] })).toBeNull();
    const f = cleanFeed({ lang: 'english', days: [{ date: '2026-12-21', classes: [{ key: 'k'.repeat(99), start: '09:00', call: 'must' }, { key: '2026-12-21|a', name: '<b>DB</b>', start: '9am', call: 'must' }, { key: '2026-12-21|b', start: '10:00', call: 'skip', mark: 'nope' }] }], trips: [{ from: 'bad', to: 'x' }] })!;
    expect(f.days[0]!.classes).toEqual([{ key: '2026-12-21|b', name: 'Class', start: '10:00', call: 'skip' }]);
    expect(f.trips).toEqual([]);
    expect(cleanPrefs({ morning: '25:00', tripDays: 99, tz: 'Asia/Kolkata;rm' })).toMatchObject({ morning: '07:30', tripDays: 2, tz: 'Asia/Kolkata' });
  });
});

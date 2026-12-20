// Bunty's background worker (ADR 0051, 0052). Kept tiny on purpose: it holds a short list of
// reminders (morning classes, evening marking, trips) in chrome.storage and lets Chrome wake it
// at each one (chrome.alarms). Between alarms Chrome unloads it, so it uses no memory while you
// browse. No network, no tabs read.

importScripts('timing.js');
const { timeOf, titleOf, settings } = globalThis.BuntyTiming;

async function schedule() {
  const { feed = [], pausedUntil = 0 } = await chrome.storage.local.get(['feed', 'pausedUntil']);
  const s = await settings();
  await chrome.alarms.clearAll();
  const now = Date.now();
  for (const item of feed) {
    const when = timeOf(item, s);
    if (when > now && when > pausedUntil) chrome.alarms.create(item.id, { when });
  }
  // Until the student picks when the plan comes, a "?" on Bunty's icon asks them to.
  chrome.action.setBadgeText({ text: s.planAt ? '' : '?' });
  chrome.action.setBadgeBackgroundColor({ color: '#ff6a2b' });
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type === 'feed' && sender.tab) {
    chrome.storage.local.set({ feed: msg.feed, origin: msg.origin, updated: Date.now() }).then(schedule);
  }
  if (msg?.type === 'reschedule') schedule();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  const { feed = [], pausedUntil = 0 } = await chrome.storage.local.get(['feed', 'pausedUntil']);
  if (Date.now() < pausedUntil) return;
  const item = feed.find((x) => x.id === alarm.name);
  if (!item) return;
  const s = await settings();
  chrome.notifications.create(item.id, {
    type: 'basic',
    iconUrl: 'icons/icon-192.png',
    title: titleOf(item, s),
    message: item.body,
    contextMessage: 'Bunty · KYA KARU',
    buttons: [{ title: 'More details →' }],
    priority: 1,
  });
});

async function open(id) {
  const { feed = [], origin } = await chrome.storage.local.get(['feed', 'origin']);
  const item = feed.find((x) => x.id === id);
  if (origin) chrome.tabs.create({ url: origin + (item?.path ?? '/attendance') });
  chrome.notifications.clear(id);
}
chrome.notifications.onClicked.addListener(open);
chrome.notifications.onButtonClicked.addListener((id) => open(id));

chrome.runtime.onInstalled.addListener(schedule);
chrome.runtime.onStartup.addListener(schedule);

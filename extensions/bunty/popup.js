const $ = (id) => document.getElementById(id);
const { timeOf, titleOf, settings } = globalThis.BuntyTiming;
const when = (ms) => new Date(ms).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

async function render() {
  const { feed = [], origin, updated, pausedUntil = 0 } = await chrome.storage.local.get(['feed', 'origin', 'updated', 'pausedUntil']);
  const s = await settings();
  $('morning').value = s.morning;
  $('night').value = s.night;
  $('beforeMins').value = String(s.beforeMins);
  // Not picked yet: the question stands out. Picked: the choice is lit and its time shows.
  $('when').classList.toggle('asking', !s.planAt);
  for (const b of document.querySelectorAll('[data-at]')) b.setAttribute('aria-checked', String(b.dataset.at === s.planAt));
  for (const l of document.querySelectorAll('[data-for]')) l.hidden = l.dataset.for !== (s.planAt ?? 'morning');
  const now = Date.now();
  const paused = pausedUntil > now;
  $('status').textContent = !updated
    ? 'Open KYA KARU once in this browser, and Bunty picks up your reminders.'
    : paused
      ? `Quiet until ${when(pausedUntil)}.`
      : `Synced ${Math.max(1, Math.round((now - updated) / 60000))} min ago. Opening KYA KARU keeps it fresh.`;
  const next = feed
    .map((x) => ({ x, t: timeOf(x, s) }))
    .filter((e) => e.t > now)
    .sort((a, b) => a.t - b.t)
    .slice(0, 4)
    .map((e) => e.x);
  $('next').replaceChildren(
    ...(next.length
      ? next.map((x) => {
          const li = document.createElement('li');
          if (x.id.startsWith('trip@')) li.className = 'urgent';
          const b = document.createElement('b');
          b.textContent = titleOf(x, s);
          const s = document.createElement('span');
          const sub = document.createElement('span');
          sub.textContent = `${when(timeOf(x, s))} · ${x.body}`;
          li.append(b, sub);
          return li;
        })
      : [Object.assign(document.createElement('li'), { textContent: 'Nothing in the next 7 days.' })]),
  );
  $('resume').hidden = !paused;
  $('pause1').hidden = paused;
  $('pauseDay').hidden = paused;
  $('open').onclick = () => chrome.tabs.create({ url: (origin ?? 'http://localhost:3000') + '/attendance' });
}

async function pause(until) {
  await chrome.storage.local.set({ pausedUntil: until });
  await chrome.runtime.sendMessage({ type: 'reschedule' });
  render();
}
$('pause1').onclick = () => pause(Date.now() + 3600000);
$('pauseDay').onclick = () => {
  const end = new Date();
  end.setHours(23, 59, 59, 0);
  pause(end.getTime());
};
$('resume').onclick = () => pause(0);
async function save(patch) {
  await chrome.storage.local.set(patch);
  await chrome.runtime.sendMessage({ type: 'reschedule' });
  render();
}
for (const b of document.querySelectorAll('[data-at]')) b.onclick = () => save({ planAt: b.dataset.at });
$('morning').onchange = (e) => save({ morning: e.target.value });
$('night').onchange = (e) => save({ night: e.target.value });
$('beforeMins').onchange = (e) => save({ beforeMins: Number(e.target.value) });
$('test').onclick = () =>
  chrome.notifications.create(`test-${Date.now()}`, {
    type: 'basic',
    iconUrl: 'icons/icon-192.png',
    title: 'Aaj ye classes zaroori ⏰',
    message: 'DBMS 9:00 AM · OS 10:50 AM · 2 skip kar sakta hai',
    contextMessage: 'Bunty · KYA KARU',
  });
render();

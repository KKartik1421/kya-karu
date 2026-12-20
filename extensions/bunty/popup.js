const $ = (id) => document.getElementById(id);
const timeOf = (item, morning) => {
  const [y, mo, da] = item.date.split('-').map(Number);
  const [h, mi] = (item.when === 'morning' ? morning : item.when).split(':').map(Number);
  return new Date(y, mo - 1, da, h, mi).getTime();
};
const when = (ms) => new Date(ms).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

async function render() {
  const { feed = [], origin, updated, pausedUntil = 0, morning = '07:30' } = await chrome.storage.local.get(['feed', 'origin', 'updated', 'pausedUntil', 'morning']);
  $('morning').value = morning;
  const now = Date.now();
  const paused = pausedUntil > now;
  $('status').textContent = !updated
    ? 'Open KYA KARU once in this browser, and Bunty picks up your reminders.'
    : paused
      ? `Quiet until ${when(pausedUntil)}.`
      : `Synced ${Math.max(1, Math.round((now - updated) / 60000))} min ago. Opening KYA KARU keeps it fresh.`;
  const next = feed.filter((x) => timeOf(x, morning) > now).slice(0, 4);
  $('next').replaceChildren(
    ...(next.length
      ? next.map((x) => {
          const li = document.createElement('li');
          if (x.id.startsWith('trip@')) li.className = 'urgent';
          const b = document.createElement('b');
          b.textContent = x.title;
          const s = document.createElement('span');
          s.textContent = `${when(timeOf(x, morning))} · ${x.body}`;
          li.append(b, s);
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
$('morning').onchange = async (e) => {
  await chrome.storage.local.set({ morning: e.target.value });
  await chrome.runtime.sendMessage({ type: 'reschedule' });
  render();
};
$('test').onclick = () =>
  chrome.notifications.create(`test-${Date.now()}`, {
    type: 'basic',
    iconUrl: 'icons/icon-192.png',
    title: 'Aaj ye classes zaroori ⏰',
    message: 'DBMS 9:00 AM · OS 10:50 AM · 2 skip kar sakta hai',
    contextMessage: 'Bunty · KYA KARU',
  });
render();

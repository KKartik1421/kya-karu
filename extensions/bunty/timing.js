// When each reminder goes off (shared by the worker and the popup). The day's plan can come the
// night before, at a morning time, or a set time before the first class (founder, 2026-12-20).
(() => {
  const DEFAULTS = { planAt: null, morning: '07:30', night: '21:30', beforeMins: 60 };
  const toMins = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
  const at = (date, mins, dayShift = 0) => {
    const [y, mo, da] = date.split('-').map(Number);
    return new Date(y, mo - 1, da + dayShift, Math.floor(mins / 60), mins % 60).getTime();
  };
  /** ms when an item fires, given the student's settings. */
  function timeOf(item, s) {
    if (item.when !== 'morning') return at(item.date, toMins(item.when));
    if (item.plan && s.planAt === 'night') return at(item.date, toMins(s.night), -1);
    if (item.plan && s.planAt === 'before' && item.first) return at(item.date, Math.max(5 * 60, toMins(item.first) - s.beforeMins));
    return at(item.date, toMins(s.morning));
  }
  /** The title to show: the night-before plan says "Kal", not "Aaj". */
  const titleOf = (item, s) => (item.plan && s.planAt === 'night' && item.nightTitle) || item.title;
  async function settings() {
    const got = await chrome.storage.local.get(Object.keys(DEFAULTS));
    return { ...DEFAULTS, ...got };
  }
  globalThis.BuntyTiming = { DEFAULTS, timeOf, titleOf, settings };
})();

// Runs only on the KYA KARU site (see manifest "matches"). Says hello so the app sends Bunty's
// reminder list, then passes each list to the background worker. Nothing else is read.
(() => {
  const version = chrome.runtime.getManifest().version;
  document.documentElement.dataset.buntyExt = version;
  window.postMessage({ source: 'kyakaru-ext', type: 'hello', version }, window.location.origin);
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== window.location.origin) return;
    const m = e.data;
    if (!m || m.source !== 'kyakaru-app' || m.type !== 'feed' || !Array.isArray(m.feed)) return;
    chrome.runtime.sendMessage({ type: 'feed', feed: m.feed.slice(0, 40), origin: window.location.origin }).catch(() => {});
  });
})();

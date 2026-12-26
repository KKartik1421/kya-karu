/**
 * The service worker (ADR 0032), served from the root so it controls the whole app.
 * Built once per deploy: the version changes every build, so phones pick up the new screens.
 * Strategy:
 *  - pages: network first (4 s on patchy Wi-Fi), else the saved copy, else /offline;
 *  - /_next/static and icons: saved forever once fetched (file names change when content does);
 *  - /api: never touched (photo reading and AI chat need the internet and say so);
 *  - Next's in-app page data (RSC): network only, so a failure falls back to a full page load from the cache.
 */
import { OFFLINE_FILES, offlinePages } from '@/lib/offline-pages';

export const dynamic = 'force-static';

const VERSION = `${Date.now().toString(36)}`;

function script(): string {
  return `/* KYA KARU service worker ${VERSION} */
const VERSION = ${JSON.stringify(VERSION)};
const PAGES = ${JSON.stringify(offlinePages())};
const FILES = ${JSON.stringify(OFFLINE_FILES)};
const PAGE_CACHE = 'kk-pages-' + VERSION;
const STATIC_CACHE = 'kk-static';
const ASSET_RE = /\\/_next\\/static\\/[^"'\\\\\\s)]+/g;

async function saveAssetsOf(html) {
  const cache = await caches.open(STATIC_CACHE);
  const urls = [...new Set(html.match(ASSET_RE) || [])];
  await Promise.all(urls.map(async (u) => {
    if (await cache.match(u)) return;
    try { const r = await fetch(u); if (r.ok) await cache.put(u, r); } catch (e) {}
  }));
}

async function precache() {
  const pages = await caches.open(PAGE_CACHE);
  const files = await caches.open(STATIC_CACHE);
  await Promise.all(FILES.map(async (u) => { try { const r = await fetch(u, { cache: 'reload' }); if (r.ok) await files.put(u, r); } catch (e) {} }));
  for (const p of PAGES) {
    try {
      const r = await fetch(p, { cache: 'reload' });
      if (!r.ok) continue;
      await pages.put(p, r.clone());
      await saveAssetsOf(await r.text());
    } catch (e) {}
  }
}

self.addEventListener('install', (e) => { e.waitUntil(precache().then(() => self.skipWaiting())); });

// Old builds' files go once no saved page uses them, so storage doesn't grow on cheap phones.
async function prune() {
  const pages = await caches.open(PAGE_CACHE);
  const used = new Set(FILES);
  for (const req of await pages.keys()) {
    const r = await pages.match(req);
    if (r) for (const u of (await r.text()).match(ASSET_RE) || []) used.add(u);
  }
  const files = await caches.open(STATIC_CACHE);
  for (const req of await files.keys()) {
    const p = new URL(req.url).pathname;
    if (p.startsWith('/_next/static/') && !used.has(p)) await files.delete(req);
  }
}

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('kk-pages-') && k !== PAGE_CACHE) await caches.delete(k);
    await self.clients.claim();
    await prune();
  })());
});

function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('slow')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (err) => { clearTimeout(t); reject(err); });
  });
}

async function page(req) {
  const url = new URL(req.url);
  const cache = await caches.open(PAGE_CACHE);
  const network = fetch(req).then(async (r) => {
    if (r.ok && r.type === 'basic') {
      await cache.put(url.pathname, r.clone());
      saveAssetsOf(await r.clone().text());
    }
    return r;
  });
  try {
    const r = await withTimeout(network, 4000);
    if (r.ok) return r;
    throw new Error('status ' + r.status);
  } catch (e) {
    const saved = (await cache.match(url.pathname)) || (await caches.match(url.pathname, { ignoreSearch: true }));
    if (saved) return saved;
    try { return await network; } catch (e2) {}
    return (await cache.match('/offline')) || new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain' } });
  }
}

async function forever(req) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) cache.put(req, r.clone());
  return r;
}

async function fresh(req) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  const update = fetch(req).then((r) => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => hit);
  return hit || update;
}

async function shareIn(req) {
  try {
    const form = await req.formData();
    const file = form.getAll('file').find((f) => f && typeof f !== 'string');
    const text = ['title', 'text', 'url'].map((k) => form.get(k)).filter((v) => typeof v === 'string' && v.trim()).join('\\n');
    await caches.delete('kk-shared');
    const c = await caches.open('kk-shared');
    if (file) await c.put('/shared-file', new Response(file, { headers: { 'content-type': file.type || 'application/octet-stream', 'x-name': encodeURIComponent(file.name || 'shared') } }));
    if (text) await c.put('/shared-text', new Response(text));
    return Response.redirect('/share?got=' + (file ? 'file' : text ? 'text' : 'none'), 303);
  } catch {
    return Response.redirect('/share?got=none', 303);
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // "Share to KYA KARU" (ADR 0034): keep the shared file, then open the share screen.
  if (req.method === 'POST' && url.origin === self.location.origin && url.pathname === '/share-target') return e.respondWith(shareIn(req));
  if (req.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return;
  if (req.headers.get('RSC') === '1' || url.searchParams.has('_rsc')) return;
  if (req.mode === 'navigate') return e.respondWith(page(req));
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/ocr/')) return e.respondWith(forever(req));
  if (FILES.includes(url.pathname)) return e.respondWith(fresh(req));
});

self.addEventListener('message', (e) => { if (e.data === 'refresh-offline') e.waitUntil(precache()); });

// Tapping a reminder opens (or focuses) KYA KARU on the right screen (ADR 0033).
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/attendance';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) if ('focus' in c) { await c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  })());
});
`;
}

export function GET(): Response {
  return new Response(script(), {
    headers: {
      'content-type': 'application/javascript; charset=utf-8',
      'cache-control': 'no-cache, no-store, must-revalidate',
    },
  });
}

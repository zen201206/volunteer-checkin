/* 義工報到系統 v2　網頁快取（Service Worker，範圍 /v2/）
 * - 報到頁面：優先抓網路上的最新版，網路不通（或 4 秒沒回應）才用手機裡存的那份。
 * - 只存網頁和掃描元件，不存名單、不存報到資料（v1.7 起名單只放在網頁記憶體）。
 * - iPhone 掃描元件、辨識核心、字型：存在手機上，之後直接用，沒網路也能掃。
 * - 後端（Google Apps Script）一律走網路，不快取。
 * 改了這個檔案或 index.html 之後，把 VERSION 改一下，手機會自動換新。
 */
const VERSION = 'vc2-2.5.1';
const PAGE = ['./', './index.html', './config.js'];
const LIBS = [
  './select.js',
  'https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/iife/ponyfill.js',
  'https://fastly.jsdelivr.net/npm/zxing-wasm@3.1.9/dist/reader/zxing_reader.wasm',
];
const CACHE_HOSTS = ['cdn.jsdelivr.net', 'fastly.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(PAGE);
    await Promise.all(LIBS.map(async (url) => {
      try {
        const res = await fetch(url, { mode: 'cors' });
        if (res.ok) await cache.put(url, res);
      } catch (e) { /* 第一次掃描時會再存 */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('vc2-') && k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 報到頁面本身：網路優先
  // config.js（後端網址）也走網路優先，改了網址手機馬上拿到新的
  if (url.origin === self.location.origin && /\/(config|select)\.js$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const res = await Promise.race([fetch(req), timeout(4000)]);
        if (res && res.ok) cache.put(url.pathname, res.clone());
        return res;
      } catch (e) {
        return (await cache.match(url.pathname)) || Response.error();
      }
    })());
    return;
  }
  if (req.mode === 'navigate' || (url.origin === self.location.origin && /\/(index\.html)?$/.test(url.pathname))) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const res = await Promise.race([fetch(req), timeout(4000)]);
        if (res && res.ok) cache.put('./index.html', res.clone());
        return res;
      } catch (e) {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  // 掃描元件、辨識核心、字型：手機裡有就直接用
  if (CACHE_HOSTS.indexOf(url.hostname) >= 0) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) cache.put(req.url, res.clone());
      return res;
    })());
  }
  // 其他（包含 script.google.com 後端）：不處理，照常走網路
});

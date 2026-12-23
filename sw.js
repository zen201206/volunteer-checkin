/* 舊版（v1）的網頁快取已停用：清掉舊快取並移除自己。新版的在 /v2/sw.js。 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('vc-')).map((k) => caches.delete(k)));
    await self.registration.unregister();
  })());
});

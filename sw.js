'use strict';

const CACHE_PREFIX = 'bruz-app-2-';
const CACHE_NAME = CACHE_PREFIX + 'v11';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './bruz-logo.svg',
  './bruz-logo.svg?v=1',
  './bruz-default-avatar.svg',
  './icon-192.png?v=8'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(APP_SHELL.map(async path => {
        try { await cache.add(path); } catch (error) {
          console.warn('[BRUZ SW] Shell asset skipped:', path, error);
        }
      }));
    } finally {
      await self.skipWaiting();
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    clients.forEach(client => client.postMessage({ type: 'BRUZ_SW_UPDATED', version: CACHE_NAME }));
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'BRUZ_SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.headers.has('range')) return;

  let url;
  try { url = new URL(request.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') return;

  const isNavigation = request.mode === 'navigate' ||
    (request.destination === 'document' && request.method === 'GET');

  if (isNavigation) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok && fresh.type === 'basic') {
          const cache = await caches.open(CACHE_NAME);
          await cache.put('./index.html', fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (_) {
        const cached = await caches.match('./index.html');
        return cached || new Response(
          '<!doctype html><html lang="uz"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BRUZ offline</title><body style="font:16px system-ui;padding:24px"><h2>BRUZ</h2><p>Internet aloqasi yo‘q. Internetni tekshirib, qayta urinib ko‘ring.</p></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    })());
    return;
  }

  const isAppShellAsset = APP_SHELL.some(path =>
    new URL(path, self.registration.scope).pathname === url.pathname
  );
  if (!isAppShellAsset) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (_) {
      return new Response('', {
        status: 503,
        statusText: 'BRUZ asset unavailable offline',
        headers: { 'Cache-Control': 'no-store' }
      });
    }
  })());
});

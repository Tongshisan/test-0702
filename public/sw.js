const CACHE_NAME = 'offgrid-v3';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
];

const TOOL_PATHS = [
  '/battery-bank',
  '/mppt-sizer',
  '/inverter-sizer',
  '/cable-checker',
  '/dcdc-sizer',
  '/panel-checker',
  '/loads',
  '/tool-hub',
  '/dashboard',
  '/live-dashboard',
  '/wire-guide',
  '/electrical-basics',
  '/electrical-deep-dive',
];

const CALCULATOR_PATHS = [
  '/battery-bank',
  '/mppt-sizer',
  '/inverter-sizer',
  '/cable-checker',
  '/dcdc-sizer',
  '/panel-checker',
  '/loads',
  '/wire-guide',
];

const WIRE_GUIDE_PATHS = [
  '/wire-guide',
  '/wire-guide/',
];

const WIRE_GUIDE_ASSETS = [
  '/wire-guide',
];

// ── Detect Readdy preview / dev mode — NEVER cache in dev/preview ──────────
const IS_READDY_PREVIEW =
  typeof self !== 'undefined' &&
  self.location &&
  (self.location.hostname === 'readdy.ai' ||
   self.location.hostname.includes('.readdy.ai') ||
   self.location.hostname === 'localhost' ||
   self.location.hostname === '127.0.0.1');

const IS_PRODUCTION =
  typeof self !== 'undefined' &&
  self.location &&
  self.location.hostname === 'www.diyoffgridadvisor.com';

function isSupabaseUrl(url) {
  return url.hostname.includes('supabase.co') ||
    url.hostname.includes('supabase.in');
}

function isStripeUrl(url) {
  return url.hostname.includes('stripe.com');
}

function isAuthUrl(url) {
  return isSupabaseUrl(url) &&
    (url.pathname.includes('/auth/v1/') || url.pathname.includes('/token'));
}

function shouldBypassCache(request) {
  const url = new URL(request.url);

  // Never cache Supabase API (auth + database + edge functions)
  if (isSupabaseUrl(url)) return true;

  // Never cache Stripe
  if (isStripeUrl(url)) return true;

  // Never cache non-GET
  if (request.method !== 'GET') return true;

  // Never cache in dev/preview
  if (IS_READDY_PREVIEW) return true;

  // Don't cache Vite chunks if they fail — let the app retry
  if (url.pathname.includes('/assets/') && url.pathname.endsWith('.js')) {
    return false; // handled below with special logic
  }

  return false;
}

function isCacheableResponse(response) {
  return response && response.ok && response.status >= 200 && response.status < 300 && response.status !== 206;
}

// ── Message handler: skip waiting on user command ────────────────────────────
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Install: DO NOT skipWaiting — let user decide via toast
self.addEventListener('install', (event) => {
  if (IS_READDY_PREVIEW) return;

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll([...STATIC_ASSETS, ...WIRE_GUIDE_ASSETS]))
      .catch(() => { /* silent */ })
  );
});

// Activate: clean old caches + claim clients + notify
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
      .then(() => {
        // Notify all clients that the SW has activated
        return self.clients.matchAll({ type: 'window' }).then((clients) => {
          clients.forEach((client) => {
            client.postMessage({ type: 'SW_ACTIVATED' });
          });
        });
      })
      .catch(() => { /* silent */ })
  );
});

// Fetch: always wrapped in try/catch — NO unhandled rejections
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Pass through immediately for anything we shouldn't cache
  if (shouldBypassCache(request)) {
    return;
  }

  const url = new URL(request.url);

  // Tool pages: stale-while-revalidate with safe error handling
  if (TOOL_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(path + '/'))) {
    event.respondWith(handleToolFetch(request));
    return;
  }

  // Calculators: cache-first with safe fallback
  if (CALCULATOR_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(path + '/'))) {
    event.respondWith(handleCalculatorFetch(request));
    return;
  }

  // Wire guide pages: stale-while-revalidate
  if (WIRE_GUIDE_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(path + '/'))) {
    event.respondWith(handleWireGuideFetch(request));
    return;
  }

  // Static assets: cache-first
  event.respondWith(handleStaticFetch(request));
});

async function handleToolFetch(request) {
  try {
    const cached = await caches.match(request);
    const fetchPromise = fetch(request)
      .then((networkResponse) => {
        if (isCacheableResponse(networkResponse)) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
        }
        return networkResponse;
      })
      .catch(() => cached);
    return cached || (await fetchPromise) || new Response('Offline', { status: 503 });
  } catch {
    return new Response('Offline', { status: 503 });
  }
}

async function handleCalculatorFetch(request) {
  try {
    const cached = await caches.match(request);
    if (cached) {
      fetch(request)
        .then((networkResponse) => {
          if (isCacheableResponse(networkResponse)) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          }
        })
        .catch(() => {});
      return cached;
    }
    const networkResponse = await fetch(request);
    if (isCacheableResponse(networkResponse)) {
      const clone = networkResponse.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
    }
    return networkResponse;
  } catch {
    return new Response('Offline — Calculator data not cached', { status: 503 });
  }
}

async function handleWireGuideFetch(request) {
  try {
    const cached = await caches.match(request);
    const fetchPromise = fetch(request)
      .then((networkResponse) => {
        if (isCacheableResponse(networkResponse)) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
        }
        return networkResponse;
      })
      .catch(() => cached);
    return cached || (await fetchPromise) || new Response('Offline', { status: 503 });
  } catch {
    return new Response('Offline', { status: 503 });
  }
}

async function handleStaticFetch(request) {
  try {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (isCacheableResponse(response)) {
      const clone = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
    }
    return response;
  } catch {
    return new Response('Offline', { status: 503 });
  }
}

// Background sync
self.addEventListener('sync', (event) => {
  if (event.tag === 'offline-form-sync') {
    event.waitUntil(syncOfflineForms().catch(() => { /* silent */ }));
  }
});

async function syncOfflineForms() {
  try {
    const { syncAllPending } = await import('/src/lib/offlineStore.ts');
    const result = await syncAllPending();
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach((client) => {
      client.postMessage({
        type: 'SYNC_COMPLETE',
        success: result.success,
        failed: result.failed,
      });
    });
  } catch (err) {
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach((client) => {
      client.postMessage({ type: 'SYNC_ERROR', error: String(err) });
    });
  }
}

// Push notifications
self.addEventListener('push', (event) => {
  try {
    const data = event.data?.json() ?? {};
    const title = data.title ?? 'Off-Grid Advisor';
    const options = {
      body: data.body ?? 'You have a new notification',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag ?? 'default',
      data: data.url ?? '/',
      actions: data.actions ?? [],
    };
    event.waitUntil(self.registration.showNotification(title, options));
  } catch {
    // Silently ignore malformed push data
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data ?? '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clients) => {
      const client = clients.find((c) => c.url === url);
      if (client) return client.focus();
      return self.clients.openWindow(url);
    }).catch(() => { /* silent */ })
  );
});
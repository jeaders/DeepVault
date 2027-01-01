/*
 * DeepVault — Service Worker
 * Strategia: app shell offline + cache delle risposte JSON delle API di
 * Internet Archive (metadati/ricerche) e stale-while-revalidate per i font.
 */
const VERSION = "v1";
const SHELL_CACHE = `deepvault-shell-${VERSION}`;
const RUNTIME_CACHE = `deepvault-runtime-${VERSION}`;

const SHELL_URL = new URL("./index.html", self.location).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll([SHELL_URL]))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isArchiveHost(url) {
  return url.hostname === "archive.org" || url.hostname.endsWith(".archive.org");
}

/** Mette in cache la risposta se è una GET JSON riuscita. */
async function cacheJsonResponse(request, response) {
  const contentType = response.headers.get("content-type") || "";
  if (!response.ok || !contentType.includes("json")) return;
  try {
    const cache = await caches.open(RUNTIME_CACHE);
    await cache.put(request, response.clone());
  } catch {
    /* quota di storage esaurita o risposta non memorizzabile: ignora */
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Navigazione: network-first con fallback all'app shell in cache (offline).
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches
            .open(SHELL_CACHE)
            .then((cache) => cache.put(SHELL_URL, copy))
            .catch(() => {});
          return response;
        })
        .catch(() => caches.match(SHELL_URL).then((cached) => cached || Response.error())),
    );
    return;
  }

  // API di Internet Archive: network-first, con cache delle sole risposte JSON.
  if (isArchiveHost(url)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          cacheJsonResponse(request, response);
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || Response.error())),
    );
    return;
  }

  // Risorse cross-origin (es. font Google): stale-while-revalidate.
  if (url.origin !== self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches
                .open(RUNTIME_CACHE)
                .then((cache) => cache.put(request, copy))
                .catch(() => {});
            }
            return response;
          })
          .catch(() => cached || Response.error());
        return cached || network;
      }),
    );
  }
});

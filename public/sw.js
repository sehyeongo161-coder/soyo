const CACHE_NAME = "soyo-pwa-v14";
// 하위 경로(/soyo/)에 배포돼도 동작하도록 서비스 워커 스코프를 기준 경로로 사용한다.
const BASE = self.registration.scope;
const BASE_PATH = new URL(BASE).pathname;
// 빌드할 때 scripts/patch-html-base.cjs가 index.html이 부르는 앱 번들 경로를 채운다.
const APP_BUNDLES = [];
const PRECACHE = [
  // 새 번들과 짝이 맞도록 첫 화면은 브라우저 임시 저장본을 쓰지 않고 새로 받는다.
  new Request(BASE, { cache: "reload" }),
  ...APP_BUNDLES.map((path) => BASE + path),
  BASE + "manifest.json?v=6",
  BASE + "favicon.ico?v=map-1",
  BASE + "icons/icon-192.png?v=5",
  BASE + "icons/icon-512.png?v=5",
  BASE + "icons/maskable.png?v=5",
  BASE + "icons/apple-touch-icon.png?v=5",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    // 하나를 받지 못해도 나머지는 저장한다.
    caches
      .open(CACHE_NAME)
      .then((cache) => Promise.allSettled(PRECACHE.map((item) => cache.add(item))))
      .catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith("soyo-pwa-") && key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith(BASE_PATH + "api/")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(BASE, copy)).catch(() => {}));
          }
          return response;
        })
        .catch(() => caches.match(BASE).then((cached) => cached || Response.error())),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (
          response.ok &&
          (url.pathname.startsWith(BASE_PATH + "_expo/") ||
            url.pathname.startsWith(BASE_PATH + "assets/") ||
            url.pathname.startsWith(BASE_PATH + "icons/"))
        ) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {}));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || Response.error())),
  );
});

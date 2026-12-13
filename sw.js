const CACHE_NAME = "amar-diary-v10";
const ASSETS = [
  "./",
  "./index.html",
  "./login.html",
  "./css/style.css",
  "./js/firebase-config.js",
  "./js/auth.js",
  "./js/notes.js",
  "./assets/alarm.mp3",
  "./assets/icon-512.png"
];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
});

self.addEventListener("fetch", (e) => {
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});

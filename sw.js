const CACHE = "getfit-meals-v3";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/app.css",
  "./js/app.js",
  "./js/data.js",
  "./js/store.js",
  "./js/nutrition.js",
  "./js/planner.js",
  "./js/shopping.js",
  "./js/weight.js",
  "./js/schedule.js",
  "./js/pwa.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-180.png",
  "./icons/icon-maskable-512.png",
  "./vendor/ionic/ionic.esm.js",
  "./vendor/ionic/css/ionic.bundle.css",
];

async function cacheFiles(cache, files) {
  const size = 16;
  for (let index = 0; index < files.length; index += size) {
    const batch = files.slice(index, index + size);
    await Promise.all(
      batch.map((file) =>
        cache.add(file).catch(() => {
          // Skip a missing file so one bad path cannot block install.
        })
      )
    );
  }
}

async function precache() {
  const cache = await caches.open(CACHE);
  await cacheFiles(cache, SHELL);
  try {
    const response = await fetch("./precache.json", { cache: "no-cache" });
    if (!response.ok) return;
    const files = await response.json();
    await cacheFiles(cache, files.filter((file) => !file.includes("/svg/")));
  } catch (error) {
    // The shell is enough for install. The rest is filled while the page is used.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith(".key") || url.pathname.startsWith("/certs/")) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      })
  );
});

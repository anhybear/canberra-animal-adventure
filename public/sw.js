const PREFIX = "canberra-animal-adventure-";
const CACHE = PREFIX + "v5";
const scope = self.registration.scope;
const index = new URL("index.html", scope).href;

// A failed update must leave the previous playable HTML and its bundle intact.
async function cachePage(cache, response) {
  const html = await response.clone().text();
  const files = [...html.matchAll(/(?:src|href)="([^"]+\.(?:css|js))"/g)].map((match) => new URL(match[1], scope).href);
  if (!files.some((file) => file.endsWith(".js"))) throw new Error("Missing game bundle");
  const missing = [];
  for (const url of files) {
    if (!await cache.match(url, { ignoreVary: true })) missing.push(url);
  }
  if (missing.length) await cache.addAll(missing);
  await cache.put(index, response.clone());
}

// Cache the current Vite bundle together with its HTML, including on a first visit.
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const response = await fetch(index, { cache: "reload" });
    if (!response.ok) throw new Error("Could not download game");
    await cache.addAll(["manifest.webmanifest", "icon.svg", "icon-512.png", "fonts/lilita.woff2", "fonts/fredoka.woff2",
      "postcards/canberra.webp", "postcards/sydney.webp", "postcards/snowy.webp", "postcards/outback.webp"]
      .map((file) => new Request(new URL(file, scope), { cache: "reload" })));
    await cachePage(cache, response);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const navigation = request.mode === "navigate";
    if (!navigation) {
      // Precache and module requests can send different Origin headers for the same static file.
      const cached = await cache.match(request, { ignoreVary: true });
      if (cached) return cached;
    }
    try {
      const response = await fetch(request);
      if (response.ok && navigation) await cachePage(cache, response);
      else if (response.ok) await cache.put(request, response.clone()).catch(() => {});
      if (response.ok || !navigation) return response;
    } catch {
      // An offline launch uses the most recent good index and its hashed bundle.
    }
    return (await cache.match(navigation ? index : request, { ignoreVary: true })) || Response.error();
  })());
});

// Önce internet, olmazsa kopya: güncelleme kendiliğinden gelir, uygulama çevrimdışı da açılır.
const KUTU = "kalori-1";
const DOSYALAR = ["./", "style.css", "manifest.webmanifest", "surum.json", "icons/180.png", "icons/192.png",
  "js/app.js", "js/hesap.js", "js/depo.js", "js/yapayzeka.js", "js/yedek.js"];
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(KUTU).then((c) => c.addAll(DOSYALAR))); });
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("kalori-") && k !== KUTU) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const kutu = await caches.open(KUTU);
    try {
      const c = await fetch(e.request.url, { cache: "no-cache" });
      if (c.ok) await kutu.put(u.origin + u.pathname, c.clone());
      return c;
    } catch (h) {
      const k = await kutu.match(u.origin + u.pathname);
      if (k) return k;
      throw h;
    }
  })());
});

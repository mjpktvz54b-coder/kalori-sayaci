// Telefondaki kayıtlar (IndexedDB) ve ayarlar (localStorage).
let vt;
function ac() {
  return vt ??= new Promise((ok, no) => {
    const r = indexedDB.open("kalori-sayaci", 1);
    r.onupgradeneeded = () => { for (const s of ["ogunler", "favoriler"]) r.result.createObjectStore(s, { keyPath: "id" }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { vt = null; no(r.error); };
  });
}
async function islem(depo, kip, is) {
  const d = await ac();
  return new Promise((ok, no) => {
    const t = d.transaction(depo, kip);
    let sonuc;
    is(t.objectStore(depo), (v) => { sonuc = v; });
    t.oncomplete = () => ok(sonuc);
    t.onerror = t.onabort = () => no(t.error);
  });
}
export const hepsi = (depo) => islem(depo, "readonly", (s, ver) => { const r = s.getAll(); r.onsuccess = () => ver(r.result); });
export const canli = async (depo) => (await hepsi(depo)).filter((x) => !x.silindi);

const dinleyenler = new Set();
export const degisince = (f) => dinleyenler.add(f);
export const haberVer = () => dinleyenler.forEach((f) => f());

export async function yaz(depo, kayit) {
  const k = { ...kayit, guncel: Date.now() };
  await islem(depo, "readwrite", (s) => s.put(k));
  haberVer();
  return k;
}
export async function sil(depo, id) {
  await islem(depo, "readwrite", (s) => s.put({ id, silindi: true, guncel: Date.now() }));
  haberVer();
}
// Yedekten gelenler: arada telefonda değişen kaydın üstüne yazmaz.
export const yedektenYaz = (depo, kayitlar) => islem(depo, "readwrite", (s) => {
  for (const k of kayitlar) {
    const r = s.get(k.id);
    r.onsuccess = () => { if (!r.result || (k.guncel || 0) > (r.result.guncel || 0)) s.put(k); };
  }
});

export const ayar = {
  al(ad, yok = null) { try { const v = localStorage.getItem("ks." + ad); return v === null ? yok : JSON.parse(v); } catch { return yok; } },
  koy(ad, v) { if (v === null || v === "") localStorage.removeItem("ks." + ad); else localStorage.setItem("ks." + ad, JSON.stringify(v)); },
};
export const hedefler = () => ({ kcal: 0, p: 0, k: 0, y: 0, guncel: 0, ...ayar.al("hedef", {}) });

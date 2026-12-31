// Kayıtları kullanıcının gizli GitHub reposuyla iki yönlü eşitler.
// API anahtarı ve fotoğraflar yedeğe girmez. Repo herkese açıksa yazmayı reddeder.
import { ayar, hepsi, yedektenYaz, hedefler } from "./depo.js";
import { birlestir, resimsiz, sirala } from "./hesap.js";

const DOSYA = "kalori-yedek.json";
export const varsayilanRepo = () => location.hostname.endsWith(".github.io") ? `${location.hostname.split(".")[0]}/kalori-yedek` : "";
export const repo = () => ayar.al("repo") || varsayilanRepo();
export const acik = () => !!(ayar.al("jeton") && repo());

async function gh(yol, secenek = {}) {
  let c;
  try {
    c = await fetch(`https://api.github.com/repos/${repo()}${yol}`, { cache: "no-store", ...secenek,
      headers: { authorization: `Bearer ${ayar.al("jeton")}`, accept: "application/vnd.github+json", ...secenek.headers } });
  } catch { throw new Error("GitHub'a ulaşılamadı. Bağlantı gelince yeniden denenecek."); }
  if (c.status === 401) throw new Error("GitHub anahtarı geçersiz ya da süresi dolmuş.");
  return c;
}
const b64Yap = (s) => { let r = ""; for (const b of new TextEncoder().encode(s)) r += String.fromCharCode(b); return btoa(r); };
const b64Coz = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

async function uzaktakiniAl() {
  const c = await gh(`/contents/${DOSYA}`);
  if (c.status === 404) return { sha: undefined, metin: null };
  if (!c.ok) throw new Error(`Yedek okunamadı (${c.status}).`);
  const j = await c.json();
  if (j.content) return { sha: j.sha, metin: b64Coz(j.content) };
  const ham = await gh(`/contents/${DOSYA}`, { headers: { accept: "application/vnd.github.raw+json" } }); // 1 MB üstü
  if (!ham.ok) throw new Error(`Yedek okunamadı (${ham.status}).`);
  return { sha: j.sha, metin: await ham.text() };
}

export async function paketle() {
  const [o, f] = await Promise.all([hepsi("ogunler"), hepsi("favoriler")]);
  return { surum: 1, hedef: hedefler(), ogunler: sirala(o.map(resimsiz)), favoriler: sirala(f.map(resimsiz)) };
}
export async function iceAl(v) {
  if (v?.surum !== 1 || !Array.isArray(v.ogunler) || !Array.isArray(v.favoriler)) throw new Error("Bu dosya kalori sayacı yedeği değil.");
  for (const d of ["ogunler", "favoriler"]) {
    const eldeki = new Map((await hepsi(d)).map((x) => [x.id, x.guncel || 0]));
    const gelen = v[d].filter((x) => x?.id && (x.silindi || d === "favoriler" || Number.isFinite(x.zaman)) && (x.silindi || Array.isArray(x.kalemler)));
    await yedektenYaz(d, birlestir(await hepsi(d), gelen).filter((x) => (x.guncel || 0) > (eldeki.get(x.id) ?? -1)));
  }
  if ((v.hedef?.guncel || 0) > hedefler().guncel) ayar.koy("hedef", v.hedef);
}

async function birTur() {
  const m = await gh("");
  if (m.status === 404 || m.status === 403) throw new Error(`"${repo()}" açılamadı. Repo adını ve anahtarın iznini kontrol et.`);
  if (!m.ok) throw new Error(`GitHub hata verdi (${m.status}).`);
  if ((await m.json()).private !== true) throw new Error("Bu repo herkese açık. Yedek için gizli (Private) bir repo kullan.");
  for (let deneme = 0; deneme < 3; deneme++) {
    const { sha, metin } = await uzaktakiniAl();
    if (metin !== null) {
      let v;
      try { v = JSON.parse(metin); } catch { throw new Error("GitHub'daki yedek bozuk görünüyor; üstüne yazılmadı."); }
      await iceAl(v);
    }
    const yeni = JSON.stringify(await paketle());
    if (yeni === metin) return;
    const c = await gh(`/contents/${DOSYA}`, { method: "PUT", body: JSON.stringify({ message: "Yedek", content: b64Yap(yeni), sha }) });
    if (c.ok) return;
    if (c.status !== 409 && c.status !== 422) throw new Error(c.status === 403 || c.status === 404 ? "Anahtarın yazma izni yok (Contents: Read and write olmalı)." : `Yedek yazılamadı (${c.status}).`);
  }
  throw new Error("Yedek yazılamadı, biraz sonra yeniden denenecek.");
}

let suren = null, yine = false;
export function esitle() {
  if (!acik()) return Promise.resolve();
  if (suren) { yine = true; return suren; }
  suren = (async () => {
    try {
      do { yine = false; await birTur(); } while (yine);
      ayar.koy("yedekHata", null); ayar.koy("yedekZaman", Date.now());
    } catch (e) { ayar.koy("yedekHata", e.message); }
    finally { suren = null; }
  })();
  return suren;
}

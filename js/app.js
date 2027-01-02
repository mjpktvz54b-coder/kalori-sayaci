import * as H from "./hesap.js";
import { canli, yaz, sil, ayar, hedefler, degisince, haberVer } from "./depo.js";
import { tahminEt, fotoHazirla, anahtarDene, model } from "./yapayzeka.js";
import { esitle, acik, repo, varsayilanRepo, paketle, iceAl } from "./yedek.js";

// ---------- Küçük yardımcılar ----------
const SVG = new Set(["svg", "path", "circle", "rect", "line", "g", "text"]);
function h(ad, oz = {}, ...cocuk) {
  const e = SVG.has(ad) ? document.createElementNS("http://www.w3.org/2000/svg", ad) : document.createElement(ad);
  for (const [k, v] of Object.entries(oz)) {
    if (v === false || v == null) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "value") e.value = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...cocuk.flat(9).filter((c) => c != null && c !== false));
  return e;
}
const $ = (id) => document.getElementById(id);
const say = (n, b = 0) => H.yuvarla(n, b).toLocaleString("tr-TR", { maximumFractionDigits: b });
const tarih = (g, s) => H.gundenTarih(g).toLocaleDateString("tr-TR", s);
const saat = (t) => new Date(t).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
const bugun = () => H.gunAnahtari(Date.now());
const gunAdi = (g) => g === bugun() ? "Bugün" : g === H.gunKaydir(bugun(), -1) ? "Dün" : tarih(g, { day: "numeric", month: "long" });
const ozetAd = (o) => o.ad || o.kalemler.map((i) => i.ad).join(", ");
const ikon = (d) => h("svg", { viewBox: "0 0 24 24", class: "ikon", "aria-hidden": "true" }, h("path", { d }));
const I = {
  bugun: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z", gecmis: "M5 20v-7M12 20V5M19 20v-10",
  arti: "M12 5v14M5 12h14", yildiz: "m12 4 2.5 5.1 5.5.8-4 3.9.9 5.6-4.9-2.7-4.9 2.7.9-5.6-4-3.9 5.5-.8z",
  ayar: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4", geri: "m15 5-7 7 7 7", ileri: "m9 5 7 7-7 7",
  kapat: "M6 6l12 12M18 6 6 18", foto: "M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z",
  galeri: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4", yazi: "M5 7h14M5 12h14M5 17h8", el: "M4 20h4L19 9l-4-4L4 16z",
};
let mesajSure;
function mesaj(m, tikla) {
  const e = $("mesaj"); e.replaceChildren(tikla ? h("button", { onclick: tikla }, m) : m); e.hidden = false;
  clearTimeout(mesajSure); if (!tikla) mesajSure = setTimeout(() => { e.hidden = true; }, 3500);
}

// ---------- Pencere ----------
const pencere = $("pencere");
let kapaninca = null;
function ac(baslik, ...icerik) {
  const f = kapaninca; kapaninca = null; f?.();
  $("mesaj").hidden = true;
  pencere.replaceChildren(
    h("header", {}, h("h2", {}, baslik), h("button", { class: "yuvarlak", "aria-label": "Kapat", onclick: kapat }, ikon(I.kapat))),
    h("div", { class: "govde" }, ...icerik));
  if (!pencere.open) pencere.showModal();
  pencere.scrollTop = 0;
}
function kapat() { pencere.close(); }
pencere.addEventListener("close", () => { const f = kapaninca; kapaninca = null; f?.(); pencere.replaceChildren(); ciz(); });

// ---------- Menü ----------
let sayfa = "bugun", gun = bugun(), aralik = 7, sonGun = bugun();
const git = (s) => { sayfa = s; if (s === "bugun") gun = bugun(); ciz(); scrollTo(0, 0); };
function menuCiz() {
  const d = (s, ad) => h("button", { class: sayfa === s ? "secili" : "", "aria-current": sayfa === s ? "page" : null, onclick: () => git(s) },
    ikon(I[s]), h("span", {}, ad), s === "ayar" && acik() && ayar.al("yedekHata") && h("i", { class: "uyari-nokta", "aria-label": "Yedek hatası" }));
  $("menu").replaceChildren(d("bugun", "Bugün"), d("gecmis", "Geçmiş"),
    h("button", { class: "ekle", "aria-label": "Öğün ekle", onclick: ekleAc }, ikon(I.arti)), d("yildiz", "Favoriler"), d("ayar", "Ayarlar"));
}
let cizim = 0;
async function ciz() {
  const no = ++cizim;
  menuCiz();
  const e = await { bugun: bugunSayfasi, gecmis: gecmisSayfasi, yildiz: favoriSayfasi, ayar: ayarSayfasi }[sayfa]();
  if (no === cizim) $("ekran").replaceChildren(...e);
}

// ---------- Bugün ----------
function halka(yenen, hedef) {
  const c = 2 * Math.PI * 86, o = hedef ? Math.min(1, yenen / hedef) : 0, fark = hedef - yenen;
  return h("div", { class: "halka" },
    h("svg", { viewBox: "0 0 200 200", "aria-hidden": "true" }, h("circle", { cx: 100, cy: 100, r: 86, class: "iz" }),
      o > 0 && h("circle", { cx: 100, cy: 100, r: 86, class: "dolu", "stroke-dasharray": `${c * o} ${c}`, transform: "rotate(-90 100 100)" })),
    h("div", {}, h("strong", {}, say(yenen)), h("span", {}, "kcal"),
      h("small", {}, !hedef ? "Hedef girilmedi" : fark >= 0 ? `${say(fark)} kaldı` : `${say(-fark)} üstünde`)));
}
function makro(ad, sinif, v, hedef) {
  return h("div", { class: "makro " + sinif }, h("span", {}, ad), h("b", {}, say(v), h("small", {}, hedef ? ` / ${say(hedef)} g` : " g")),
    h("svg", { viewBox: "0 0 100 6", preserveAspectRatio: "none", "aria-hidden": "true" }, h("rect", { width: 100, height: 6, class: "iz" }),
      hedef > 0 && h("rect", { width: Math.min(100, (v / hedef) * 100), height: 6, class: "dolu" })));
}
const satir = (o, alt, tikla) => h("button", { class: "satir", onclick: tikla },
  o.kucuk ? h("img", { src: o.kucuk, alt: "" }) : h("span", { class: "harf", "aria-hidden": "true" }, ozetAd(o).slice(0, 1).toLocaleUpperCase("tr")),
  h("span", { class: "ad" }, h("b", {}, ozetAd(o)), h("small", {}, alt)), h("em", {}, say(H.toplam(o.kalemler).kcal)));

async function bugunSayfasi() {
  const o = (await canli("ogunler")).filter((x) => H.gunAnahtari(x.zaman) === gun).sort((a, b) => a.zaman - b.zaman);
  const t = H.ogunlerToplami(o), hd = hedefler();
  const hareket = H.gunHareketi(ayar.al("hareket", {}), gun), ek = hareket.reduce((a, x) => a + x.kcal, 0);
  const kay = (n) => () => { gun = H.gunKaydir(gun, n); ciz(); };
  return [
    h("header", { class: "gun" }, h("button", { class: "yuvarlak", "aria-label": "Önceki gün", onclick: kay(-1) }, ikon(I.geri)),
      h("div", {}, h("h1", {}, gunAdi(gun)), h("p", {}, tarih(gun, { weekday: "long", day: "numeric", month: "long" }))),
      h("button", { class: "yuvarlak", "aria-label": "Sonraki gün", disabled: gun >= bugun(), onclick: kay(1) }, ikon(I.ileri))),
    h("section", { class: "cam ozet" }, halka(t.kcal, hd.kcal ? hd.kcal + ek : 0),
      h("div", { class: "makrolar" }, makro("Protein", "p", t.p, hd.p), makro("Karbonhidrat", "k", t.k, hd.k), makro("Yağ", "y", t.y, hd.y))),
    hareket.length > 0 && h("section", { class: "cam liste" }, h("h2", {}, "Hareket", h("span", {}, `+${say(ek)} kcal`)),
      hareket.map((x) => h("div", { class: "hareket" }, h("span", {}, x.ad), h("b", {}, `${say(x.kcal)} kcal`),
        h("button", { class: "yuvarlak kucuk-dugme", "aria-label": `${x.ad} hareketini kaldır`, onclick: () => { ayar.koy("hareket", H.hareketSil(ayar.al("hareket", {}), gun, x.id)); ciz(); } }, ikon(I.kapat)))),
      hd.kcal > 0 && h("p", { class: "kucuk" }, `Bugünün hedefi hareketle birlikte ${say(hd.kcal + ek)} kcal.`)),
    !ayar.al("anahtar") && h("section", { class: "cam ipucu" }, h("p", {}, "Fotoğraftan tahmin için API anahtarını gir. Elle eklemek için anahtar gerekmez."), h("button", { class: "dugme", onclick: () => git("ayar") }, "Ayarlar'ı aç")),
    ...H.TURLER.map((tur) => [tur, o.filter((x) => x.tur === tur)]).filter(([, l]) => l.length).map(([tur, l]) =>
      h("section", { class: "cam liste" }, h("h2", {}, tur, h("span", {}, `${say(H.ogunlerToplami(l).kcal)} kcal`)), l.map((x) => satir(x, saat(x.zaman), () => ogunAc(x))))),
    !o.length && h("p", { class: "bos" }, "Bu güne kayıt yok. Alttaki + ile öğün ekle."),
  ].flat().filter(Boolean);
}

// ---------- Öğün ekleme ----------
// Başka bir güne bakarken eklenen öğün o güne yazılır.
const yeniZaman = () => { if (gun === bugun() || sayfa !== "bugun") return Date.now(); const d = H.gundenTarih(gun), s = new Date(); d.setHours(s.getHours(), s.getMinutes()); return +d; };
const kopya = (f, zaman) => ({ zaman, tur: H.turTahmini(zaman), ad: f.ad, kalemler: structuredClone(f.kalemler), kucuk: f.kucuk });

async function ekleAc() {
  const zaman = yeniZaman(), tur = H.turTahmini(zaman);
  const fav = (await canli("favoriler")).sort((a, b) => (b.tur === tur) - (a.tur === tur) || (b.sayac || 0) - (a.sayac || 0)).slice(0, 3);
  const dosya = (ad, i, kamera) => h("label", { class: "secenek" }, ikon(i), ad, h("input", { type: "file", accept: "image/*", capture: kamera && "environment",
    onchange: async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { anlatAc({ zaman, ...(await fotoHazirla(f)) }); } catch (x) { mesajPencere(x.message); }
    } }));
  ac("Ne yedin?",
    h("div", { class: "secenekler" }, dosya("Fotoğraf çek", I.foto, true), dosya("Galeriden seç", I.galeri),
      h("button", { class: "secenek", onclick: () => anlatAc({ zaman }) }, ikon(I.yazi), "Yazarak anlat"),
      h("button", { class: "secenek", onclick: () => duzenle({ zaman, tur, kalemler: [bosKalem()] }) }, ikon(I.el), "Elle gir")),
    fav.length > 0 && h("div", { class: "liste" }, h("h2", {}, "Favorilerinden"), fav.map((f) => satir(f, "Eklemek için dokun", () => favoridenEkle(f, zaman)))));
}
const mesajPencere = (m) => { pencere.querySelector(".hata")?.remove(); pencere.querySelector(".govde")?.prepend(h("p", { class: "hata", role: "alert" }, m)); pencere.scrollTop = 0; };
const bosKalem = () => ({ ad: "", porsiyon: "", gram: 0, kcal: 0, p: 0, k: 0, y: 0, emin: true });
async function favoridenEkle(f, zaman) {
  await yaz("ogunler", { id: crypto.randomUUID(), ...kopya(f, zaman) });
  await yaz("favoriler", { ...f, sayac: (f.sayac || 0) + 1 });
  if (pencere.open) kapat(); else ciz();
  mesaj(`${ozetAd(f)} eklendi.`);
}

function anlatAc(t) {
  const alan = h("textarea", { rows: t.foto ? 2 : 4, value: t.yazi || "", placeholder: t.foto ? "İstersen not ekle: 2 kişi paylaştık, az yağlı" : "2 lahmacun, 1 ayran, yarım porsiyon künefe", "aria-label": t.foto ? "Not" : "Yediklerin" });
  ac(t.foto ? "Fotoğraf hazır" : "Ne yedin?", t.foto && h("img", { class: "buyuk", src: t.foto, alt: "Seçtiğin fotoğraf" }), alan,
    h("button", { class: "dugme ana", onclick: () => {
      const yazi = alan.value.trim();
      if (!t.foto && !yazi) return alan.focus();
      hesapla({ ...t, yazi }, t.foto ? { not: yazi } : { metin: yazi }, () => anlatAc({ ...t, yazi }));
    } }, "Kaloriyi hesapla"));
  if (!t.foto) alan.focus();
}

async function hesapla(t, istek, geri) {
  const k = new AbortController();
  let zamanAsimi = false;
  ac("Hesaplanıyor", t.foto && h("img", { class: "buyuk bekle", src: t.foto, alt: "" }), h("p", { class: "bekleme", role: "status" }, h("i"), "Yiyecekler ve porsiyonlar tahmin ediliyor. Yarım dakika kadar sürebilir."));
  kapaninca = () => k.abort();
  const s = setTimeout(() => { zamanAsimi = true; k.abort(); }, 120000);
  try {
    const c = await tahminEt({ foto: t.foto, zaman: t.zaman, sinyal: k.signal, ...istek });
    if (k.signal.aborted) return;
    kapaninca = null;
    duzenle({ ...t, tur: t.turSecildi ? t.tur : c.tur || H.turTahmini(t.zaman), kalemler: c.kalemler, not: c.not });
  } catch (e) {
    if (k.signal.aborted && !zamanAsimi) return;
    kapaninca = null; geri();
    mesajPencere(zamanAsimi ? "Cevap çok uzun sürdü. Yeniden dene." : e.message);
  } finally { clearTimeout(s); }
}

// Yeni ya da kayıtlı öğünü (ve favoriyi) düzenleme ekranı.
function duzenle(t, favori = false) {
  const kalemler = t.kalemler.map((i) => ({ ...i }));
  const tplm = h("strong"), tplmAlt = h("span"), liste = h("div", { class: "kalemler" });
  const topla = () => { const x = H.toplam(kalemler); tplm.textContent = `${say(x.kcal)} kcal`; tplmAlt.textContent = `P ${say(x.p)} g   K ${say(x.k)} g   Y ${say(x.y)} g`; };
  const kalemCiz = (i) => {
    let taban = H.tabanAl(i);
    const kutular = {};
    const kutu = (a, ad) => {
      const g = kutular[a] = h("input", { inputmode: "decimal", value: i[a] ? String(i[a]).replace(".", ",") : "", placeholder: "0", onfocus: (e) => e.target.select(), oninput: () => {
        if (a === "gram") {
          Object.assign(i, H.olcekle(taban, g.value));
          for (const b of H.ALANLAR) kutular[b].value = i[b] ? String(i[b]).replace(".", ",") : "";
        } else { i[a] = H.sayi(g.value); taban = H.tabanAl(i); }
        topla();
      } });
      return h("label", {}, h("span", {}, ad), g);
    };
    const e = h("article", {}, h("div", { class: "ust" },
        h("input", { class: "adi", value: i.ad, placeholder: "Yiyecek adı", "aria-label": "Yiyecek adı", oninput: (x) => { i.ad = x.target.value; } }),
        h("button", { class: "yuvarlak ufak", "aria-label": "Kalemi çıkar", onclick: () => { kalemler.splice(kalemler.indexOf(i), 1); e.remove(); topla(); } }, ikon(I.kapat))),
      (i.porsiyon || !i.emin) && h("p", {}, i.porsiyon, !i.emin && h("mark", {}, "Emin değil, kontrol et")),
      h("div", { class: "kutular" }, kutu("gram", "Gram"), kutu("kcal", "Kcal"), kutu("p", "Protein"), kutu("k", "Karb."), kutu("y", "Yağ")));
    return e;
  };
  liste.append(...kalemler.map(kalemCiz));
  topla();

  let tur = t.tur, turSecildi = t.turSecildi;
  const turler = h("div", { class: "cipler", role: "group", "aria-label": "Öğün" });
  const turCiz = () => turler.replaceChildren(...H.TURLER.map((x) => h("button", { class: x === tur ? "secili" : "", "aria-pressed": String(x === tur), onclick: () => { tur = x; turSecildi = true; turCiz(); } }, x)));
  turCiz();
  const zaman = h("input", { type: "datetime-local", value: H.yerelZaman(t.zaman || Date.now()) });
  const ad = h("input", { value: t.ad || "", placeholder: "Adı (istersen)" });
  const fav = h("input", { type: "checkbox" });
  const not = h("textarea", { rows: 2, placeholder: "Pilav yarım tabaktı, salata yağsız", "aria-label": "Düzeltme notu" });
  const simdiki = () => ({ ...t, ad: ad.value.trim(), tur, turSecildi, zaman: favori ? t.zaman : +new Date(zaman.value) || t.zaman, kalemler });

  const kaydet = async () => {
    const dolu = kalemler.map((i) => ({ ...i, ad: i.ad.trim() })).filter((i) => i.ad || i.kcal);
    if (!dolu.length) return mesajPencere("En az bir yiyecek gir.");
    if (dolu.some((i) => !i.ad)) return mesajPencere("Adı boş kalan yiyecek var.");
    const s = simdiki();
    try {
      if (favori) await yaz("favoriler", { id: t.id, sayac: t.sayac || 0, ad: s.ad, tur, kalemler: dolu, kucuk: t.kucuk });
      else {
        const o = { id: t.id || crypto.randomUUID(), zaman: s.zaman, tur, ad: s.ad, kalemler: dolu, not: t.not || "", kucuk: t.kucuk };
        await yaz("ogunler", o);
        if (fav.checked) await favoriYap(o);
        if (sayfa === "bugun") gun = H.gunAnahtari(o.zaman);
      }
    } catch { return mesajPencere("Kaydedilemedi. Telefonda yer kalmamış olabilir."); }
    navigator.storage?.persist?.();
    kapat(); mesaj("Kaydedildi.");
  };
  ac(favori ? "Favoriyi düzenle" : t.id ? "Öğünü düzenle" : "Kontrol et ve kaydet",
    t.kucuk && h("img", { class: t.foto ? "buyuk kisa" : "kare", src: t.foto || t.kucuk, alt: "" }),
    h("div", { class: "toplam" }, tplm, tplmAlt), t.not && h("p", { class: "not" }, t.not),
    liste, h("button", { class: "dugme", onclick: () => { const i = bosKalem(); kalemler.push(i); const e = kalemCiz(i); liste.append(e); e.querySelector("input").focus(); } }, "Yiyecek ekle"),
    turler, h("label", { class: "alan" }, "Ad", ad), !favori && h("label", { class: "alan" }, "Zaman", zaman),
    !t.id && h("label", { class: "alan" }, "Favorilere de ekle", fav),
    !favori && !t.id && ayar.al("anahtar") && h("details", {}, h("summary", {}, "Not yazıp yeniden hesapla"), not, h("button", { class: "dugme", onclick: () => {
      const n = not.value.trim(); if (!n) return not.focus();
      const s = simdiki(); hesapla(s, { not: [t.foto && t.yazi, n].filter(Boolean).join(". "), metin: t.foto ? "" : t.yazi, onceki: kalemler.filter((i) => i.ad) }, () => duzenle(s));
    } }, "Yeniden hesapla")),
    h("div", { class: "alt" }, h("button", { class: "dugme ana", onclick: kaydet }, "Kaydet")));
}
const favoriYap = (o) => yaz("favoriler", { id: crypto.randomUUID(), ad: o.ad || "", tur: o.tur, kalemler: o.kalemler, kucuk: o.kucuk, sayac: 1 });

function ogunAc(o) {
  const t = H.toplam(o.kalemler);
  ac(o.tur, o.kucuk && h("img", { class: "kare", src: o.kucuk, alt: "" }),
    h("div", { class: "toplam" }, h("strong", {}, `${say(t.kcal)} kcal`), h("span", {}, `P ${say(t.p)} g   K ${say(t.k)} g   Y ${say(t.y)} g`)),
    h("ul", { class: "dokum" }, o.kalemler.map((i) => h("li", {}, h("span", {}, i.ad, i.gram > 0 && h("small", {}, `${say(i.gram)} g`)), h("b", {}, say(i.kcal))))),
    h("div", { class: "ikili" }, h("button", { class: "dugme", onclick: () => duzenle(o) }, "Düzenle"),
      h("button", { class: "dugme", onclick: async () => { await yaz("ogunler", { id: crypto.randomUUID(), ...kopya(o, Date.now()) }); gun = bugun(); kapat(); mesaj("Bugüne eklendi."); } }, "Bugün yine yedim"),
      h("button", { class: "dugme", onclick: async () => { await favoriYap(o); kapat(); mesaj("Favorilere eklendi."); } }, "Favorilere ekle"),
      h("button", { class: "dugme sil", onclick: async () => { if (confirm("Bu öğün silinsin mi?")) { await sil("ogunler", o.id); kapat(); } } }, "Sil")));
}

// ---------- Geçmiş ----------
function grafik(cubuk, hedef, aciklama) {
  const G = 340, Y = 170, alt = 22, ust = 16, en = Math.max(hedef, ...cubuk.map((c) => c.v), 1), adim = G / cubuk.length, w = Math.min(28, adim * 0.62);
  const y = (v) => ust + (Y - alt - ust) * (1 - v / en);
  return h("svg", { viewBox: `0 0 ${G} ${Y}`, class: "grafik", role: "img", "aria-label": aciklama },
    hedef > 0 && h("line", { x1: 0, x2: G, y1: y(hedef), y2: y(hedef), class: "hedef" }),
    cubuk.map((c, i) => { const x = adim * (i + 0.5); return h("g", {},
      c.v > 0 && h("rect", { x: x - w / 2, width: w, y: y(c.v), height: Y - alt - y(c.v), rx: Math.min(5, w / 3), class: "cubuk" }),
      c.v > 0 && cubuk.length <= 7 && h("text", { x, y: y(c.v) - 4 }, say(c.v)), c.ad && h("text", { x, y: Y - 6 }, c.ad)); }));
}
async function gecmisSayfasi() {
  const gunler = H.gunlereAyir(await canli("ogunler")), b = bugun(), hd = hedefler();
  let cubuk, icinde;
  if (aralik === 12) {
    const s = H.gundenTarih(b);
    const aylar = Array.from({ length: 12 }, (_, i) => H.gunAnahtari(new Date(s.getFullYear(), s.getMonth() - 11 + i, 1, 12)).slice(0, 7));
    icinde = [...gunler].filter(([g]) => g >= aylar[0] && g <= b);
    cubuk = aylar.map((a) => ({ ad: tarih(a + "-01", { month: "short" }).slice(0, 3), v: H.ortalama(icinde.filter(([g]) => g.startsWith(a)).map(([, t]) => t)).kcal }));
  } else {
    const l = Array.from({ length: aralik }, (_, i) => H.gunKaydir(b, i - aralik + 1));
    icinde = l.filter((g) => gunler.has(g)).map((g) => [g, gunler.get(g)]);
    cubuk = l.map((g, i) => ({ ad: aralik === 7 ? tarih(g, { weekday: "short" }) : (aralik - 1 - i) % 7 === 0 ? String(+g.slice(8)) : "", v: gunler.get(g)?.kcal || 0 }));
  }
  const o = H.ortalama(icinde.map(([, t]) => t));
  return [h("header", { class: "baslik" }, h("h1", {}, "Geçmiş")),
    h("div", { class: "cipler sekme", role: "group", "aria-label": "Aralık" }, [[7, "7 gün"], [30, "30 gün"], [12, "12 ay"]].map(([n, ad]) => h("button", { class: n === aralik ? "secili" : "", "aria-pressed": String(n === aralik), onclick: () => { aralik = n; ciz(); } }, ad))),
    h("section", { class: "cam" }, h("div", { class: "ort" }, h("strong", {}, say(o.kcal)), h("span", {}, "kcal, günlük ortalama")),
      grafik(cubuk, hd.kcal, `Günlük ortalama ${say(o.kcal)} kalori`),
      h("p", { class: "kucuk" }, o.gun ? `${o.gun} kayıtlı günün ortalaması.` : "Bu aralıkta kayıt yok.", o.gun > 0 && hd.kcal > 0 && ` Kesik çizgi hedefin: ${say(hd.kcal)} kcal.`),
      h("div", { class: "makrolar" }, makro("Protein", "p", o.p, hd.p), makro("Karbonhidrat", "k", o.k, hd.k), makro("Yağ", "y", o.y, hd.y))),
    icinde.length > 0 && h("section", { class: "cam liste" }, h("h2", {}, "Günler"), [...icinde].sort((x, y) => (x[0] < y[0] ? 1 : -1)).slice(0, 60).map(([g, t]) =>
      h("button", { class: "satir", onclick: () => { sayfa = "bugun"; gun = g; ciz(); scrollTo(0, 0); } }, h("span", { class: "ad" }, h("b", {}, gunAdi(g)), h("small", {}, `P ${say(t.p)}  K ${say(t.k)}  Y ${say(t.y)} g`)), h("em", {}, say(t.kcal)))))].filter(Boolean);
}

// ---------- Favoriler ----------
async function favoriSayfasi() {
  const l = (await canli("favoriler")).sort((a, b) => (b.sayac || 0) - (a.sayac || 0));
  const ara = h("input", { type: "search", placeholder: "Favorilerde ara", "aria-label": "Favorilerde ara", oninput: () => doldur() }), kutu = h("section", { class: "cam liste" });
  const doldur = () => { const q = ara.value.toLocaleLowerCase("tr"); kutu.replaceChildren(...l.filter((f) => (f.ad + ozetAd(f) + f.kalemler.map((i) => i.ad)).toLocaleLowerCase("tr").includes(q)).map((f) => satir(f, f.tur, () => favoriAc(f)))); };
  doldur();
  return [h("header", { class: "baslik" }, h("h1", {}, "Favoriler")), ...(l.length ? [ara, kutu] : [h("p", { class: "bos" }, "Sık yediğin bir öğüne dokunup \"Favorilere ekle\" de; burada tek dokunuşla eklersin.")])];
}
function favoriAc(f) {
  ac(ozetAd(f), h("div", { class: "toplam" }, h("strong", {}, `${say(H.toplam(f.kalemler).kcal)} kcal`)),
    h("button", { class: "dugme ana", onclick: () => { gun = bugun(); favoridenEkle(f, Date.now()); } }, "Bugüne ekle"),
    h("div", { class: "ikili" }, h("button", { class: "dugme", onclick: () => duzenle(f, true) }, "Düzenle"),
      h("button", { class: "dugme sil", onclick: async () => { if (confirm("Favorilerden çıkarılsın mı?")) { await sil("favoriler", f.id); kapat(); } } }, "Favorilerden çıkar")));
}

// ---------- Ayarlar ----------
let surum = "";
async function ayarSayfasi() {
  const hd = hedefler(), harcama = ayar.al("harcama", {}), ay = bugun().slice(0, 7), z = ayar.al("yedekZaman"), yh = ayar.al("yedekHata");
  const durum = h("p", { class: "kucuk", role: "status" });
  const gizli = (ad, yer) => h("input", { type: "password", autocomplete: "off", autocapitalize: "off", spellcheck: "false", value: ayar.al(ad, ""), placeholder: yer });
  const anahtar = gizli("anahtar", "sk-ant-..."), jeton = gizli("jeton", "github_pat_..."), depo = h("input", { autocapitalize: "off", autocorrect: "off", spellcheck: "false", value: ayar.al("repo", ""), placeholder: varsayilanRepo() || "kullanici/kalori-yedek" });
  const hedefKutu = Object.fromEntries(H.ALANLAR.map((a) => [a, h("input", { inputmode: "decimal", value: hd[a] || "", placeholder: "Yok" })]));
  const secim = h("select", { onchange: (e) => ayar.koy("model", e.target.value) }, Object.entries(H.MODELLER).map(([id, m]) => h("option", { value: id, selected: id === model() }, m.ad)));
  return [h("header", { class: "baslik" }, h("h1", {}, "Ayarlar")),
    h("section", { class: "cam form" }, h("h2", {}, "Günlük hedefler"),
      [["kcal", "Kalori (kcal)"], ["p", "Protein (g)"], ["k", "Karbonhidrat (g)"], ["y", "Yağ (g)"]].map(([a, ad]) => h("label", { class: "alan" }, ad, hedefKutu[a])),
      h("button", { class: "dugme", onclick: () => { ayar.koy("hedef", { ...Object.fromEntries(H.ALANLAR.map((a) => [a, H.sayi(hedefKutu[a].value)])), guncel: Date.now() }); haberVer(); mesaj("Hedefler kaydedildi."); } }, "Hedefleri kaydet")),
    h("section", { class: "cam form" }, h("h2", {}, "Yapay zekâ"), h("label", { class: "alan dik" }, "Anthropic API anahtarı", anahtar),
      h("button", { class: "dugme", onclick: async () => {
        const a = anahtar.value.trim(); ayar.koy("anahtar", a);
        if (!a) { durum.textContent = "Anahtar silindi."; return; }
        durum.textContent = "Deneniyor...";
        try { await anahtarDene(a); durum.textContent = "Anahtar çalışıyor."; } catch (e) { durum.textContent = e.message; }
      } }, "Kaydet ve dene"), durum, h("label", { class: "alan" }, "Model", secim),
      h("p", { class: "kucuk" }, `Bu ay yaklaşık ${(harcama[ay] || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} dolar harcandı. Kesin tutar Anthropic Console'da. Anahtar yalnızca bu telefonda durur, yedeğe girmez.`)),
    h("section", { class: "cam form" }, h("h2", {}, "Yedek"), h("label", { class: "alan dik" }, "Gizli repo", depo), h("label", { class: "alan dik" }, "GitHub anahtarı", jeton),
      h("button", { class: "dugme", onclick: async (e) => {
        ayar.koy("repo", depo.value.trim()); ayar.koy("jeton", jeton.value.trim()); ayar.koy("yedekHata", null);
        if (!acik()) { ayar.koy("yedekZaman", null); return ciz(); }
        e.target.disabled = true; e.target.textContent = "Yedekleniyor..."; await esitle(); ciz();
      } }, "Kaydet ve yedekle"),
      h("p", { class: yh && acik() ? "hata" : "kucuk" }, !acik() ? "Yedek kapalı. Uygulamayı ana ekrandan silersen kayıtların da gider." : yh || (z ? `Son yedek: ${new Date(z).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}. Fotoğraflar yedeğe girmez.` : "Henüz yedek alınmadı.")),
      h("div", { class: "ikili" }, h("button", { class: "dugme", onclick: dosyayaVer }, "Dosyaya kaydet"),
        h("label", { class: "dugme" }, "Dosyadan yükle", h("input", { type: "file", accept: "application/json,.json", onchange: async (e) => {
          try { await iceAl(JSON.parse(await e.target.files[0].text())); haberVer(); mesaj("Yedek yüklendi."); } catch (x) { mesaj(x instanceof SyntaxError ? "Bu dosya okunamadı." : x.message); }
        } })))),
    h("p", { class: "kucuk orta" }, "Tahminler yaklaşıktır, tıbbi tavsiye değildir.", h("br"), surum && `Sürüm ${surum}`)];
}
async function dosyayaVer() {
  const f = new File([JSON.stringify(await paketle())], `kalori-yedek-${bugun()}.json`, { type: "application/json" });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* vazgeçildi */ } return; }
  const a = h("a", { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- Açılış, eşitleme, güncelleme ----------
let bekleyen;
// Yazı yazılırken ekran yenilenip girilenleri silmesin.
const yenile = () => { if (!pencere.open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && sayfa !== "ayar") ciz(); else menuCiz(); };
const esitVeYenile = () => esitle().then(yenile);
degisince(() => { clearTimeout(bekleyen); bekleyen = setTimeout(esitVeYenile, 1500); });
async function surumBak() {
  try {
    const s = (await (await fetch("surum.json", { cache: "no-store" })).json()).surum;
    if (!surum) surum = s; else if (s !== surum) mesaj("Yeni sürüm hazır. Yenilemek için dokun.", () => location.reload());
  } catch { /* çevrimdışı */ }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  if (sonGun !== bugun()) { if (gun === sonGun) gun = bugun(); sonGun = bugun(); yenile(); }
  surumBak(); esitVeYenile();
});
addEventListener("online", esitVeYenile);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
// Bisiklet panelinden gelen sürüş enerjisi: kaydet, o güne geç, adresi temizle.
{
  const gelen = H.hareketOku(location.search);
  if (gelen) {
    ayar.koy("hareket", H.hareketEkle(ayar.al("hareket", {}), gelen));
    gun = gelen.gun;
    history.replaceState(null, "", location.pathname);
    setTimeout(() => mesaj(`${gelen.ad}: ${say(gelen.kcal)} kcal hareket eklendi.`), 300);
  }
}
ciz(); surumBak(); esitVeYenile();

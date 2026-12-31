// Saf hesaplar: tarayıcıya bağlı değildir, test/ altında sınanır.
export const TURLER = ["Kahvaltı", "Öğle", "Akşam", "Ara öğün"];
export const MODELLER = {
  "claude-opus-5-6": { ad: "Opus 5.6 (dikkatli)", girdi: 4, cikti: 20 },
  "claude-sonnet-5-6": { ad: "Sonnet 5.6 (ucuz)", girdi: 2, cikti: 10 },
};
export const ALANLAR = ["kcal", "p", "k", "y"];

const iki = (n) => String(n).padStart(2, "0");
export const gunAnahtari = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
};
export const gundenTarih = (g) => { const [y, a, d] = g.split("-").map(Number); return new Date(y, a - 1, d, 12); };
export const gunKaydir = (g, n) => { const d = gundenTarih(g); d.setDate(d.getDate() + n); return gunAnahtari(d); };
export const yerelZaman = (t) => { const d = new Date(t); return `${gunAnahtari(t)}T${iki(d.getHours())}:${iki(d.getMinutes())}`; };

export function turTahmini(t) {
  const s = new Date(t).getHours();
  if (s >= 5 && s < 11) return "Kahvaltı";
  if (s >= 11 && s < 16) return "Öğle";
  if (s >= 18 && s < 23) return "Akşam";
  return "Ara öğün";
}

// "12,5" de "12.5" de geçerli; geçersiz ve eksi değerler 0 olur.
export function sayi(v) {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").trim().replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
export const yuvarla = (n, b = 0) => { const c = 10 ** b; return Math.round(n * c) / c; };

export function toplam(kalemler) {
  const t = { kcal: 0, p: 0, k: 0, y: 0 };
  for (const i of kalemler) for (const a of ALANLAR) t[a] += sayi(i[a]);
  return t;
}
export const ogunlerToplami = (ogunler) => toplam(ogunler.flatMap((o) => o.kalemler));

// Gramaj değişince değerler, son elle girilen/tahmin edilen tabana göre ölçeklenir.
export const tabanAl = (i) => ({ gram: i.gram, kcal: i.kcal, p: i.p, k: i.k, y: i.y });
export function olcekle(taban, gram) {
  const g = sayi(gram);
  if (!taban.gram) return { ...taban, gram: g };
  const o = g / taban.gram;
  return { gram: g, kcal: yuvarla(taban.kcal * o), p: yuvarla(taban.p * o, 1), k: yuvarla(taban.k * o, 1), y: yuvarla(taban.y * o, 1) };
}

export function gunlereAyir(ogunler) {
  const m = new Map();
  for (const o of ogunler) { const g = gunAnahtari(o.zaman); if (!m.has(g)) m.set(g, []); m.get(g).push(o); }
  return new Map([...m].map(([g, l]) => [g, ogunlerToplami(l)]));
}
// Ortalama yalnızca kayıt girilen günlere bölünür; boş gün ortalamayı düşürmez.
export function ortalama(toplamlar) {
  const t = toplam(toplamlar), n = toplamlar.length;
  if (n) for (const a of ALANLAR) t[a] /= n;
  return { ...t, gun: n };
}

export function maliyet(model, usage) {
  const f = MODELLER[model];
  if (!f || !usage) return 0;
  const girdi = (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0);
  return (girdi * f.girdi + (usage.output_tokens || 0) * f.cikti) / 1e6;
}

export function cevabiDuzelt(v) {
  const kalemler = (Array.isArray(v?.kalemler) ? v.kalemler : []).filter((i) => i && String(i.ad || "").trim()).map((i) => ({
    ad: String(i.ad).trim().slice(0, 80), porsiyon: String(i.porsiyon || "").slice(0, 120),
    gram: yuvarla(sayi(i.gram)), kcal: yuvarla(sayi(i.kcal)),
    p: yuvarla(sayi(i.protein), 1), k: yuvarla(sayi(i.karbonhidrat), 1), y: yuvarla(sayi(i.yag), 1),
    emin: i.guven !== "dusuk",
  }));
  return { kalemler, not: String(v?.not || "").slice(0, 400), tur: TURLER.includes(v?.ogun) ? v.ogun : null };
}

// İki kayıt listesini birleştirir: aynı kaydın en son değişeni kazanır.
// Silinenler "silindi" izi olarak kalır, yoksa eski yedek onları geri getirirdi.
// Küçük resimler yedeğe girmez; yedekten gelen kayıt telefondaki resmi silmez.
export function birlestir(a = [], b = []) {
  const m = new Map(a.map((x) => [x.id, x]));
  for (const y of b) {
    const x = m.get(y.id);
    if (!x) { m.set(y.id, y); continue; }
    const kazanan = (y.guncel || 0) > (x.guncel || 0) ? y : x;
    const resim = kazanan.kucuk || x.kucuk || y.kucuk;
    m.set(y.id, resim && !kazanan.silindi ? { ...kazanan, kucuk: resim } : kazanan);
  }
  return [...m.values()];
}
export const resimsiz = ({ kucuk, ...o }) => o;
export const sirala = (l) => [...l].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

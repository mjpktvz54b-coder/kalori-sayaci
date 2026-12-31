// Fotoğrafı ya da yazıyı Claude'a gönderir, yapılandırılmış tahmin alır.
import { ayar } from "./depo.js";
import { MODELLER, cevabiDuzelt, maliyet, gunAnahtari } from "./hesap.js";

const ADRES = "https://api.anthropic.com/v1/";
export const model = () => { const m = ayar.al("model"); return MODELLER[m] ? m : "claude-opus-5-6"; };
const basliklar = (anahtar) => ({
  "x-api-key": anahtar, "anthropic-version": "2026-10-21",
  "anthropic-dangerous-direct-browser-access": "true", "content-type": "application/json",
});

const YONERGE = `Sen porsiyon tahmininde deneyimli bir diyetisyensin. Kullanıcının yediği öğünü yiyecek yiyecek ayırıp gramını, kalorisini ve makrolarını tahmin ediyorsun.
- Bütün metinler Türkçe olsun. Türk mutfağını iyi tanı: yemeği bildiğimiz adıyla yaz (mercimek çorbası, adana kebap, pilav, cacık).
- Porsiyonu tabak, çatal, bardak ve ekmek gibi boyutu bilinen nesnelere göre ölç. Pişirme yağını, sosu ve içeceği unutma.
- Değerler fotoğraftaki ya da anlatılan toplam miktar içindir, 100 gram için değil.
- Kullanıcı miktar veya not verdiyse onu esas al.
- Tabağın yanında yenmeyecek eşyaları ve başkasının tabağını sayma.
- "porsiyon" kısa ve günlük dilde olsun: "1 kepçe", "yarım ekmek". Göremediğin ya da emin olmadığın kalemde "guven" değerini dusuk yap.
- "not" alanına en fazla iki kısa cümleyle en önemli varsayımını yaz. Yiyecek yoksa "kalemler" boş kalsın, "not" alanında nedenini söyle.`;

const nesne = (properties) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const SEMA = nesne({
  kalemler: { type: "array", items: nesne({
    ad: { type: "string" }, porsiyon: { type: "string" }, gram: { type: "number" }, kcal: { type: "number" },
    protein: { type: "number" }, karbonhidrat: { type: "number" }, yag: { type: "number" },
    guven: { type: "string", enum: ["yuksek", "orta", "dusuk"] },
  }) },
  ogun: { type: "string", enum: ["Kahvaltı", "Öğle", "Akşam", "Ara öğün"] },
  not: { type: "string" },
});

async function hata(cevap) {
  let ayrinti = "";
  try { ayrinti = (await cevap.json()).error?.message || ""; } catch { /* gövde yok */ }
  if (/credit balance/i.test(ayrinti)) return "Anthropic hesabında bakiye kalmamış. Console'da Billing bölümünden yükleyebilirsin.";
  if (/usage limit|spend limit/i.test(ayrinti)) return "Koyduğun harcama limitine ulaşılmış.";
  const m = {
    401: "API anahtarı kabul edilmedi. Ayarlar'dan yeniden yapıştır.",
    403: "Bu anahtarın bu modele izni yok.",
    404: "Model bulunamadı. Ayarlar'dan diğer modeli dene.",
    413: "Fotoğraf çok büyük.",
    429: "Şu an çok fazla istek var. Bir dakika sonra yeniden dene.",
    529: "Claude şu an yoğun. Biraz sonra yeniden dene.",
  }[cevap.status];
  return m || `Claude hata verdi (${cevap.status}). ${ayrinti}`.trim();
}
async function istek(yol, secenek) {
  let c;
  try { c = await fetch(ADRES + yol, secenek); }
  catch (e) { if (e.name === "AbortError") throw e; throw new Error("Claude'a ulaşılamadı. İnternet bağlantını kontrol et."); }
  if (!c.ok) throw new Error(await hata(c));
  return c.json();
}

export const anahtarDene = (anahtar) => istek("models/" + model(), { headers: basliklar(anahtar) });

export async function tahminEt({ foto, metin, not, onceki, zaman, sinyal }) {
  const anahtar = ayar.al("anahtar");
  if (!anahtar) throw new Error("Önce Ayarlar'dan API anahtarını gir.");
  const satirlar = [`Saat: ${new Date(zaman).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`];
  if (metin) satirlar.push(`Yediklerim: ${metin}`);
  if (onceki?.length) satirlar.push(`Şu anki liste: ${onceki.map((i) => `${i.ad}, ${i.gram} g, ${i.kcal} kcal`).join("; ")}`);
  if (not) satirlar.push(`Notum: ${not}`);
  satirlar.push("Bu öğünü tahmin et.");
  const content = [{ type: "text", text: satirlar.join("\n") }];
  if (foto) content.unshift({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: foto.split(",")[1] } });
  const m = model();
  const c = await istek("messages", {
    method: "POST", headers: basliklar(anahtar), signal: sinyal,
    body: JSON.stringify({ model: m, max_tokens: 8000, system: YONERGE, messages: [{ role: "user", content }],
      output_config: { effort: "medium", format: { type: "json_schema", schema: SEMA } } }),
  });
  const ay = gunAnahtari(Date.now()).slice(0, 7), h = ayar.al("harcama", {});
  h[ay] = (h[ay] || 0) + maliyet(m, c.usage);
  ayar.koy("harcama", h);
  if (c.stop_reason === "refusal") throw new Error("Claude bu isteği yanıtlamadı. Başka bir fotoğraf dene ya da yazarak anlat.");
  if (c.stop_reason === "max_tokens") throw new Error("Cevap yarıda kesildi. Yeniden dene.");
  let v;
  try { v = JSON.parse(c.content.find((b) => b.type === "text").text); } catch { throw new Error("Cevap okunamadı. Yeniden dene."); }
  const s = cevabiDuzelt(v);
  if (!s.kalemler.length) throw new Error(s.not || "Yiyecek bulunamadı.");
  return s;
}

// Fotoğrafı küçültür: daha büyüğü yalnızca maliyeti artırır.
export async function fotoHazirla(dosya) {
  const url = URL.createObjectURL(dosya);
  try {
    const img = new Image();
    img.src = url;
    try { await img.decode(); } catch { throw new Error("Bu fotoğraf açılamadı."); }
    const ciz = (g, y, kx, ky, kg, ky2, kalite) => {
      const c = document.createElement("canvas"); c.width = g; c.height = y;
      c.getContext("2d").drawImage(img, kx, ky, kg, ky2, 0, 0, g, y);
      return c.toDataURL("image/jpeg", kalite);
    };
    const { naturalWidth: w, naturalHeight: h } = img, o = Math.min(1, 1568 / Math.max(w, h)), k = Math.min(w, h);
    return {
      foto: ciz(Math.round(w * o), Math.round(h * o), 0, 0, w, h, 0.85),
      kucuk: ciz(160, 160, (w - k) / 2, (h - k) / 2, k, k, 0.7),
    };
  } finally { URL.revokeObjectURL(url); }
}

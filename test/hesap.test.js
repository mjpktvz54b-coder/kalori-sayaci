import test from "node:test";
import assert from "node:assert/strict";
import * as H from "../js/hesap.js";

test("sayı: virgül, boş, eksi", () => {
  assert.equal(H.sayi("12,5"), 12.5); assert.equal(H.sayi(""), 0); assert.equal(H.sayi("-3"), 0); assert.equal(H.sayi("abc"), 0);
});
test("gramaj ölçekler, sıfıra inip geri dönebilir", () => {
  const t = { gram: 200, kcal: 300, p: 10, k: 40, y: 5 };
  assert.deepEqual(H.olcekle(t, 100), { gram: 100, kcal: 150, p: 5, k: 20, y: 2.5 });
  assert.equal(H.olcekle(t, 0).kcal, 0);
  assert.deepEqual(H.olcekle({ ...t, gram: 0 }, 50), { ...t, gram: 50 });
});
test("gün kaydırma ay ve yıl sonunu geçer", () => {
  assert.equal(H.gunKaydir("2026-12-31", 1), "2027-01-01"); assert.equal(H.gunKaydir("2027-03-01", -1), "2027-02-28");
});
test("ortalama yalnız kayıtlı günleri sayar", () => {
  const g = [{ kcal: 2000, p: 100, k: 0, y: 0 }, { kcal: 1000, p: 50, k: 0, y: 0 }];
  assert.equal(H.ortalama(g).kcal, 1500); assert.equal(H.ortalama([]).kcal, 0);
});
test("birleştirme: yeni olan kazanır, silinen geri gelmez, resim kalır", () => {
  const s = H.birlestir([{ id: "a", guncel: 1, kucuk: "r" }, { id: "b", guncel: 5, silindi: true }], [{ id: "a", guncel: 2, v: 1 }, { id: "b", guncel: 3 }, { id: "c", guncel: 1 }]);
  assert.deepEqual(s, [{ id: "a", guncel: 2, v: 1, kucuk: "r" }, { id: "b", guncel: 5, silindi: true }, { id: "c", guncel: 1 }]);
});
test("maliyet", () => assert.equal(H.maliyet("claude-opus-5-6", { input_tokens: 5000, output_tokens: 1000 }), 0.04));
test("cevap temizliği", () => {
  const c = H.cevabiDuzelt({ kalemler: [{ ad: "Pilav", gram: 150.4, kcal: -5, protein: 4.26, guven: "dusuk" }, { ad: "" }], ogun: "Brunch" });
  assert.equal(c.kalemler.length, 1); assert.equal(c.kalemler[0].kcal, 0); assert.equal(c.kalemler[0].p, 4.3); assert.equal(c.kalemler[0].emin, false); assert.equal(c.tur, null);
});

import { hareketOku, hareketEkle, hareketSil, hareketToplami } from "../js/hesap.js";
test("hareket bağlantısı okunur, aynı sürüş iki kez eklenmez", () => {
  const h = hareketOku("?hareket=850&gun=2027-01-02&ad=Seyhan%20Road%20Cycling&id=s1");
  assert.deepEqual(h, { gun: "2027-01-02", kcal: 850, ad: "Seyhan Road Cycling", id: "s1" });
  let m = hareketEkle({}, h);
  m = hareketEkle(m, h);
  assert.equal(hareketToplami(m, "2027-01-02"), 850);
  m = hareketEkle(m, { ...h, id: "s2", kcal: 300 });
  assert.equal(hareketToplami(m, "2027-01-02"), 1150);
  m = hareketSil(m, "2027-01-02", "s1");
  assert.equal(hareketToplami(m, "2027-01-02"), 300);
  assert.equal(hareketOku("?hareket=abc&gun=2027-01-02"), null);
  assert.equal(hareketOku("?hareket=500"), null);
});

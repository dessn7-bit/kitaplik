/* ===================== metinara-isci.js — v139 =====================
   METİN DİZİNİ İŞÇİSİ (Web Worker). v138'de dizin ana iş parçacığındaydı:
   4,6 MB'lık dizini IndexedDB'ye yazmak (JSON.stringify) masaüstünde ≈0,4 sn,
   işlemci 4× yavaşta 1,7–2,8 sn ana iş parçacığını donduruyordu (doğrulayıcı
   ölçümü). Dizin kurma, arama, kaydetme ve silme artık BURADA; sayfa yalnız
   metni gönderir ve sonucu çizer. Dil kuralları metinara-dil.js'te (sayfayla
   ORTAK dosya). Dosyalar sayfanın sürümüyle istenir (?surum=, sw.js).

   İleti sözleşmesi (her istek {id, tur, ...}; yanıt {id, tamam, ...}):
     ac       {imzalar: {kid: imza}}    → dizini IDB'den yükler; silinmiş kitapları
                                          atar; {gerekli: [kid], kaynak, yuklemeMs}
     dizinle  {kitaplar: [{kid, imza, belgeler}]} → {belge}
     ara      {q, ekAyiklama}           → {terimler, dogrudan, genis, ms, kokler}
     sil      {kidler}                   → dizinden atar (kayıt arkadan)
     kaydet   {}                         → hemen yazar {boyut, ms}
     temizle  {}                         → veritabanını siler
     olcum    {}                         → sayılar */
'use strict';
(function () {
  const ara = (self.location && self.location.search) || '';
  const surum = (/[?&]surum=(v\d+)/.exec(ara) || [])[1];
  const yol = p => surum ? p + '?surum=' + surum : p;
  importScripts(yol('./metinara-dil.js'), yol('./minisearch.js'));
})();

const DIL = self.__mtDil;
const MT_SURUM = 3;                 // v139: işçiye taşındı (biçim aynı ama kayıt sözleşmesi yeni)
const DB_AD = 'kk_metinara_v1';
const MAGAZA = 'dizin';
const KAYIT_GECIKME = 1500;         // ardışık güncellemeler tek yazımda birleşsin (işçide — sayfayı dondurmaz)
const EK_AGIRLIK = 0.35;            // ek ayıklanmış biçimin asıl kelimeye göre ağırlığı (ölçüm: g139 raporu)
const VARYANT_AGIRLIK = { fuzzy: 0.45, prefix: 0.15 };

let ms = null, imza = {}, kaydetZaman = null, olcum = { belge: 0, kaynak: null, yuklemeMs: null, boyut: null, kayitMs: null, guncellenen: 0 };

/* ---------------- IndexedDB ---------------- */
let dbSoz = null;
function dbAc() {
  if (dbSoz) return dbSoz;
  dbSoz = new Promise((coz, kir) => {
    let r;
    try { r = indexedDB.open(DB_AD, 1); } catch (e) { kir(e); return; }
    r.onupgradeneeded = () => { r.result.createObjectStore(MAGAZA); };
    r.onsuccess = () => { const db = r.result; db.onclose = () => { dbSoz = null; };
      db.onversionchange = () => { try { db.close(); } catch (e) { /* kapalı */ } dbSoz = null; }; coz(db); };
    r.onerror = () => kir(r.error || new Error('açılamadı'));
  });
  dbSoz.catch(() => { dbSoz = null; });
  return dbSoz;
}
function dbIslem(mod, gorev) {
  return dbAc().then(db => new Promise((coz, kir) => {
    let s, tx;
    try { tx = db.transaction(MAGAZA, mod); s = gorev(tx.objectStore(MAGAZA)); } catch (e) { kir(e); return; }
    tx.oncomplete = () => coz(Array.isArray(s) ? s.map(x => x.result) : (s ? s.result : undefined));
    tx.onerror = () => kir(tx.error || new Error('işlem hatası'));
    tx.onabort = () => kir(tx.error || new Error('işlem iptal'));
  }));
}
async function kaydet() {
  clearTimeout(kaydetZaman); kaydetZaman = null;
  if (!ms) return null;
  const t0 = performance.now();
  /* discard() belgeyi yalnız İŞARETLER; sözcükleri dizinden "vacuum" siler.
     Kaydetmeden önce temizlenmezse silinen kitabın sözcükleri kayıtlı dizinde
     kalırdı (v139 testi yakaladı: silinen özetin sözcüğü JSON'da duruyordu). */
  if (ms.dirtCount > 0) await ms.vacuum({ batchSize: 1000, batchWait: 0 });
  const json = JSON.stringify(ms);
  return dbIslem('readwrite', st => [st.put(json, 'ms'), st.put({ surum: MT_SURUM, imza, tarih: Date.now() }, 'meta')])
    .then(() => { olcum.boyut = json.length; olcum.kayitMs = Math.round(performance.now() - t0); return { boyut: json.length, ms: olcum.kayitMs, kidler: Object.keys(imza) }; });
}
function kaydetPlanla() {
  clearTimeout(kaydetZaman);
  kaydetZaman = setTimeout(() => {
    kaydet().then(r => { if (r) self.postMessage({ tur: 'kaydedildi', kidler: r.kidler, boyut: r.boyut, ms: r.ms }); })
      .catch(() => {});
  }, KAYIT_GECIKME);
}

/* ---------------- dizin ---------------- */
function bosDizin() { return new MiniSearch(DIL.msAyar()); }
function kitapAt(kid) {
  const e = imza[kid];
  if (e && e.ids) e.ids.forEach(id => { if (ms.has(id)) ms.discard(id); });
  delete imza[kid];
}
/* Kitap içi özel ad sözlüğü (metinara-dil.js (4)) */
function kitapDizinle(k) {
  kitapAt(k.kid);
  const belgeler = k.belgeler || [];
  const ozelSet = new Set();
  belgeler.forEach(b => { b._s = DIL.simgele(b.metin); b._s.forEach(x => { if (x.ozel) ozelSet.add(x.t); }); });
  if (ozelSet.size) belgeler.forEach(b => b._s.forEach(x => { if (!x.ozel && x.buyuk && ozelSet.has(x.t)) x.ozel = true; }));
  ms.addAll(belgeler);
  belgeler.forEach(b => { delete b._s; });
  imza[k.kid] = { i: k.imza, ids: belgeler.map(b => b.id) };
  return belgeler.length;
}
/* Dizini IDB'den belleğe alır (yoksa boş dizin). 'ac' ve 'sil' ikisi de bunu
   çağırır — v139 doğrulama ölçümü: dizin KAPALIYKEN silmede işçi dizini
   yüklemeden siliyordu, IDB kaydı olduğu gibi kalıyordu. */
async function yukle() {
  if (!ms) {
    let kayit = null;
    try { kayit = await dbIslem('readonly', st => [st.get('meta'), st.get('ms')]); } catch (e) { kayit = null; }
    const [meta, json] = kayit || [];
    if (meta && meta.surum === MT_SURUM && typeof json === 'string' && json) {
      try { ms = await MiniSearch.loadJSONAsync(json, DIL.msAyar()); imza = meta.imza || {}; olcum.kaynak = 'idb'; olcum.boyut = json.length; }
      catch (e) { ms = null; imza = {}; }
    }
    if (!ms) { ms = bosDizin(); imza = {}; olcum.kaynak = 'kurulum'; }
  }
}
async function ac(imzalar) {
  const t0 = performance.now();
  await yukle();
  olcum.yuklemeMs = Math.round(performance.now() - t0);
  let silinen = 0;
  Object.keys(imza).forEach(kid => { if (!(kid in imzalar)) { kitapAt(kid); silinen++; } });
  if (silinen) kaydetPlanla();
  const gerekli = Object.keys(imzalar).filter(kid => !imza[kid] || imza[kid].i !== imzalar[kid]);
  return { gerekli, silinen, kaynak: olcum.kaynak, yuklemeMs: olcum.yuklemeMs };
}

/* ---------------- sorgu ---------------- */
const terimVar = new Map();   // ek adayı → dizinde bağımsız kelime mi (sorgu başına önbellek; dizin değişince boşalır)
function bagimsizKelimeMi(s) {
  if (terimVar.has(s)) return terimVar.get(s);
  /* yalnız ortak alan: özel ad ("Kars") ek ayıklamaya gövde olamaz */
  const v = ms.search(s, { fields: ['metin'], prefix: false, fuzzy: false, combineWith: 'OR' }).length > 0;
  terimVar.set(s, v);
  return v;
}
/* Bir sorgu kelimesinin alt sorgusu: kendisi (önek) VEYA yumuşama/düşme
   varyantı (düşük ağırlık) VEYA ek ayıklanmış biçim (ekAyiklama açıksa,
   kullanıcının metninde bağımsız kelimeyse; en uzun geçerli aday; düşük ağırlık). */
function terimSorgusu(t, ekAyiklama, kokler) {
  const q = [{ queries: [t], fields: ['metin', 'ozel'], prefix: t.length >= 3 }]
    .concat(DIL.varyantlar(t).map(v => ({ queries: [v], fields: ['metin'], prefix: true, weights: VARYANT_AGIRLIK })));
  if (ekAyiklama) {
    /* en UZUN geçerli gövde (ekAdaylari uzundan kısaya sıralı; gerekçe metinara-dil.js) */
    const kok = DIL.ekAdaylari(t).find(a => bagimsizKelimeMi(a));
    if (kok) {
      kokler[t] = kok;
      /* Kısa gövde + önek gürültü getirir ("son" → "sonra"): 5 harften kısa
         gövde YALNIZ kendisi olarak aranır (önek yok). */
      q.push({ queries: [kok], fields: ['metin', 'ozel'], prefix: kok.length >= 5, boostTerm: () => EK_AGIRLIK });
      DIL.varyantlar(kok).forEach(v => q.push({ queries: [v], fields: ['metin'], prefix: true, weights: VARYANT_AGIRLIK, boostTerm: () => EK_AGIRLIK }));
    }
  }
  return { combineWith: 'OR', queries: q };
}
function aramaYap(qMetin, ekAyiklama) {
  const t0 = performance.now();
  const terimler = DIL.sorguTerimleri(qMetin);
  if (!terimler.length) return { terimler, dogrudan: [], genis: [], ms: 0, kokler: {} };
  const kokler = {};
  const alt = terimler.map(t => terimSorgusu(t, ekAyiklama, kokler));
  const grupla = sonuclar => {
    const m = new Map();
    for (const r of sonuclar) {
      const g = m.get(r.k);
      if (!g) m.set(r.k, { k: r.k, skor: r.score, en: { k: r.k, kay: r.kay, i: r.i }, sayi: 1, terimler: new Set(r.terms) });
      else { g.sayi++; r.terms.forEach(x => g.terimler.add(x)); }
    }
    return m;
  };
  const dogrudanM = grupla(ms.search({ combineWith: 'AND', queries: alt }));
  let genis = [];
  if (terimler.length > 1) {
    const haritalar = alt.map(a => grupla(ms.search(a)));
    const ortak = [...haritalar[0].keys()].filter(k => !dogrudanM.has(k) && haritalar.every(h => h.has(k)));
    genis = ortak.map(k => {
      const p = haritalar.map(h => h.get(k));
      const en = p.reduce((a, b) => (b.skor > a.skor ? b : a));
      const ter = new Set(); p.forEach(x => x.terimler.forEach(t => ter.add(t)));
      return { k, skor: p.reduce((a, b) => a + b.skor, 0), en: en.en, sayi: 0, terimler: ter };
    }).sort((a, b) => b.skor - a.skor);
  }
  const duz = g => ({ k: g.k, skor: g.skor, en: g.en, sayi: g.sayi, terimler: [...g.terimler] });
  return { terimler, kokler, dogrudan: [...dogrudanM.values()].map(duz), genis: genis.map(duz), ms: +(performance.now() - t0).toFixed(2) };
}

/* ---------------- ileti ---------------- */
self.onmessage = async e => {
  const d = e.data || {};
  const yanit = (ek) => self.postMessage(Object.assign({ id: d.id, tamam: true }, ek));
  try {
    if (d.tur === 'ac') yanit(await ac(d.imzalar || {}));
    else if (d.tur === 'dizinle') {
      let n = 0;
      (d.kitaplar || []).forEach(k => { n += kitapDizinle(k); });
      olcum.guncellenen += (d.kitaplar || []).length;
      olcum.belge = ms.documentCount; terimVar.clear();
      kaydetPlanla();
      yanit({ belge: n, toplam: ms.documentCount });
    } else if (d.tur === 'sil') {
      await yukle();
      (d.kidler || []).forEach(kitapAt);
      olcum.belge = ms.documentCount; terimVar.clear();
      const r = await kaydet();
      yanit({ kidler: r ? r.kidler : Object.keys(imza) });
    } else if (d.tur === 'ara') yanit(aramaYap(d.q || '', !!d.ekAyiklama));
    else if (d.tur === 'kaydet') yanit(await kaydet() || {});
    else if (d.tur === 'temizle') {
      ms = null; imza = {}; clearTimeout(kaydetZaman);
      await dbAc().then(db => { try { db.close(); } catch (h) { /* kapalı */ } dbSoz = null; }).catch(() => {});
      await new Promise(c => { try { const r = indexedDB.deleteDatabase(DB_AD); r.onsuccess = r.onerror = r.onblocked = () => c(); } catch (h) { c(); } });
      yanit({});
    } else if (d.tur === 'olcum') yanit({ olcum: Object.assign({ belge: ms ? ms.documentCount : 0 }, olcum) });
  } catch (err) {
    self.postMessage({ id: d.id, tamam: false, hata: String(err && err.message || err) });
  }
};

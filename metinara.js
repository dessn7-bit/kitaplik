/* ===================== metinara.js — v138 =====================
   ÖZETLERDE VE NOTLARDA KELİMEYLE ARAMA (mt- ad alanı).

   NE DEĞİŞTİ: eski raf araması özet+ontoloji metninde BİREBİR harf dizisi
   arıyordu (index.html listeCiz → __ozet.okuKatli(id).includes(q)). Ölçüm
   (23 Eylül 2026 yedeği, 299 kitap): "tanrıların öfkesi" 0, "babasını
   öldüren" 1 sonuç — iki kelime metinde yan yana ve aynı ekle geçmedikçe
   hiçbir şey bulunmuyordu. Bu modül KELİME arar ve sonucu alaka sırasıyla
   (MiniSearch BM25+) verir. Ad/yazar araması (normal mod) DEĞİŞMEDİ: bu
   mod yalnız "Özetlerde ve notlarda ara" seçeneği açıkken devreye girer.

   KÜTÜPHANE: MiniSearch 7.2.0 (MIT, npm 2025-09-16) — minisearch.js depoda,
   dış sunucudan yüklenmez. TEMBEL yüklenir: uygulama açılışında hiçbir
   betik eklenmez, dizin de kurulmaz; ilk metin aramasında kurulur.

   ---------- DİL KURALI: KÖK BULUCU YOK, YUMUŞAMA KURALI VAR ----------
   Ön ölçümde Türkçe kök bulucu aramayı kötüleştirdi ("insan" → "in",
   "baba" → "bap"). Onun yerine:
   (1) Eşleşme ÖNEK ile yapılır: sorgudaki "kitap" metindeki "kitaplar",
       "kitapta" sözcüklerini bulur (ekler sözcüğün SONUNA gelir).
   (2) Önek eşleşmesinin kaçırdığı iki ses olayı için sorgu terimine ek
       önekler üretilir:
       a) ÜNSÜZ YUMUŞAMASI: p, ç, t, k ile biten sözcük ünlüyle başlayan ek
          alınca b, c, d, ğ olur (kitap → kitabı, ağaç → ağacı, umut →
          umudu); n'den sonraki k g olur (renk → rengi, denk → dengi).
          Kaynak: S. Efendioğlu & A. İşcan, "Türkçe ses bilgisi öğretiminde
          ses olaylarının sınıflandırılması", Çukurova Üniv. Türkoloji —
          "Süreksiz Sert Ünsüzlerin Yumuşamasına Örnekler: kap>kabı,
          sarkaç>sarkacı, öğüt>öğüdü ... ağaç>ağacı ... dört>dördünüz" ve
          "(n) ünsüzünden sonra gelen ç, k ... (k) sesinin (ğ)'ye değil de
          (g)'ye dönüşmesi ... denk>dengi, renk>rengi".
          https://turkoloji.cu.edu.tr/YENI%20TURK%20DILI/suleyman_efendioglu_adem_iscan_ses_olaylari_siniflandirma.pdf
          TEK HECELİ SINIR: tek heceli sözcüklerin çoğunda sondaki p,ç,t,k
          korunur (at → atı, top → topu, saç → saçı). Burada tek heceli
          sözcüğe YALNIZ -nk ile bitiyorsa varyant üretilir (renk → rengi,
          denk → dengi: kaynakta ayrıca adı konan kural). "at" → "ad" gibi
          bir varyant "adam, ada, adı" önekini açardı. İlk sürüm iki ünsüzle
          biten her tek heceliye uyguluyordu; gerçek kütüphanede (23 Eylül
          2026 yedeği, 42 029 terim) "kurt" → "kurd" önekinin "kurdu,
          kurduğu" (kurmak fiili) ve "kırk" → "kırg" önekinin "kırgın,
          Kırgız" yakaladığı görüldü → daraltıldı. Bedeli: kalp → kalbi,
          yurt → yurdu, dört → dördü, kap → kabı yalın sorguyla bulunmaz
          (sorguya ekli biçim yazılırsa bulunur).
       b) ÜNLÜ DÜŞMESİ: son hecesinde dar ünlü bulunan BAZI sözcüklerde ek
          gelince o ünlü düşer (burun → burnu, ağız → ağzı). Kural SÖZCÜĞE
          BAĞLIDIR (ölüm → ölümü düşmez) — genel kural "olm" gibi önekler
          üretip "olmak"ı bulurdu. Bu yüzden KAPALI LİSTE: yalnız kaynakta
          örneklenen sözcükler (aynı makale, 1.2.1 Ünlü düşmesi ve 3. madde:
          burun, akıl, gönül, oğul, boyun, zihin, fikir, ağız, alın, beyin).
   (3) ÖZEL AD SINIRI: TDK Yazım Kılavuzu, Kesme İşareti, madde 1 UYARI —
       "Sonunda p, ç, t, k ünsüzlerinden biri bulunan ... Sinop, Tokat,
       Zonguldak gibi özel adlara ünlüyle başlayan ek getirildiğinde kesme
       işaretine rağmen ... son ses yumuşatılarak söylenir" (yazıda
       yumuşama GÖSTERİLMEZ: Tokat'a). https://tdk.gov.tr/icerik/yazim-kurallari/kesme-isareti/
       Yani yumuşamış biçim hiçbir zaman özel ad olamaz. Özel ad sayılan
       sözcükler (kesmeyle ek almış ya da cümle ortasında büyük harfle
       başlayan) ayrı alanda dizinlenir ve yumuşama/düşme varyantları o
       alana BAKMAZ. Bilinen yanlış eşleşme "kanat" → "Kanada" böyle
       kapanır (cümle ortasındaki "Kanada" özel alanda).
   (4) Büyük/küçük harf: toLocaleLowerCase('tr') (I → ı, İ → i) ve ardından
       çekirdeğin katla()'sı (ı/i, ş/s, ğ/g, ü/u, ö/o, ç/c düzleşir) — raf
       aramasıyla AYNI sözleşme: Türkçe klavyesi olmayan "tanrilarin" yazsa
       da bulur.

   ---------- DİZİN ----------
   Belge = PARAGRAF (boş satırla ayrılmış parça): özet (m), ontoloji (o),
   her not (n:<not id>). Paragraf düzeyi iki şey kazandırır: "eşleşen cümle"
   doğrudan gösterilir ve iki kelimenin AYNI paragrafta geçmesi alakanın en
   güçlü işaretidir. Sıralama:
     1) doğrudan: tüm kelimeler aynı paragrafta (MiniSearch AND, puan sırası)
     2) geniş: tüm kelimeler aynı kitapta ama farklı paragraflarda (ayrı
        başlık altında, puan toplamı sırasıyla).
   Hiçbir kitapta hepsi yoksa VEYA sonuçları GÖSTERİLMEZ (ölçüm: "ölüm
   korkusu" için 203 kitap — liste anlamsızlaşıyor); dürüst "bulunamadı".

   Kalıcılık: IndexedDB kk_metinara_v1 (dizin JSON + kitap başına imza).
   Bir sonraki açılışta dizin yüklenir; yalnız imzası değişen kitap yeniden
   dizinlenir. İmza = özet damgası + metin uzunlukları + notların FNV izi.
   Özet/ontoloji yazımı (ozBellekKoy) ve her depoKaydet bu modüle haber
   verir; dizin bu oturumda açıldıysa yalnız değişen kitap güncellenir.
   Dizin TÜRETİLMİŞ veridir: senkrona, JSON yedeğine, otomatik yedeğe GİRMEZ;
   silinirse ilk aramada yeniden kurulur. Kitap kaydına alan EKLENMEDİ
   (senkron şeması değişmedi). */
(function () {
  'use strict';

  const MT_SURUM = 2;                     // dil kuralı/belge biçimi değişirse artar → dizin yeniden kurulur
  const DB_AD = 'kk_metinara_v1';
  const MAGAZA = 'dizin';
  const PARCA = 40;                         // kurulumda bir dilimde eklenen paragraf (arada olay döngüsüne dönülür)
  const KAYDET_GECIKME = 60000;             // boşta kayıt — gerekçe kaydetPlanla üstünde

  /* veri ve durum çekirdekte üst düzey let — window özelliği DEĞİL, ortak sözcük kapsamında */
  const DURUM = () => (typeof durum !== "undefined" ? durum : null);

  /* ---------------- dil ---------------- */
  const kat = s => (typeof window.katla === 'function') ? window.katla(s)
    : String(s == null ? '' : s).toLocaleLowerCase('tr');
  const KELIME = /[\p{L}\p{N}]+(?:['’ʼ][\p{L}]+)?/gu;
  const CUMLE_BASI = /[.!?…:;\n—–"“”«»(\[]/;
  /* Metni sözcüklere ayırır. Her sözcük: t (katlanmış), ozel (özel ad mı),
     bas/son (metindeki konum — vurgulamada kullanılır). */
  function simgele(metin) {
    const s = String(metin || '');
    /* Katlama paragraf başına BİR kez (sözcük başına toLocaleLowerCase kurulum
       süresinin yarısıydı: 8819 paragrafta 1262 ms → 69 ms, ölçüldü). Katlama
       uzunluğu değiştirirse (beklenmez) sözcük başına katlamaya düşülür. */
    const ks = kat(s), ayni = ks.length === s.length;
    const cikti = [];
    let son = 0, cumleBasi = true, m;
    KELIME.lastIndex = 0;
    while ((m = KELIME.exec(s))) {
      const ara = s.slice(son, m.index);
      if (CUMLE_BASI.test(ara)) cumleBasi = true;
      son = m.index + m[0].length;
      const w = m[0];
      const kesme = /['’ʼ]/.test(w);
      const kok = kesme ? w.split(/['’ʼ]/)[0] : w;
      const buyuk = /^\p{Lu}/u.test(kok);
      const hepsiBuyuk = buyuk && kok.length > 1 && kok === kok.toLocaleUpperCase('tr') && /\p{Lu}/u.test(kok.slice(1));
      const ozel = !hepsiBuyuk && buyuk && (kesme || !cumleBasi);
      const t = ayni ? ks.slice(m.index, m.index + kok.length) : kat(kok);
      if (t) cikti.push({ t, ozel, buyuk: buyuk && !hepsiBuyuk, bas: m.index, son: m.index + kok.length });
      cumleBasi = false;
    }
    return cikti;
  }
  const heceSay = t => (t.match(/[aeiou]/g) || []).length;   // katlanmış: ı→i, ö→o, ü→u
  const YUMUSAMA = { p: 'b', t: 'd', k: 'g' };                  // ç→c katlamada zaten aynı
  const UNLU_DUSEN = ['burun', 'akil', 'gonul', 'ogul', 'boyun', 'zihin', 'fikir', 'agiz', 'alin', 'beyin'];
  function varyantlar(t) {
    const v = [];
    const y = YUMUSAMA[t.slice(-1)];
    const hece = heceSay(t);
    if (y && (hece >= 2 || (hece === 1 && /nk$/.test(t)))) v.push(t.slice(0, -1) + y);
    if (UNLU_DUSEN.indexOf(t) !== -1) v.push(t.slice(0, -2) + t.slice(-1));
    return v;
  }
  function sorguTerimleri(q) {
    const g = new Set();
    return simgele(q).map(x => x.t).filter(t => t.length >= 2 && !g.has(t) && g.add(t));
  }
  /* Bir terimin alt sorgusu: kendisi (iki alanda; 3+ harfse önek) VEYA
     yumuşama/düşme varyantı (yalnız özel olmayan alanda, önekle). Varyant
     eşleşmesi daha DÜŞÜK ağırlık taşır (önek ağırlığı 0,375 → 0,15): kural
     fiil gövdelerinde de iş görür ("anlat" → "anladı", "yaşat" → "yaşadı",
     "Arap" → "araba" — doğrulayıcı, gerçek yedek); kelimenin kendisiyle
     eşleşen kitap sırada önce gelsin. */
  function terimSorgusu(t) {
    return { combineWith: 'OR', queries: [
      { queries: [t], fields: ['metin', 'ozel'], prefix: t.length >= 3 }
    ].concat(varyantlar(t).map(v => ({ queries: [v], fields: ['metin'], prefix: true, weights: { fuzzy: 0.45, prefix: 0.15 } }))) };
  }

  /* ---------------- belgeler ---------------- */
  function paragraflar(metin) {
    return String(metin || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  }
  /* Kitap içi ÖZEL AD SÖZLÜĞÜ: bir sözcük kitabın herhangi bir paragrafında
     özel ad olarak görüldüyse (kesmeyle ek almış ya da cümle ortasında büyük
     harfle), aynı kitapta CÜMLE BAŞINDA büyük harfle geçtiği yerler de özel
     sayılır. Cümle başı tek başına karar veremez ("Kanada büyük bir ülke."
     ile "Kitap bunu anlatır." aynı biçim) — doğrulayıcı bulgusu: cümle
     başındaki "Kanada" "kanat" aramasına düşüyordu. Kitapta başka ipucu yoksa
     bu durum sürer (bilinen sınır). */
  function kitapBelgeleri(k) {
    const d = [];
    const ekle = (kay, metin) => paragraflar(metin).forEach((p, i) =>
      d.push({ id: k.id + '|' + kay + '|' + i, k: k.id, kay, i, metin: p }));
    if (window.__ozet) { ekle('m', window.__ozet.oku(k.id) || k.ozet || ''); ekle('o', window.__ozet.okuOnto(k.id)); }
    (k.notlar || []).forEach(n => { if (n && n.metin) ekle('n:' + n.id, n.metin); });
    const ozelSet = new Set();
    d.forEach(b => { b._s = simgele(b.metin); b._s.forEach(x => { if (x.ozel) ozelSet.add(x.t); }); });
    if (ozelSet.size) d.forEach(b => b._s.forEach(x => { if (!x.ozel && x.buyuk && ozelSet.has(x.t)) x.ozel = true; }));
    return d;
  }
  function fnv(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
  }
  function kitapImza(k) {
    const o = window.__ozet;
    const m = o ? (o.oku(k.id) || k.ozet || '') : '', on = o ? o.okuOnto(k.id) : '';
    const notlar = (k.notlar || []).map(n => (n && n.id) + '\u0001' + (n && n.metin || '')).join('\u0002');
    return (o ? o.damga(k.id) : 0) + '.' + m.length + '.' + on.length + '.' + fnv(m.slice(0, 64) + m.slice(-64)) + '.' + fnv(notlar);
  }
  function msAyar() {
    return {
      idField: 'id', fields: ['metin', 'ozel'], storeFields: ['k', 'kay', 'i'],
      extractField: (d, f) => {
        if (f !== 'metin' && f !== 'ozel') return d[f];
        const s = d._s || (d._s = simgele(d.metin));
        return s.filter(x => (f === 'ozel') === x.ozel).map(x => x.t).join(' ');
      },
      tokenize: s => String(s).split(' ').filter(Boolean),
      processTerm: t => t,
      searchOptions: { tokenize: s => [String(s)], processTerm: t => t }
    };
  }

  /* ---------------- IndexedDB ---------------- */
  let dbSoz = null;
  function dbAc() {
    if (dbSoz) return dbSoz;
    dbSoz = new Promise((coz, kir) => {
      if (!window.indexedDB) { kir(new Error('indexedDB yok')); return; }
      let r;
      try { r = indexedDB.open(DB_AD, 1); } catch (e) { kir(e); return; }
      r.onupgradeneeded = () => { r.result.createObjectStore(MAGAZA); };
      r.onsuccess = () => { const db = r.result; db.onclose = () => { dbSoz = null; };
        db.onversionchange = () => { try { db.close(); } catch (e) { /* zaten kapalı — kasıtlı */ } dbSoz = null; }; coz(db); };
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

  /* ---------------- durum ---------------- */
  const D = {
    asama: 'yok',            // yok | yukleniyor | kuruluyor | hazir | hata
    ilerleme: 0,             // kurulumda dizinlenen kitap oranı (0..1)
    ms: null,
    imza: {},                // kitap id → { i: imza, ids: [belge id] }
    kirli: new Set(),
    olcum: { kurulumMs: null, yuklemeMs: null, kaynak: null, belge: 0, boyutBayt: null, sonAramaMs: null, guncellenen: 0 },
    soz: null, kaydetZaman: null, farkZaman: null, hata: null
  };

  function betikYukle() {
    if (window.MiniSearch) return Promise.resolve();
    return new Promise((coz, kir) => {
      const s = document.createElement('script');
      s.src = './minisearch.js';
      s.onload = () => window.MiniSearch ? coz() : kir(new Error('MiniSearch yüklenemedi'));
      s.onerror = () => kir(new Error('minisearch.js indirilemedi'));
      document.head.appendChild(s);
    });
  }
  const bekle = ms => new Promise(r => setTimeout(r, ms));
  async function ozetHazirBekle() {
    for (let i = 0; i < 200 && window.__ozet && !window.__ozet.hazir; i++) await bekle(50);
  }

  async function kitapDizinle(k) {
    const eski = D.imza[k.id];
    if (eski && eski.ids.length) eski.ids.forEach(id => { if (D.ms.has(id)) D.ms.discard(id); });
    const belgeler = kitapBelgeleri(k);
    D.ms.addAll(belgeler);
    D.imza[k.id] = { i: kitapImza(k), ids: belgeler.map(b => b.id) };
    return belgeler.length;
  }
  /* Bellek dizinini kitaplığın şimdiki hâliyle eşitle: imzası değişen kitap
     yeniden dizinlenir, silinen kitabın paragrafları atılır. Dilimli: her
     PARCA paragrafta bir olay döngüsüne dönülür (arayüz donmasın). */
  async function esitle(ilerlemeYaz) {
    const kitaplar = (typeof veri !== "undefined" && veri && veri.kitaplar) || [];
    const canli = new Set(kitaplar.map(k => k.id));
    let degisen = 0;
    Object.keys(D.imza).forEach(id => {
      if (canli.has(id)) return;
      D.imza[id].ids.forEach(b => { if (D.ms.has(b)) D.ms.discard(b); });
      delete D.imza[id]; degisen++;
    });
    const yapilacak = kitaplar.filter(k => !D.imza[k.id] || D.imza[k.id].i !== kitapImza(k) || D.kirli.has(k.id));
    D.kirli.clear();
    let dilim = 0;
    for (let i = 0; i < yapilacak.length; i++) {
      dilim += await kitapDizinle(yapilacak[i]);
      degisen++;
      if (ilerlemeYaz) D.ilerleme = (i + 1) / yapilacak.length;
      if (dilim >= PARCA) { dilim = 0; await bekle(0); }
    }
    D.olcum.guncellenen += yapilacak.length;
    return degisen;
  }

  /* KAYIT ZAMANLAMASI: dizini IDB'ye yazmak 4,6 MB'lık JSON.stringify demek —
     ana iş parçacığında ölçüldü: masaüstü 444 ms (doğrulayıcı), 4× yavaşta
     ≈1,7–2,8 sn. Bu yüzden her düzenlemeden sonra YAZILMAZ:
     - sayfa gizlenince (sekme değişimi, uygulamadan çıkış — donma görünmez),
     - ya da 60 sn boşta kalınca (requestIdleCallback; yoksa setTimeout).
     Yazılmamış değişiklik kaybolmaz: bir sonraki açılışta imza farkı yalnız o
     kitapları yeniden dizinler (birkaç ms). */
  let bekleyenKayit = false;
  function kaydetPlanla() {
    bekleyenKayit = true;
    clearTimeout(D.kaydetZaman);
    D.kaydetZaman = setTimeout(() => {
      const yaz = () => { if (bekleyenKayit) kaydet().catch(e => { if (window._iz) window._iz('mt-kaydet', e); }); };
      if (window.requestIdleCallback) window.requestIdleCallback(yaz, { timeout: 30000 }); else yaz();
    }, KAYDET_GECIKME);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && bekleyenKayit) { clearTimeout(D.kaydetZaman); kaydet().catch(() => {}); }
  });
  async function kaydet() {
    if (!D.ms) return;
    bekleyenKayit = false;
    const json = JSON.stringify(D.ms);
    D.olcum.boyutBayt = json.length;   // karakter; dizin metni çoğunlukla ASCII-katlanmış
    await dbIslem('readwrite', st => [st.put(json, 'ms'), st.put({ surum: MT_SURUM, imza: D.imza, tarih: Date.now() }, 'meta')]);
  }
  /* "Kütüphaneyi boşalt": dizin özet/not metninin ikinci kopyası — kalmasın. */
  function temizle() {
    clearTimeout(D.kaydetZaman); bekleyenKayit = false;
    D.ms = null; D.imza = {}; D.asama = 'yok'; D.soz = null;
    return dbAc().then(db => { try { db.close(); } catch (e) { /* kapalı */ } dbSoz = null; })
      .catch(() => {}).then(() => new Promise(c => { try { const r = indexedDB.deleteDatabase(DB_AD); r.onsuccess = r.onerror = r.onblocked = () => c(); } catch (e) { c(); } }));
  }

  async function hazirla() {
    if (D.asama === 'hazir') return;
    if (D.soz) return D.soz;
    D.soz = (async () => {
      D.asama = 'yukleniyor'; D.ilerleme = 0; D.hata = null;
      await betikYukle();
      await ozetHazirBekle();
      const t0 = performance.now();
      let kayit = null;
      try { kayit = await dbIslem('readonly', st => [st.get('meta'), st.get('ms')]); } catch (e) { kayit = null; }
      const [meta, json] = kayit || [];
      if (meta && meta.surum === MT_SURUM && typeof json === 'string' && json) {
        try {
          D.ms = await window.MiniSearch.loadJSONAsync(json, msAyar());
          D.imza = meta.imza || {};
          D.olcum.kaynak = 'idb'; D.olcum.boyutBayt = new Blob([json]).size;
        } catch (e) { D.ms = null; D.imza = {}; }
      }
      D.olcum.yuklemeMs = Math.round(performance.now() - t0);
      if (!D.ms) { D.ms = new window.MiniSearch(msAyar()); D.imza = {}; D.olcum.kaynak = 'kurulum'; }
      D.asama = 'kuruluyor';
      const t1 = performance.now();
      const degisen = await esitle(true);
      if (D.olcum.kaynak === 'kurulum') D.olcum.kurulumMs = Math.round(performance.now() - t1);
      D.olcum.belge = D.ms.documentCount;
      D.asama = 'hazir'; D.ilerleme = 1;
      if (degisen) kaydetPlanla();
    })().catch(e => { D.asama = 'hata'; D.hata = String(e && e.message || e); D.soz = null; throw e; });
    return D.soz;
  }

  /* Değişiklik bildirimi: dizin bu oturumda açılmadıysa hiçbir iş yapılmaz
     (imza farkı bir sonraki açılışta zaten yakalanır). */
  function degisti(id) {
    if (!D.ms) return;
    if (id) D.kirli.add(String(id));
    clearTimeout(D.farkZaman);
    D.farkZaman = setTimeout(async () => {
      if (D.asama !== 'hazir') return;
      try { if (await esitle(false)) { D.olcum.belge = D.ms.documentCount; kaydetPlanla(); } }
      catch (e) { if (window._iz) window._iz('mt-esitle', e); }
    }, 400);
  }

  /* ---------------- arama ---------------- */
  function ara(q) {
    if (D.asama !== 'hazir' || !D.ms) return null;
    const t0 = performance.now();
    const terimler = sorguTerimleri(q);
    if (!terimler.length) return { terimler, dogrudan: [], genis: [], ms: 0 };
    const alt = terimler.map(terimSorgusu);
    const dogrudanHam = D.ms.search({ combineWith: 'AND', queries: alt });
    const kitapGrup = new Map();
    for (const r of dogrudanHam) {
      const g = kitapGrup.get(r.k);
      if (!g) kitapGrup.set(r.k, { k: r.k, skor: r.score, en: r, sayi: 1, terimler: new Set(r.terms) });
      else { g.sayi++; r.terms.forEach(t => g.terimler.add(t)); }
    }
    const dogrudan = [...kitapGrup.values()];
    let genis = [];
    if (terimler.length > 1) {
      const harita = alt.map(a => {
        const m = new Map();
        for (const r of D.ms.search(a)) { const v = m.get(r.k); if (!v) m.set(r.k, { en: r, terimler: new Set(r.terms) }); else r.terms.forEach(t => v.terimler.add(t)); }
        return m;
      });
      const ortak = [...harita[0].keys()].filter(k => !kitapGrup.has(k) && harita.every(m => m.has(k)));
      genis = ortak.map(k => {
        const parcalar = harita.map(m => m.get(k));
        const en = parcalar.reduce((a, b) => (b.en.score > a.en.score ? b : a)).en;
        const ter = new Set(); parcalar.forEach(p => p.terimler.forEach(t => ter.add(t)));
        return { k, skor: parcalar.reduce((a, b) => a + b.en.score, 0), en, sayi: 0, terimler: ter };
      }).sort((a, b) => b.skor - a.skor);
    }
    /* Raf süzgeçleri (durum çipi, etiket, sahiplik) metin aramasında da geçerli:
       ekranda seçili görünen süzgeç sonucu gerçekten daraltır (doğrulayıcı
       bulgusu: önce görünür ama etkisizdi). Sıralama seçimi değil, ALAKA sırası. */
    const uyar = s => { const kb = kitapBul(s.k); return !!kb && (typeof rafSuzgec !== 'function' || rafSuzgec(kb).hepsi); };
    D.olcum.sonAramaMs = +(performance.now() - t0).toFixed(2);
    return { terimler, dogrudan: dogrudan.filter(uyar), genis: genis.filter(uyar), ms: D.olcum.sonAramaMs };
  }

  /* ---------------- gösterim ---------------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const yalinMd = s => String(s || '').replace(/\*\*|__|`/g, '');
  function kitapBul(id) { return ((typeof veri !== "undefined" && veri && veri.kitaplar) || []).find(k => k.id === id); }
  function paragrafMetni(sonuc) {
    const k = kitapBul(sonuc.k); if (!k) return '';
    let metin = '';
    if (sonuc.kay === 'm') metin = (window.__ozet.oku(k.id) || k.ozet || '');
    else if (sonuc.kay === 'o') metin = window.__ozet.okuOnto(k.id);
    else { const n = (k.notlar || []).find(x => 'n:' + x.id === sonuc.kay); metin = n ? n.metin : ''; }
    return paragraflar(metin)[sonuc.i] || '';
  }
  /* En çok eşleşen terimi taşıyan cümleyi seçer, eşleşen sözcükleri <mark>'lar.
     Önek eşleşmesinde MiniSearch belgedeki GERÇEK terimi döndürür (terms) —
     vurgulama o terimlere bakar, sorgu kelimesine değil. */
  function cumleHtml(paragraf, terimSet, sorgu) {
    const p = yalinMd(paragraf);
    const kel = simgele(p).filter(x => terimSet.has(x.t));
    const cumleler = [];
    /* Cümle sonu: nokta/ünlem/soru/üç nokta ARDINDAN boşluk ya da metin sonu
       ("window.x", "3.5", "vb.)" gibi sözcük içi noktalar cümle bölmez). */
    const sonlar = /[.!?…]+["”»)]?(?=\s|$)/g; let m, bas0 = 0;
    while ((m = sonlar.exec(p))) { const son = m.index + m[0].length; if (son > bas0) cumleler.push({ bas: bas0, son }); bas0 = son; }
    if (bas0 < p.length && p.slice(bas0).trim()) cumleler.push({ bas: bas0, son: p.length });
    cumleler.forEach(c => { while (c.bas < c.son && /\s/.test(p[c.bas])) c.bas++; });
    if (!cumleler.length) cumleler.push({ bas: 0, son: p.length });
    /* Hangi sorgu kelimesinin hangi metin sözcüğünü bulduğu: sözcük t'si bir
       sorgu kelimesiyle (ya da varyantıyla) başlıyorsa o kelimeye aittir. */
    const kimin = x => sorgu.findIndex(q => x.t.indexOf(q.t) === 0 || q.v.some(v => x.t.indexOf(v) === 0));
    const kapsar = c => new Set(kel.filter(x => x.bas >= c.bas && x.son <= c.son).map(kimin));
    /* En çok sorgu kelimesini taşıyan cümle; bir cümlede hepsi yoksa eksik
       kelimeyi taşıyan İKİNCİ bir cümle eklenir (en çok iki cümle) — kullanıcı
       eşleşmenin neden çıktığını görsün. */
    const secilen = [];
    const kalan = new Set(sorgu.map((q, i) => i));
    for (let tur = 0; tur < 2 && kalan.size; tur++) {
      let en = null, enSayi = 0;
      for (const c of cumleler) {
        if (secilen.indexOf(c) !== -1) continue;
        const k = kapsar(c); let sayi = 0;
        k.forEach(i => { if (kalan.has(i)) sayi++; });
        if (sayi > enSayi) { en = c; enSayi = sayi; }
      }
      if (!en) break;
      kapsar(en).forEach(i => kalan.delete(i));
      secilen.push(en);
    }
    if (!secilen.length) secilen.push(cumleler[0]);
    secilen.sort((a, b) => a.bas - b.bas);
    const sinir = secilen.length > 1 ? 150 : 240;
    return secilen.map(c => {
      let bas = c.bas, son = c.son;
      const ilk = kel.find(x => x.bas >= bas && x.son <= son);
      if (son - bas > sinir && ilk) { bas = Math.max(bas, ilk.bas - 60); son = Math.min(son, bas + sinir); }
      let html = bas > c.bas ? '…' : '', imlec = bas;
      for (const x of kel) {
        if (x.bas < bas || x.son > son) continue;
        html += esc(p.slice(imlec, x.bas)) + '<mark class="mt-isaret">' + esc(p.slice(x.bas, x.son)) + '</mark>';
        imlec = x.son;
      }
      return (html + esc(p.slice(imlec, son)) + (son < c.son ? '…' : '')).trim();
    }).join(' <span class="mt-ara">…</span> ');
  }
  function bolumAd(kay, k) {
    if (kay === 'm') return 'Özet';
    if (kay === 'o') return 'Ontoloji';
    const n = (k.notlar || []).find(x => 'n:' + x.id === kay);
    return n && n.tip === 'alinti' ? 'Alıntı' : 'Not';
  }
  function satirHtml(s, genis, sorgu) {
    const k = kitapBul(s.k); if (!k) return '';
    const bolum = bolumAd(s.en.kay, k);
    const ek = genis ? 'kelimeler farklı yerlerde' : (s.sayi > 1 ? s.sayi + ' paragrafta' : '');
    return '<button class="mt-satir" data-act="mt-ac" data-id="' + esc(k.id) + '" data-kay="' + esc(s.en.kay) + '">' +
      '<span class="mt-kitap">' + esc(k.ad) + (k.yazar ? ' <span class="mt-yazar">· ' + esc(k.yazar) + '</span>' : '') + '</span>' +
      '<span class="mt-bolum">' + esc(bolum) + (ek ? ' · ' + esc(ek) : '') + '</span>' +
      '<span class="mt-cumle">' + cumleHtml(paragrafMetni(s.en), s.terimler, sorgu) + '</span></button>';
  }
  let cizSira = 0;
  function ciz() {
    const kap = document.getElementById('liste');
    const sayac = document.getElementById('sayac');
    if (!kap) return;
    const q = (DURUM() && DURUM().arama) || '';
    const benim = ++cizSira;
    if (D.asama !== 'hazir') {
      kap.innerHTML = '<div class="mt-durum" role="status">' + (D.asama === 'hata'
        ? 'Metin dizini kurulamadı: ' + esc(D.hata) + '. Normal arama çalışmaya devam ediyor.'
        : 'Özet ve not dizini hazırlanıyor… (yalnız ilk aramada, bir kez)') + '</div>';
      if (sayac) sayac.textContent = '';
      if (D.asama !== 'hata') hazirla().then(() => { if (benim === cizSira && aktif()) ciz(); }, () => { if (benim === cizSira) ciz(); });
      return;
    }
    const r = ara(q);
    if (!r || !r.terimler.length) {
      kap.innerHTML = '<div class="mt-durum">En az iki harfli bir kelime yaz.</div>';
      if (sayac) sayac.textContent = '';
      return;
    }
    const toplam = r.dogrudan.length + r.genis.length;
    if (sayac) sayac.textContent = toplam ? toplam + ' kitap · alaka sırasıyla' : '';   // kısa: 320 px'te kesilmesin
    if (!toplam) {
      kap.innerHTML = '<div class="bos mt-bos"><p>Özetlerde ve notlarda bu kelimelerin hepsini birlikte taşıyan kitap yok.</p>' +
        '<small>Daha az kelimeyle ya da kelimenin yalın hâliyle dene ("kitabı" yerine "kitap").</small></div>';
      return;
    }
    const sorgu = r.terimler.map(t => ({ t, v: varyantlar(t) }));
    let html = r.dogrudan.map(s => satirHtml(s, false, sorgu)).join('');
    if (r.genis.length) html += '<div class="mt-ara-baslik">' + (r.dogrudan.length ? 'Ayrıca: ' : '') +
      'kelimeler aynı kitapta ama farklı paragraflarda</div>' + r.genis.map(s => satirHtml(s, true, sorgu)).join('');
    kap.innerHTML = html;
  }

  /* ---------------- mod anahtarı ---------------- */
  const MOD_ANAHTAR = 'kk_metinara_mod_v1';   // kişisel görünüm tercihi — senkrona/yedeğe girmez
  let modAcik = false;
  try { modAcik = localStorage.getItem(MOD_ANAHTAR) === '1'; } catch (e) { modAcik = false; }
  function aktif() { return modAcik; }
  function secenekTazele() {
    const kutu = document.getElementById('mtSecenek');
    const dug = document.getElementById('mtModDugme');
    const ara = document.getElementById('arama');
    if (!kutu || !dug) return;
    const rafta = !DURUM() || DURUM().sekme === 'raf';
    kutu.hidden = !(rafta && (modAcik || (ara && ara.value.trim())));
    dug.setAttribute('aria-pressed', modAcik ? 'true' : 'false');
    dug.classList.toggle('mt-acik', modAcik);
    if (ara) ara.placeholder = modAcik ? 'Özetlerde ve notlarda ara…' : 'Kitap, yazar, etiket ara…';
  }
  function modYaz(acik) {
    modAcik = !!acik;
    try { modAcik ? localStorage.setItem(MOD_ANAHTAR, '1') : localStorage.removeItem(MOD_ANAHTAR); } catch (e) { /* özel kip — tercih yalnız bu oturumda */ }
    secenekTazele();
    if (typeof window.listeCiz === 'function') window.listeCiz();
    if (modAcik) hazirla().catch(() => {});
  }
  function sonucAc(id, kay) {
    if (typeof window.detayAc !== 'function') return;
    window.detayAc(id);
    if (kay === 'm' || kay === 'o') {
      DURUM().metinSekme = kay === 'o' ? 'onto' : 'ozet';
      window.detayAc(id);   // aynı id: geçici durum sıfırlanmaz, yalnız sekme seçimiyle yeniden çizilir
    }
    requestAnimationFrame(() => {
      const hedef = (kay === 'm' || kay === 'o')
        ? (document.getElementById('dMetinBlok') || document.getElementById('dOzetBlok'))
        : document.querySelector('#detayIcerik .not-kart[data-nid="' + (window.CSS && CSS.escape ? CSS.escape(kay.slice(2)) : kay.slice(2)) + '"]');
      if (!hedef) return;
      try { hedef.scrollIntoView({ block: 'start' }); } catch (e) { /* eski motor — konum önemsiz */ }
      hedef.classList.add('mt-vurgu');
      setTimeout(() => hedef.classList.remove('mt-vurgu'), 2200);
    });
  }
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('[data-act^="mt-"]');
    if (!el) return;
    if (el.dataset.act === 'mt-mod') modYaz(!modAcik);
    else if (el.dataset.act === 'mt-ac') sonucAc(el.dataset.id, el.dataset.kay);
  });
  const araKutu = document.getElementById('arama');
  if (araKutu) araKutu.addEventListener('input', secenekTazele);
  secenekTazele();
  if (modAcik && DURUM() && DURUM().arama && typeof window.listeCiz === 'function') window.listeCiz();

  window.__mt = {
    aktif, ciz, ara, hazirla, degisti, modYaz, secenekTazele,
    get asama() { return D.asama; },
    get ilerleme() { return D.ilerleme; },
    olcum: () => Object.assign({ belge: D.ms ? D.ms.documentCount : 0 }, D.olcum),
    kaydetSimdi: () => { clearTimeout(D.kaydetZaman); return kaydet(); },
    /* test/ölçüm kancaları: dil kuralı saf fonksiyonlar */
    dil: { simgele, varyantlar, sorguTerimleri, terimSorgusu },
    temizle,
    _sifirla: () => { D.ms = null; D.imza = {}; D.asama = 'yok'; D.soz = null; D.olcum.guncellenen = 0; }
  };
})();

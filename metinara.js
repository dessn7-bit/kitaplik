/* ===================== metinara.js — v138, v139 =====================
   ÖZETLERDE VE NOTLARDA KELİMEYLE ARAMA (mt- ad alanı) — SAYFA TARAFI.

   v138: eski raf araması özet/ontoloji metninde BİREBİR harf dizisi
   arıyordu ("tanrıların öfkesi" 0, "babasını öldüren" 1 sonuç; 23 Eylül 2026
   yedeği). Bu modül KELİME arar, sonuç alaka sırasıyla (MiniSearch BM25+).
   Ad/yazar araması (normal mod) DEĞİŞMEDİ: yalnız "Özetlerde ve notlarda
   ara" seçeneği açıkken devrede.

   v139 MİMARİ: dizin bir Web Worker'da (metinara-isci.js) yaşar — kurma,
   arama, ek ayıklama denetimi, IndexedDB kaydı ve silme ORADA; sayfa
   yalnız (a) kitap başına imza hesaplar, (b) değişen kitabın metnini
   gönderir, (c) sonucu çizer (eşleşen cümle + vurgu). Gerekçe: v138'de
   dizini kaydetmek (4,6 MB JSON.stringify) ana iş parçacığını masaüstünde
   ≈0,4 sn, işlemci 4× yavaşta 1,7–2,8 sn donduruyordu. Dil kuralları
   metinara-dil.js'te (işçiyle ORTAK; kaynaklar orada).

   KÜTÜPHANE: MiniSearch 7.2.0 (MIT) depoda; yalnız İŞÇİ yükler (sayfa
   açılışında hiçbir şey yüklenmez, dizin ilk metin aramasında kurulur).
   İşçi ve dosyaları sayfanın sürümüyle istenir (?surum=, sw.js tasarımı).

   ---------- DİZİN ----------
   Belge = PARAGRAF: özet (m), ontoloji (o), her not (n:<not id>).
   Sıralama: 1) doğrudan — tüm kelimeler aynı paragrafta (AND, puan);
   2) geniş — aynı kitapta, farklı paragraflarda (ayrı başlık). Hiçbir
   kitapta hepsi yoksa VEYA sonuçları gösterilmez (v138 ölçümü: "ölüm
   korkusu" için 203 kitap); dürüst "bulunamadı". Raf süzgeçleri uygulanır.

   Kalıcılık: IndexedDB kk_metinara_v1, YALNIZ işçide. İmza = özet damgası
   + metin uzunlukları + özet baş/son ve notların FNV izi. Özet yazımı
   (ozBellekKoy) ve her depoKaydet buraya haber verir: dizin açıksa yalnız
   değişen kitap güncellenir. Dizin KAPALIYKEN kitap silinirse (v139): son
   dizinlenen kitap listesi (localStorage kk_metinara_kitaplar_v1 — yalnız
   kimlikler) ile karşılaştırılır, işçi açılıp o kitabın paragrafları dizinden
   ve IDB kaydından HEMEN atılır. Dizin TÜRETİLMİŞ veridir: senkrona, JSON
   yedeğine, otomatik yedeğe girmez. Kitap kaydına alan EKLENMEDİ. */
(function () {
  'use strict';

  const LISTE_ANAHTAR = 'kk_metinara_kitaplar_v1';  // son kaydedilen dizindeki kitap kimlikleri
  const DILIM_KITAP = 25;                           // işçiye bir iletide gönderilen kitap (ileti kopyası küçük kalsın)
  /* EK AYIKLAMA varsayılanı — v139 ÖLÇÜM KAPISININ kararı: KAPALI.
     Kapı kuralı (Kaan, v139): hiçbir aramada ilk 5'teki ilgili sayısı düşmeyecek
     VE toplam artacak. Ölçüm (gerçek kütüphane, 4 + 18 arama, ilk 5 sonuç,
     işaretlemeyi sonucu görmemiş ayrı bir alt ajan kör yaptı — iki koşulun
     sonuçları karışık sırada, hangi koşuldan geldiği yazılmadan): toplam
     ilgili 29 → 38 ARTTI, ama "ölümden sonra hayat" 3 → 1 DÜŞTÜ → kapı
     GEÇMEDİ. Kod duruyor (window.__mt.ayarla({ekAyiklama:true}) ile açılır);
     yeniden açmak için gereken ASKIDA.md'de. */
  const EK_AYIKLAMA_VARSAYILAN = false;

  const DIL = window.__mtDil;
  const DURUM = () => (typeof durum !== 'undefined' ? durum : null);
  const kitaplar = () => ((typeof veri !== 'undefined' && veri && veri.kitaplar) || []);
  function kitapBul(id) { return kitaplar().find(k => k.id === id); }

  /* ---------------- imza + belgeler ---------------- */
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
  function kitapBelgeleri(k) {
    const d = [];
    const ekle = (kay, metin) => DIL.paragraflar(metin).forEach((p, i) =>
      d.push({ id: k.id + '|' + kay + '|' + i, k: k.id, kay, i, metin: p }));
    if (window.__ozet) { ekle('m', window.__ozet.oku(k.id) || k.ozet || ''); ekle('o', window.__ozet.okuOnto(k.id)); }
    (k.notlar || []).forEach(n => { if (n && n.metin) ekle('n:' + n.id, n.metin); });
    return d;
  }
  function imzalar() { const s = {}; kitaplar().forEach(k => { s[k.id] = kitapImza(k); }); return s; }
  function listeYaz(kidler) { try { localStorage.setItem(LISTE_ANAHTAR, JSON.stringify(kidler || [])); } catch (e) { /* kota — bir sonraki aramada eşitlenir */ } }
  function listeOku() { try { const v = JSON.parse(localStorage.getItem(LISTE_ANAHTAR) || 'null'); return Array.isArray(v) ? v : null; } catch (e) { return null; } }

  /* ---------------- işçi ---------------- */
  const D = {
    asama: 'yok', ilerleme: 0, hata: null, soz: null, isci: null, sira: 0, bekleyen: new Map(),
    sonImza: {}, kirli: new Set(), farkZaman: null, ekAyiklama: EK_AYIKLAMA_VARSAYILAN,
    olcum: { kurulumMs: null, yuklemeMs: null, kaynak: null, belge: 0, boyutBayt: null, sonAramaMs: null, guncellenen: 0, kayitMs: null }
  };
  function isciBaslat() {
    if (D.isci) return D.isci;
    const yol = window.__surumluYol ? window.__surumluYol('./metinara-isci.js') : './metinara-isci.js';
    D.isci = new Worker(yol);
    D.isci.onmessage = e => {
      const d = e.data || {};
      if (d.tur === 'kaydedildi') { listeYaz(d.kidler); D.olcum.boyutBayt = d.boyut; D.olcum.kayitMs = d.ms; return; }
      const b = D.bekleyen.get(d.id);
      if (!b) return;
      D.bekleyen.delete(d.id);
      d.tamam ? b.coz(d) : b.kir(new Error(d.hata || 'işçi hatası'));
    };
    D.isci.onerror = e => {
      D.bekleyen.forEach(b => b.kir(new Error(e.message || 'işçi çöktü'))); D.bekleyen.clear();
      D.asama = 'hata'; D.hata = String(e.message || 'işçi çöktü'); D.soz = null; D.isci = null;
    };
    return D.isci;
  }
  function iste(tur, ek) {
    const isci = isciBaslat();
    const id = ++D.sira;
    return new Promise((coz, kir) => { D.bekleyen.set(id, { coz, kir }); isci.postMessage(Object.assign({ id, tur }, ek || {})); });
  }
  const bekle = ms => new Promise(r => setTimeout(r, ms));
  async function ozetHazirBekle() { for (let i = 0; i < 200 && window.__ozet && !window.__ozet.hazir; i++) await bekle(50); }

  async function dizinle(kidler, ilerlemeYaz) {
    for (let i = 0; i < kidler.length; i += DILIM_KITAP) {
      const paket = kidler.slice(i, i + DILIM_KITAP).map(kid => kitapBul(kid)).filter(Boolean)
        .map(k => ({ kid: k.id, imza: kitapImza(k), belgeler: kitapBelgeleri(k) }));
      if (paket.length) { const r = await iste('dizinle', { kitaplar: paket }); D.olcum.belge = r.toplam; }
      D.olcum.guncellenen += paket.length;
      if (ilerlemeYaz) D.ilerleme = Math.min(1, (i + DILIM_KITAP) / kidler.length);
    }
  }
  async function hazirla() {
    if (D.asama === 'hazir') return;
    if (D.soz) return D.soz;
    D.soz = (async () => {
      D.asama = 'yukleniyor'; D.ilerleme = 0; D.hata = null;
      await ozetHazirBekle();
      D.kirli.clear();
      const im = imzalar();
      const r = await iste('ac', { imzalar: im });
      D.olcum.kaynak = r.kaynak; D.olcum.yuklemeMs = r.yuklemeMs;
      D.asama = 'kuruluyor';
      const t0 = performance.now();
      await dizinle(r.gerekli, true);
      if (r.kaynak === 'kurulum') D.olcum.kurulumMs = Math.round(performance.now() - t0);
      D.sonImza = im;
      D.asama = 'hazir'; D.ilerleme = 1;
    })().catch(e => { D.asama = 'hata'; D.hata = String(e && e.message || e); D.soz = null; throw e; });
    return D.soz;
  }

  /* Değişiklik bildirimi (ozBellekKoy + depoKaydet). Dizin AÇIKSA: imza farkı
     olan kitaplar yeniden dizinlenir, silinenler atılır — hepsi işçide.
     Dizin KAPALIYKEN: yalnız SİLİNEN kitap aranır (son dizin listesine göre);
     varsa işçi açılır, o kitap dizinden ve IDB'den hemen atılır. */
  function degisti(id) {
    if (id) D.kirli.add(String(id));
    clearTimeout(D.farkZaman);
    D.farkZaman = setTimeout(() => { esitle().catch(e => { if (window._iz) window._iz('mt-esitle', e); }); }, 400);
  }
  async function esitle() {
    const canli = new Set(kitaplar().map(k => k.id));
    if (D.asama !== 'hazir') {
      /* Dizin kapalıyken "kirli" biriktirilmez: açılıştaki özet yüklemesi her
         kitap için ozBellekKoy çağırır; kurulum zaten imzayla karşılaştırır. */
      D.kirli.clear();
      if (D.soz) return;   // kurulum sürüyor — o zaten şimdiki hâli alır
      const liste = listeOku();
      const silinen = liste ? liste.filter(kid => !canli.has(kid)) : [];
      if (!silinen.length) return;
      const r = await iste('sil', { kidler: silinen });
      listeYaz(r.kidler);
      /* dizin kapalıydı: işçi yalnız silme için açıldı — belleği bırak */
      if (D.asama !== 'hazir' && !D.soz && D.isci) { D.isci.terminate(); D.isci = null; }
      return;
    }
    const im = imzalar();
    const silinen = Object.keys(D.sonImza).filter(kid => !canli.has(kid));
    const degisen = Object.keys(im).filter(kid => im[kid] !== D.sonImza[kid] || D.kirli.has(kid));
    D.kirli.clear();
    if (silinen.length) { const r = await iste('sil', { kidler: silinen }); listeYaz(r.kidler); }
    if (degisen.length) await dizinle(degisen, false);
    D.sonImza = im;
  }

  /* ---------------- arama ---------------- */
  async function ara(q) {
    if (D.asama !== 'hazir') await hazirla();
    const r = await iste('ara', { q, ekAyiklama: D.ekAyiklama });
    D.olcum.sonAramaMs = r.ms;
    const uyar = s => { const kb = kitapBul(s.k); return !!kb && (typeof rafSuzgec !== 'function' || rafSuzgec(kb).hepsi); };
    const tset = s => Object.assign({}, s, { terimler: new Set(s.terimler) });
    return { terimler: r.terimler, kokler: r.kokler || {}, ms: r.ms,
      dogrudan: r.dogrudan.filter(uyar).map(tset), genis: r.genis.filter(uyar).map(tset) };
  }

  /* ---------------- gösterim ---------------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const yalinMd = s => String(s || '').replace(/\*\*|__|`/g, '');
  function paragrafMetni(sonuc) {
    const k = kitapBul(sonuc.k); if (!k) return '';
    let metin = '';
    if (sonuc.kay === 'm') metin = (window.__ozet.oku(k.id) || k.ozet || '');
    else if (sonuc.kay === 'o') metin = window.__ozet.okuOnto(k.id);
    else { const n = (k.notlar || []).find(x => 'n:' + x.id === sonuc.kay); metin = n ? n.metin : ''; }
    return DIL.paragraflar(metin)[sonuc.i] || '';
  }
  /* Eşleşen sözcükleri <mark>'lar; bir cümlede tüm sorgu kelimeleri yoksa
     eksik kelimeyi taşıyan ikinci cümle eklenir (en çok iki). Önek
     eşleşmesinde işçi belgedeki GERÇEK terimi döndürür (terimler). */
  function cumleHtml(paragraf, terimSet, sorgu) {
    const p = yalinMd(paragraf);
    const kel = DIL.simgele(p).filter(x => terimSet.has(x.t));
    const cumleler = [];
    const sonlar = /[.!?…]+["”»)]?(?=\s|$)/g; let m, bas0 = 0;
    while ((m = sonlar.exec(p))) { const son = m.index + m[0].length; if (son > bas0) cumleler.push({ bas: bas0, son }); bas0 = son; }
    if (bas0 < p.length && p.slice(bas0).trim()) cumleler.push({ bas: bas0, son: p.length });
    cumleler.forEach(c => { while (c.bas < c.son && /\s/.test(p[c.bas])) c.bas++; });
    if (!cumleler.length) cumleler.push({ bas: 0, son: p.length });
    const kimin = x => sorgu.findIndex(q => x.t.indexOf(q.t) === 0 || q.v.some(v => x.t.indexOf(v) === 0));
    const kapsar = c => new Set(kel.filter(x => x.bas >= c.bas && x.son <= c.son).map(kimin));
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
    if (!DIL.sorguTerimleri(q).length) {
      kap.innerHTML = '<div class="mt-durum">En az iki harfli bir kelime yaz.</div>';
      if (sayac) sayac.textContent = '';
      return;
    }
    ara(q).then(r => {
      if (benim !== cizSira || !aktif()) return;   // bu arada yeni tuşa basıldı — bayat sonucu çizme
      const toplam = r.dogrudan.length + r.genis.length;
      if (sayac) sayac.textContent = toplam ? toplam + ' kitap · alaka sırasıyla' : '';   // kısa: 320 px'te kesilmesin
      if (!toplam) {
        kap.innerHTML = '<div class="bos mt-bos"><p>Özetlerde ve notlarda bu kelimelerin hepsini birlikte taşıyan kitap yok.</p>' +
          '<small>Daha az kelimeyle dene.</small></div>';
        return;
      }
      const sorgu = r.terimler.map(t => ({ t, v: DIL.varyantlar(t).concat(r.kokler[t] ? [r.kokler[t]].concat(DIL.varyantlar(r.kokler[t])) : []) }));
      let html = r.dogrudan.map(s => satirHtml(s, false, sorgu)).join('');
      if (r.genis.length) html += '<div class="mt-ara-baslik">' + (r.dogrudan.length ? 'Ayrıca: ' : '') +
        'kelimeler aynı kitapta ama farklı paragraflarda</div>' + r.genis.map(s => satirHtml(s, true, sorgu)).join('');
      kap.innerHTML = html;
    }, e => {
      if (benim !== cizSira) return;
      kap.innerHTML = '<div class="mt-durum">Arama yapılamadı: ' + esc(e && e.message) + '</div>';
    });
  }

  /* ---------------- mod anahtarı ---------------- */
  const MOD_ANAHTAR = 'kk_metinara_mod_v1';   // kişisel görünüm tercihi — senkrona/yedeğe girmez
  let modAcik = false;
  try { modAcik = localStorage.getItem(MOD_ANAHTAR) === '1'; } catch (e) { modAcik = false; }
  function aktif() { return modAcik; }
  function secenekTazele() {
    const kutu = document.getElementById('mtSecenek');
    const dug = document.getElementById('mtModDugme');
    const araK = document.getElementById('arama');
    if (!kutu || !dug) return;
    const rafta = !DURUM() || DURUM().sekme === 'raf';
    kutu.hidden = !(rafta && (modAcik || (araK && araK.value.trim())));
    dug.setAttribute('aria-pressed', modAcik ? 'true' : 'false');
    dug.classList.toggle('mt-acik', modAcik);
    if (araK) araK.placeholder = modAcik ? 'Özetlerde ve notlarda ara…' : 'Kitap, yazar, etiket ara…';
  }
  function modYaz(acik) {
    modAcik = !!acik;
    try { modAcik ? localStorage.setItem(MOD_ANAHTAR, '1') : localStorage.removeItem(MOD_ANAHTAR); } catch (e) { /* özel kip */ }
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
      try { hedef.scrollIntoView({ block: 'start' }); } catch (e) { /* eski motor */ }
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

  /* "Kütüphaneyi boşalt": dizin özet/not metninin türetilmiş kopyası — kalmasın. */
  async function temizle() {
    D.asama = 'yok'; D.soz = null; D.sonImza = {};
    try { await iste('temizle'); } catch (e) { /* işçi açılamadı — veritabanı aşağıda doğrudan silinir */ }
    if (D.isci) { D.isci.terminate(); D.isci = null; }
    try { localStorage.removeItem(LISTE_ANAHTAR); } catch (e) { /* özel kip */ }
    await new Promise(c => { try { const r = indexedDB.deleteDatabase('kk_metinara_v1'); r.onsuccess = r.onerror = r.onblocked = () => c(); } catch (e) { c(); } });
  }

  window.__mt = {
    aktif, ciz, ara, hazirla, degisti, modYaz, secenekTazele, temizle,
    get asama() { return D.asama; },
    get ilerleme() { return D.ilerleme; },
    get isciAcik() { return !!D.isci; },
    olcum: () => Object.assign({}, D.olcum),
    isciOlcum: () => iste('olcum').then(r => r.olcum),
    kaydetSimdi: () => iste('kaydet').then(r => { if (r.kidler) listeYaz(r.kidler); D.olcum.boyutBayt = r.boyut; D.olcum.kayitMs = r.ms; return r; }),
    ayarla: a => { if (a && 'ekAyiklama' in a) D.ekAyiklama = !!a.ekAyiklama; },
    get ekAyiklama() { return D.ekAyiklama; },
    dil: DIL,
    /* ölçüm kancası: sorgunun ilk n sonucu düz metin (kitap, bölüm, eşleşen cümle) */
    _satirlar: async (q, n) => {
      const r = await ara(q);
      const sorgu = r.terimler.map(t => ({ t, v: DIL.varyantlar(t).concat(r.kokler[t] ? [r.kokler[t]].concat(DIL.varyantlar(r.kokler[t])) : []) }));
      const kap = document.createElement('div');
      const hepsi = r.dogrudan.map(s => [s, false]).concat(r.genis.map(s => [s, true])).slice(0, n || 5);
      return { kokler: r.kokler, dogrudan: r.dogrudan.length, genis: r.genis.length, satirlar: hepsi.map(([s, g]) => {
        kap.innerHTML = satirHtml(s, g, sorgu);
        const b = kap.firstElementChild;
        return b ? { id: s.k, kitap: b.querySelector('.mt-kitap').textContent, bolum: b.querySelector('.mt-bolum').textContent,
          cumle: b.querySelector('.mt-cumle').textContent, terimler: [...s.terimler] } : null;
      }).filter(Boolean) };
    },
    _sifirla: () => { if (D.isci) D.isci.terminate(); D.isci = null; D.asama = 'yok'; D.soz = null; D.olcum.guncellenen = 0; }
  };
})();

/* baski.js — BASKI TUTARLILIK DENETİMİ + YANLIŞ BASKI KAPAĞI TAZELEME (v137).
   Ad alanı: bd- (sınıf / data-act), bd (id).

   DENETİM AĞSIZDIR ve HİÇBİR KAYDI DEĞİŞTİRMEZ: yalnız okur, liste üretir.
   Kendiliğinden çalışmaz — Ayarlar ▸ Zenginleştir ▸ "Baskı denetimi" düğmesi.
   Kayıt şemasına alan EKLEMEZ; bulgular kayda yazılmaz, bellekte durur ve
   JSON olarak indirilebilir.

   ÜÇ KONTROL
   (a) ISBN ÖNEKİ ↔ YAYINEVİ. Bir ISBN'in yayıncı öneki (ör. 978-975-07) kaç
       hanedir sorusu ezberden yanıtlanmaz: International ISBN Agency'nin
       yayımladığı aralık kurallarından okunur (veri/isbn-aralik.json — üreten
       betik ve kaynak adresi veri/_isbn_aralik_uret.js içinde). Önek →
       yayınevi eşlemesi HAZIR BİR LİSTEDEN GELMEZ, kullanıcının kendi
       kayıtlarından öğrenilir: aynı öneki taşıyan kayıtların yayınevi adları
       kümelenir (zengin.js metinCelisir: biri diğerini kapsıyorsa aynı ad —
       "Can" / "Can Yayınları"); en büyük küme, kalanların her birinden kesin
       büyükse ÇOĞUNLUK sayılır ve azınlıktaki kayıtlar "gözden geçir" olur.
       Bu bir HÜKÜM DEĞİL İŞARETTİR: yayınevi devralmaları ve alt markalar
       aynı öneki farklı adla meşru biçimde taşır. Tek kayıtlı önek ve
       çoğunluğu olmayan (eşit bölünmüş) önek işaretlenmez. Yayınevi ya da
       ISBN'i boş kayıt bu kontrole girmez.
   (b) YIL ↔ ISBN DÖNEMİ. 978-605 / 978-625 önekli (13 haneli) ISBN taşıyan
       kayıtta yıl ISBN13_YIL'dan küçükse işaretlenir: o ISBN o yılda var
       olamaz, yıl büyük olasılıkla özgün eserin yılıdır. Yıl boşsa İŞARETLENMEZ
       (63 kayıtta yıl bilerek boş).
   (c) KAPAK ↔ ISBN. Kapak adresinde bir ISBN geçiyorsa ve bu, kaydın kendi
       ISBN'i (ISBN-10 ↔ ISBN-13 dönüşümü dâhil) değilse işaretlenir: kapak
       başka bir baskınındır. Kaydın ISBN'i boşsa İŞARETLENMEZ (13 kayıtta
       ISBN bilerek boş).
   (d) KAPAK YER TUTUCU (v140) — AĞLI, bu yüzden AYRI DÜĞMEYLE ("Kapakları
       yükleyip yer tutucu ara"); (a)–(c) ağsız kalır. Her uzak kapak,
       listedeki gibi Referer'siz (no-referrer) ve aynı adresle (kapakSrc)
       yüklenir; yüklenen görsel çekirdeğin KAPAK_YER_TUTUCU ölçütüne (adres
       kökü + boyut; ölçümleri index.html'de) uyarsa işaretlenir. Yükleme
       hatası (404 / ağ) işaret değildir, ayrı sayılır. Kendi fotoğrafı olan
       kitap (kapakYerel) atlanır: ekranda görünen kapak fotoğraftır.

   KAPAK TAZELEME (tek yazan yol; kullanıcı düğmeye basınca)
   (c) bulgularında kaydın kendi ISBN'iyle kapak aranır: önce Open Library
   (?default=false → 404 = kapak yok), bulunamazsa mevcut zincirin ISBN
   anahtarlı halkaları (zengin.js kapakIsbnIle: Google Books isbn: sorgusu,
   1000Kitap /isbn). Başlık aramasına DÜŞÜLMEZ. Kendi ISBN'iyle kapak
   bulunamazsa ESKİ KAPAK OLDUĞU GİBİ KALIR. Başlamadan önce otomatik yerel
   yedek (otoyedek.js) alınır; alınamazsa tazeleme başlamaz. Değişiklikler
   tek dokunuşla geri alınır (cihaz-yerel defter: eski ↔ yeni adres). Yazım
   mevcut yoldur: kitabın `kapak` alanı + depoKaydet (senkron damgası). */
(function(){
  'use strict';
  /* ISBN-13'ün kullanıma girdiği yıl.
     KAYNAK: International ISBN Agency, "What is an ISBN?" —
     https://www.isbn-international.org/content/what-isbn/10 :
     "ISBNs were 10 digits in length up to the end of December 2006, but since
     1 January 2007 they now always consist of 13 digits." (okundu 2026-11-13) */
  const ISBN13_YIL = 2007;
  /* (b)'nin baktığı önekler: görev tanımı (v137) — 978-605 ve 978-625. */
  const YIL_ONEKLER = ['978605', '978625'];
  const GERI_ANAHTAR = 'kk_bd_kapak_geri_v1';   // cihaz-yerel: { t, kayitlar: { id: { eski, yeni } } }
  const KONTROL_AD = { 'onek-yayinevi': 'ISBN öneki ↔ yayınevi', 'yil-isbn': 'Yıl ↔ ISBN dönemi', 'kapak-isbn': 'Kapak ↔ ISBN',
    'kapak-yer-tutucu': 'Kapak yer tutucu' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function bildir(m){ if(typeof toast === 'function') toast(m); }
  function bekle(ms){ return new Promise(r => setTimeout(r, ms)); }

  /* ---------- ISBN ---------- */
  function isbnTemizle(s){ return String(s || '').replace(/[^0-9Xx]/g, '').toUpperCase(); }
  function isbnGecerli(s){
    const B = window.__barkod;
    if(B && typeof B.isbnGecerli === 'function') return B.isbnGecerli(s);
    return false;
  }
  /* ISBN-10 → 978 önekli ISBN-13 (sağlama hanesi yeniden hesaplanır);
     geçerli ISBN-13 aynen; geçersiz / boş → ''. */
  function isbn13(s){
    const t = isbnTemizle(s);
    if(!isbnGecerli(t)) return '';
    if(t.length === 13) return t;
    const g = '978' + t.slice(0, 9);
    let top = 0;
    for(let i = 0; i < 12; i++) top += (+g[i]) * (i % 2 ? 3 : 1);
    return g + ((10 - (top % 10)) % 10);
  }
  function kuralBul(kurallar, yedi){
    for(const k of (kurallar || [])) if(yedi >= k[0] && yedi <= k[1]) return k[2];
    return 0;
  }
  /* ISBN-13 → { ean, grup, yayinci, onek: '978-975-07' } ya da null (aralık
     tanımsız). Tablo: International ISBN Agency Range Message. */
  function onekCoz(i13, tablo){
    if(!i13 || i13.length !== 13 || !tablo) return null;
    const ean = i13.slice(0, 3), govde = i13.slice(3, 12);
    const yedi = s => +((s + '0000000').slice(0, 7));
    const gU = kuralBul(tablo.ean[ean], yedi(govde));
    if(!gU) return null;
    const grup = govde.slice(0, gU), kalan = govde.slice(gU);
    const yU = kuralBul(tablo.grup[ean + '-' + grup], yedi(kalan));
    if(!yU || yU >= kalan.length) return null;
    const yayinci = kalan.slice(0, yU);
    return { ean, grup, yayinci, onek: ean + '-' + grup + '-' + yayinci };
  }
  let tabloSoz = null;
  function tabloYukle(){
    if(!tabloSoz) tabloSoz = fetch(window.__surumluYol ? window.__surumluYol('./veri/isbn-aralik.json') : './veri/isbn-aralik.json').then(r => {
      if(!r.ok) throw new Error('isbn-aralik ' + r.status);
      return r.json();
    }).catch(e => { tabloSoz = null; throw e; });
    return tabloSoz;
  }
  /* Kapak adresindeki ISBN (ISBN-13 biçimine çevrilmiş) ya da ''.
     (1) /isbn/<ISBN> yolu (Open Library kapak adresi biçimi) — 10 ya da 13 hane;
     (2) adresin herhangi bir yerinde, iki yanı rakam olmayan, 978/979 ile
         başlayan ve SAĞLAMASI TUTAN 13 hane. Yolsuz 10 hane ISBN sayılmaz:
         sıradan bir ürün numarası da 10 hane olabilir. */
  function kapakIsbn(u){
    const s = String(u || '');
    const m = s.match(/\/isbn\/(\d{13}|\d{9}[\dXx])(?![\dXx])/i);
    if(m){ const c = isbn13(m[1]); if(c) return c; }
    const re = /(?:^|\D)(97[89]\d{10})(?!\d)/g;
    let e;
    while((e = re.exec(s))){ const c = isbn13(e[1]); if(c) return c; re.lastIndex = e.index + 1; }
    return '';
  }
  /* İki yayınevi yazımı AYNI AD mı? Amaç yanlış işareti azaltmak:
     (1) zengin.js metinCelisir — biri diğerini kapsıyorsa aynı ("Can" / "Can
         Yayınları");
     (2) kısa adın bütün sözcükleri uzun adda geçiyorsa aynı ("Can Yayınları" /
         "Can Sanat Yayınları", "İş Bankası Kültür Yayınları" / "Türkiye İş
         Bankası Kültür Yayınları").
     Sözcük sırası ve ek sözcük farkı işaret ÜRETMEZ; ortak sözcüğü olmayan
     iki ad ("Can Yayınları" / "Everest Yayınları") ayrı kalır. */
  function yayineviAyni(a, b){
    const Z = window.__zengin;
    if(!Z || typeof Z.metinCelisir !== 'function' || typeof Z.kunyeKatla !== 'function')
      return String(a).trim().toLocaleLowerCase('tr') === String(b).trim().toLocaleLowerCase('tr');
    if(!Z.metinCelisir(a, b)) return true;
    const x = Z.kunyeKatla(a).split(' ').filter(Boolean), y = Z.kunyeKatla(b).split(' ').filter(Boolean);
    const kisa = x.length <= y.length ? x : y, uzun = new Set(x.length <= y.length ? y : x);
    return kisa.length > 0 && kisa.every(s => uzun.has(s));
  }

  /* ---------- DENETİM (saf: kitap dizisi + tablo → bulgular) ---------- */
  function denetle(kitaplar, tablo){
    const bulgular = [];
    const ozet = { kitapSayi: 0, onekYayinevi: 0, yilIsbn: 0, kapakIsbn: 0,
      onekSayi: 0, tekKayitliOnek: 0, cogunluksuzOnek: 0, isbnsiz: 0, yilsiz: 0, onekCozulemeyen: 0 };
    const liste = (kitaplar || []).filter(k => k && typeof k === 'object');
    ozet.kitapSayi = liste.length;
    const temel = k => ({ kitapId: String(k.id), ad: String(k.ad || ''), yazar: String(k.yazar || ''),
      isbn: String(k.isbn || ''), yayinevi: String(k.yayinevi || ''), yil: k.yil || null, kapak: k.kapak || null });
    const onekler = new Map();   // onek -> [{k, yayinevi}]
    for(const k of liste){
      const i13 = isbn13(k.isbn);
      if(!String(k.isbn || '').trim()) ozet.isbnsiz++;
      if(!k.yil) ozet.yilsiz++;
      /* (a) hazırlık */
      const yayinevi = String(k.yayinevi || '').trim();
      if(i13 && yayinevi){
        const o = onekCoz(i13, tablo);
        if(!o) ozet.onekCozulemeyen++;
        else{ if(!onekler.has(o.onek)) onekler.set(o.onek, []); onekler.get(o.onek).push({ k, yayinevi }); }
      }
      /* (b) yıl ↔ ISBN dönemi — yalnız kayıttaki ISBN'in KENDİSİ 13 haneyse */
      const yil = parseInt(k.yil) || 0;
      if(yil && i13 && isbnTemizle(k.isbn).length === 13 && YIL_ONEKLER.indexOf(i13.slice(0, 6)) >= 0 && yil < ISBN13_YIL){
        ozet.yilIsbn++;
        bulgular.push(Object.assign(temel(k), { kontrol: 'yil-isbn', deger: 'yıl ' + yil + ' · ISBN ' + k.isbn,
          neden: i13.slice(0, 3) + '-' + i13.slice(3, 6) + ' önekli 13 haneli ISBN ' + ISBN13_YIL +
            '\'den önce verilemez (ISBN-13 1 Ocak ' + ISBN13_YIL + '\'de kullanıma girdi); ' + yil +
            ' büyük olasılıkla bu baskının değil özgün eserin yılı.' }));
      }
      /* (c) kapak ↔ ISBN — kaydın ISBN'i boş ya da geçersizse karşılaştırma yok */
      if(i13 && k.kapak){
        const kI = kapakIsbn(k.kapak);
        if(kI && kI !== i13){
          ozet.kapakIsbn++;
          bulgular.push(Object.assign(temel(k), { kontrol: 'kapak-isbn', deger: String(k.kapak), kapakIsbn: kI, kendiIsbn13: i13,
            neden: 'Kapak adresindeki ISBN (' + kI + ') kaydın kendi ISBN\'i (' + i13 + ') değil — kapak başka bir baskıya ait.' }));
        }
      }
    }
    /* (a) çoğunluk */
    ozet.onekSayi = onekler.size;
    for(const [onek, uyeler] of onekler){
      if(uyeler.length < 2){ ozet.tekKayitliOnek++; continue; }
      const kumeler = [];   // [{ ad, uyeler: [] }] — ad: kümenin ilk görülen yazımı
      for(const u of uyeler){
        const kume = kumeler.find(c => yayineviAyni(c.ad, u.yayinevi));
        if(kume) kume.uyeler.push(u); else kumeler.push({ ad: u.yayinevi, uyeler: [u] });
      }
      if(kumeler.length < 2) continue;
      kumeler.sort((x, y) => y.uyeler.length - x.uyeler.length);
      if(kumeler[0].uyeler.length === kumeler[1].uyeler.length){ ozet.cogunluksuzOnek++; continue; }
      const cog = kumeler[0];
      for(const kume of kumeler.slice(1)) for(const u of kume.uyeler){
        ozet.onekYayinevi++;
        bulgular.push(Object.assign(temel(u.k), { kontrol: 'onek-yayinevi', deger: 'yayınevi ' + u.yayinevi + ' · ISBN ' + u.k.isbn,
          onek, cogunlukYayinevi: cog.ad, cogunlukSayi: cog.uyeler.length, onekKayitSayi: uyeler.length,
          neden: 'Gözden geçir: ' + onek + ' önekini taşıyan ' + uyeler.length + ' kaydının ' + cog.uyeler.length +
            '\'inde yayınevi "' + cog.ad + '", bu kayıtta "' + u.yayinevi + '". Bu bir hüküm değil işarettir — ' +
            'yayınevi devralmaları ve alt markalar aynı öneki farklı adla taşıyabilir.' }));
      }
    }
    for(const b of bulgular) b.kontrolAd = KONTROL_AD[b.kontrol];
    const sira = { 'kapak-isbn': 0, 'kapak-yer-tutucu': 1, 'yil-isbn': 2, 'onek-yayinevi': 3 };
    bulgular.sort((x, y) => (sira[x.kontrol] - sira[y.kontrol]) || x.ad.localeCompare(y.ad, 'tr'));
    return { ozet, bulgular };
  }

  /* ---------- durum ---------- */
  let son = null;            // { tarih, ozet, bulgular, aralikTarih }
  let kapakDurum = {};       // kitapId -> { durum: 'yazildi'|'bulunamadi'|'olculemedi'|'degismis', kaynak }
  let kosuyor = false, durdur = false, ilerleme = null;

  async function denetimCalistir(){
    let tablo;
    try{ tablo = await tabloYukle(); }
    catch(e){ bildir('ISBN aralık tablosu okunamadı — denetim çalışmadı'); return null; }
    const s = denetle(veri.kitaplar, tablo);
    son = { tarih: new Date().toISOString(), ozet: s.ozet, bulgular: s.bulgular, aralikTarih: tablo.tarih || '' };
    kapakDurum = {};
    yt = null;
    return son;
  }

  /* ---------- (d) KAPAK YER TUTUCU TARAMASI (ağlı, düğmeyle) ---------- */
  let yt = null;   // { toplam, bakilan, bulunan, yuklenemeyen, atlanan, kosuyor, durdu }
  /* Görseli listedeki gibi yükler: Referer'siz, kapakSrc süzgecinden geçmiş adres.
     Zaman aşımı YOK (ölçülmemiş bir eşik koymamak için): tarayıcı her yüklemeyi
     load ya da error ile bitirir; kullanıcı Durdur'la kesebilir. */
  function gorselOlc(src){
    return new Promise(coz => {
      const im = new Image();
      im.onload = () => coz({ durum: 'yuklendi', w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => coz({ durum: 'yuklenemedi' });
      im.referrerPolicy = 'no-referrer';
      im.src = src;
    });
  }
  function ytAdaylar(){
    return (veri.kitaplar || []).filter(k => k && !k.kapakYerel && /^https?:\/\//i.test(String(k.kapak || '')));
  }
  async function yerTutucuTara(){
    if(!son || kosuyor) return null;
    const hedef = son;
    const tutucuMu = window.kapakYerTutucuMu, kaynak = window.kapakSrc || (u => u);
    if(typeof tutucuMu !== 'function'){ bildir('Yer tutucu ölçütü yüklenemedi'); return null; }
    const liste = ytAdaylar();
    const atlanan = (veri.kitaplar || []).filter(k => k && k.kapakYerel && k.kapak).length;
    /* yeniden tarama: önceki (d) bulguları silinir, tek sonuç kalır */
    hedef.bulgular = hedef.bulgular.filter(b => b.kontrol !== 'kapak-yer-tutucu');
    yt = { toplam: liste.length, bakilan: 0, bulunan: 0, yuklenemeyen: 0, atlanan, kosuyor: true, durdu: false };
    kosuyor = true; durdur = false;
    ciz();
    try{
      for(const k of liste){
        if(durdur || son !== hedef){ yt.durdu = true; break; }
        const adres = String(k.kapak);
        const src = kaynak(adres);
        const o = await gorselOlc(src);
        if(o.durum === 'yuklenemedi') yt.yuklenemeyen++;
        else{
          const tur = tutucuMu(src, o.w, o.h);
          /* await sonrası: kayıt bu arada değiştiyse işaretlenmez */
          const taze = (veri.kitaplar || []).find(x => String(x.id) === String(k.id));
          if(tur && taze && taze.kapak === adres){
            const t = (window.KAPAK_YER_TUTUCU || []).find(x => x.tur === tur);
            yt.bulunan++;
            hedef.bulgular.push({ kitapId: String(k.id), ad: String(k.ad || ''), yazar: String(k.yazar || ''),
              isbn: String(k.isbn || ''), yayinevi: String(k.yayinevi || ''), yil: k.yil || null, kapak: adres,
              kontrol: 'kapak-yer-tutucu', kontrolAd: KONTROL_AD['kapak-yer-tutucu'], deger: adres,
              yerTutucu: tur, boyut: o.w + '×' + o.h,
              neden: 'Bu adres gerçek kapak yerine ' + (t ? t.ad : tur) + ' veriyor (' + o.w + '×' + o.h +
                '). Listede kapaksız gösteriliyor (kesikli çerçeve); kayıt değiştirilmedi.' });
          }
        }
        yt.bakilan++;
        ciz();
      }
      const sira = { 'kapak-isbn': 0, 'kapak-yer-tutucu': 1, 'yil-isbn': 2, 'onek-yayinevi': 3 };
      hedef.bulgular.sort((x, y) => (sira[x.kontrol] - sira[y.kontrol]) || x.ad.localeCompare(y.ad, 'tr'));
      bildir(yt.bakilan + ' kapak yüklendi: ' + yt.bulunan + ' yer tutucu, ' + yt.yuklenemeyen + ' yüklenemedi');
      return Object.assign({}, yt);
    }finally{
      yt.kosuyor = false;
      kosuyor = false;
      ciz();
    }
  }
  function disaGovde(){
    if(!son) return null;
    return { tur: 'pinakes-baski-denetimi', surum: 1, tarih: son.tarih,
      kaynaklar: { isbn13Yil: ISBN13_YIL + ' — International ISBN Agency, https://www.isbn-international.org/content/what-isbn/10',
        isbnAralik: 'International ISBN Agency Range Message, ' + son.aralikTarih,
        kapakYerTutucu: 'adres kökü + görsel boyutu, ölçüm 1–2 Aralık 2026 (index.html KAPAK_YER_TUTUCU)' },
      ozet: son.ozet,
      yerTutucuTarama: yt ? { toplam: yt.toplam, bakilan: yt.bakilan, bulunan: yt.bulunan,
        yuklenemeyen: yt.yuklenemeyen, kendiFotografiAtlanan: yt.atlanan, yarida: yt.durdu } : null,
      bulgular: son.bulgular.map(b => Object.assign({}, b, kapakDurum[b.kitapId] && b.kontrol === 'kapak-isbn'
        ? { tazeleme: kapakDurum[b.kitapId] } : {})) };
  }

  /* ---------- KAPAK TAZELEME ---------- */
  function geriOku(){
    try{ const g = JSON.parse(localStorage.getItem(GERI_ANAHTAR)); return (g && g.kayitlar && typeof g.kayitlar === 'object') ? g : null; }
    catch(e){ return null; }
  }
  function geriYaz(g){
    try{ if(g) localStorage.setItem(GERI_ANAHTAR, JSON.stringify(g)); else localStorage.removeItem(GERI_ANAHTAR); return true; }
    catch(e){ window._iz && window._iz('bdGeriYaz', e); return false; }
  }
  /* Open Library'de bu ISBN'in kapağı var mı: 'var' | 'yok' (404) | 'bilinmiyor' */
  async function olKapakVarMi(i13){
    try{
      const r = await fetch('https://covers.openlibrary.org/b/isbn/' + i13 + '-M.jpg?default=false', { method: 'HEAD', referrerPolicy: 'no-referrer' });
      return r.status === 404 ? 'yok' : (r.ok ? 'var' : 'bilinmiyor');
    }catch(e){ return 'bilinmiyor'; }
  }
  /* Dönüş: { kapak, kaynak } | { kapak: '', olculemedi: bool } */
  async function kendiKapagiBul(i13){
    const ol = await olKapakVarMi(i13);
    if(ol === 'var') return { kapak: 'https://covers.openlibrary.org/b/isbn/' + i13 + '-M.jpg', kaynak: 'Open Library' };
    const Z = window.__zengin;
    let zincir = { kapak: '', agSorunu: true };
    if(Z && typeof Z.kapakIsbnIle === 'function') zincir = await Z.kapakIsbnIle(i13);
    if(zincir.kapak && kapakIsbn(zincir.kapak) && kapakIsbn(zincir.kapak) !== i13) zincir = { kapak: '', agSorunu: false };   // yine başka baskı: yazma
    if(zincir.kapak) return { kapak: zincir.kapak, kaynak: zincir.kaynak };
    /* "bulunamadı" yalnız KAYNAKLAR YANIT VERİP yok dediğinde; biri ölçülemediyse dürüstçe "ölçülemedi" */
    return { kapak: '', olculemedi: ol === 'bilinmiyor' || !!zincir.agSorunu };
  }
  function adaylar(){
    return son ? son.bulgular.filter(b => b.kontrol === 'kapak-isbn' && b.kendiIsbn13) : [];
  }
  async function kapakTazele(){
    if(kosuyor) return null;
    /* durdurulup yeniden başlatılan koşu, önceki turda YAZILMIŞ kitapları atlar (sürdürme) */
    const liste = adaylar().filter(b => !(kapakDurum[b.kitapId] && kapakDurum[b.kitapId].durum === 'yazildi'));
    if(!liste.length){ bildir('Tazelenecek kapak yok'); return null; }
    kosuyor = true; durdur = false;
    ilerleme = { toplam: liste.length, bakilan: 0, yazilan: 0, bulunamayan: 0, olculemeyen: 0, yedek: false };
    ciz();
    try{
      /* (1) değişiklikten ÖNCE otomatik yerel yedek — alınamazsa başlamaz.
         "degisiklik-yok": veri en son kopyayla birebir aynı → o kopya zaten bu durumun yedeği. */
      if(window.__ozet && window.__ozet.hazirBekle) await window.__ozet.hazirBekle();
      const y = window.__otoYedek ? await window.__otoYedek.islemOncesi('kapak tazeleme') : { alindi: false, neden: 'modul-yok' };
      if(!(y && (y.alindi || y.neden === 'degisiklik-yok'))){
        bildir('Otomatik yedek alınamadı — kapaklara dokunulmadı');
        ilerleme = null;
        return null;
      }
      ilerleme.yedek = true;
      /* önceki koşunun geri alma kayıtları KORUNUR (tek defter, iki koşuyu da geri alır) */
      const onceki = geriOku();
      const defter = { t: Date.now(), kayitlar: Object.assign({}, onceki ? onceki.kayitlar : {}) };
      const Z = window.__zengin;
      const ara = (Z && typeof Z.ARALIK === 'function') ? Z.ARALIK() : 650;
      for(const b of liste){
        if(durdur) break;
        const s = await kendiKapagiBul(b.kendiIsbn13);
        /* await SONRASI taze kayıt: senkron veri.kitaplar'ı yenilemiş olabilir */
        const k = (veri.kitaplar || []).find(x => String(x.id) === b.kitapId);
        if(!k || (k.kapak || null) !== (b.kapak || null) || isbn13(k.isbn) !== b.kendiIsbn13){
          kapakDurum[b.kitapId] = { durum: 'degismis' };   // kayıt bu arada değişmiş: dokunma
        }else if(s.kapak){
          const onc = defter.kayitlar[b.kitapId];
          /* aynı kitap ikinci kez yazılıyorsa İLK eski adres korunur */
          defter.kayitlar[b.kitapId] = { eski: (onc && onc.yeni === k.kapak) ? onc.eski : k.kapak, yeni: s.kapak };
          /* geri alma defteri kapaktan ÖNCE yazılır: defter yazılamıyorsa kapak da yazılmaz */
          if(!geriYaz(defter)){ if(onc) defter.kayitlar[b.kitapId] = onc; else delete defter.kayitlar[b.kitapId]; kapakDurum[b.kitapId] = { durum: 'olculemedi' }; ilerleme.olculemeyen++; }
          else{
            k.kapak = s.kapak;
            if(typeof depoKaydet === 'function') depoKaydet();   // parmak izi değişti → senkron damgası (mevcut yol)
            kapakDurum[b.kitapId] = { durum: 'yazildi', kaynak: s.kaynak, yeni: s.kapak };
            ilerleme.yazilan++;
          }
        }else if(s.olculemedi){ kapakDurum[b.kitapId] = { durum: 'olculemedi' }; ilerleme.olculemeyen++; }
        else{ kapakDurum[b.kitapId] = { durum: 'bulunamadi' }; ilerleme.bulunamayan++; }   // ESKİ KAPAK DURUR
        ilerleme.bakilan++;
        ciz();
        if(!durdur) await bekle(ara);
      }
      if(ilerleme.yazilan && typeof hepsiniCiz === 'function') hepsiniCiz();
      bildir(ilerleme.yazilan + ' kitapta kendi baskısının kapağı yazıldı, ' + ilerleme.bulunamayan + ' kitapta bulunamadı' +
        (ilerleme.olculemeyen ? ', ' + ilerleme.olculemeyen + ' ölçülemedi' : ''));
      return Object.assign({}, ilerleme);
    }finally{
      kosuyor = false;
      ciz();
    }
  }
  /* TEK DOKUNUŞ GERİ AL: yalnız kapağı HÂLÂ bizim yazdığımız adres olan kayıt
     eski adresine döner (bu arada elle değiştirilmiş kapak ezilmez). */
  function kapakGeriAl(){
    const g = geriOku();
    if(!g){ bildir('Geri alınacak kapak değişikliği yok'); return 0; }
    let n = 0;
    for(const [id, c] of Object.entries(g.kayitlar)){
      const k = (veri.kitaplar || []).find(x => String(x.id) === id);
      if(!k || k.kapak !== c.yeni) continue;
      k.kapak = c.eski; n++;
      if(kapakDurum[id]) kapakDurum[id] = { durum: 'geri-alindi' };
    }
    if(n && typeof depoKaydet === 'function') depoKaydet();
    geriYaz(null);
    if(n && typeof hepsiniCiz === 'function') hepsiniCiz();
    bildir(n + ' kitabın kapağı eski adresine döndü');
    ciz();
    return n;
  }

  /* ---------- ARAYÜZ ---------- */
  function stilEkle(){
    if(document.getElementById('bdStil')) return;
    const s = document.createElement('style');
    s.id = 'bdStil';
    s.textContent = `
      .bd-ozet{font-size:.86rem;line-height:1.5;margin:0 0 8px;overflow-wrap:anywhere}
      .bd-not{font-size:.78rem;color:var(--muted2);line-height:1.5;margin:0 0 10px;overflow-wrap:anywhere}
      .bd-eylem{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}
      .bd-eylem .btn{margin:0;min-height:40px;flex:1 1 140px}
      .bd-liste{border-top:1px solid var(--cizgi)}
      .bd-satir{padding:10px 0;border-bottom:1px solid var(--cizgi);overflow-wrap:anywhere}
      .bd-ad{font-size:.9rem;font-weight:600;line-height:1.3}
      .bd-yazar{font-weight:400;color:var(--muted2)}
      .bd-kontrol{display:inline-block;margin:4px 0 2px;padding:1px 8px;border:1px solid var(--kontur);
        border-radius:999px;font-size:.7rem;letter-spacing:.02em}
      .bd-deger,.bd-neden,.bd-taze{font-size:.78rem;line-height:1.45;margin-top:2px}
      .bd-deger{color:var(--muted2)}
      .bd-taze{font-weight:600}
    `;
    document.head.appendChild(s);
  }
  function ortuKur(){
    if(document.getElementById('bdOrtu')) return;
    const o = document.createElement('div');
    o.className = 'ortu'; o.id = 'bdOrtu';
    o.innerHTML = '<div class="sheet">' +
      '<div class="tutamac"></div>' +
      '<button class="sheet-kapat" data-act="bd-kapat" aria-label="Kapat">✕</button>' +
      '<div class="sheet-baslik">Baskı denetimi</div>' +
      '<div class="bd-govde" id="bdGovde"></div>' +
    '</div>';
    document.body.appendChild(o);
    o.addEventListener('click', e => { if(e.target === o) kapat(); });
  }
  function ac(){
    ortuKur();
    const o = document.getElementById('bdOrtu');
    o.classList.add('acik');
    if(typeof ortuAriaKur === 'function') ortuAriaKur(o);
  }
  function kapat(){
    const o = document.getElementById('bdOrtu');
    if(o) o.classList.remove('acik');
  }
  const TAZE_METIN = { yazildi: 'kendi baskısının kapağı yazıldı', bulunamadi: 'kendi baskısının kapağı bulunamadı — eski kapak duruyor',
    olculemedi: 'ölçülemedi (kaynağa ulaşılamadı) — eski kapak duruyor', degismis: 'kayıt bu arada değişmiş — dokunulmadı',
    'geri-alindi': 'geri alındı — eski kapak yerinde' };
  function ciz(){
    const g = document.getElementById('bdGovde');
    if(!g || !son) return;
    const o = son.ozet, n = son.bulgular.length, geri = geriOku();
    const ozet = '<b>' + o.kitapSayi + '</b> kitap denetlendi · <b id="bdToplam">' + n + '</b> işaret: ' +
      'kapak ↔ ISBN <b>' + o.kapakIsbn + '</b> · kapak yer tutucu ' +
      (yt && !yt.kosuyor ? '<b id="bdYtSayi">' + yt.bulunan + '</b>' + (yt.durdu ? ' (yarıda)' : '') : '(taranmadı)') + ' · yıl ↔ ISBN dönemi <b>' + o.yilIsbn + '</b> · ISBN öneki ↔ yayınevi <b>' + o.onekYayinevi + '</b>';
    const not = 'Denetim hiçbir kaydı değiştirmedi. ' + o.isbnsiz + ' kayıtta ISBN, ' + o.yilsiz + ' kayıtta yıl boş — bunlar çelişki sayılmaz. ' +
      'Önek kontrolü ' + o.onekSayi + ' ayrı yayıncı önekine baktı; ' + o.tekKayitliOnek + ' önek tek kayıtlı, ' + o.cogunluksuzOnek +
      ' önekte çoğunluk yok (işaretlenmedi)' + (o.onekCozulemeyen ? '; ' + o.onekCozulemeyen + ' ISBN\'in öneki aralık tablosunda tanımsız' : '') +
      '. "ISBN öneki ↔ yayınevi" bir hüküm değil işarettir: devralma ve alt marka aynı öneki farklı adla taşıyabilir.';
    let ilerlemeHtml = '';
    /* v140: kosuyor yer tutucu taramasında da true — tazeleme satırı yalnız kendi koşusunu "sürüyor" gösterir */
    const tazeleSuruyor = kosuyor && !(yt && yt.kosuyor);
    if(ilerleme){
      const kosuyor = tazeleSuruyor;
      const yuzde = ilerleme.toplam ? Math.round(ilerleme.bakilan * 100 / ilerleme.toplam) : 100;
      ilerlemeHtml = '<div class="bd-ozet" id="bdIlerleme">' + (kosuyor ? 'Kapaklar aranıyor: ' : 'Kapak tazeleme: ') +
        ilerleme.bakilan + ' / ' + ilerleme.toplam + ' · <b>' + ilerleme.yazilan + '</b> kendi kapağı yazıldı · <b>' +
        ilerleme.bulunamayan + '</b> bulunamadı (eski kapak duruyor)' +
        (ilerleme.olculemeyen ? ' · ' + ilerleme.olculemeyen + ' ölçülemedi' : '') + '</div>' +
        (kosuyor ? '<div class="ilerleme"><div style="width:' + yuzde + '%"></div></div>' : '');
    }
    if(yt){
      const yuzde = yt.toplam ? Math.round(yt.bakilan * 100 / yt.toplam) : 100;
      ilerlemeHtml += '<div class="bd-ozet" id="bdYtIlerleme">' + (yt.kosuyor ? 'Kapaklar yükleniyor: ' : 'Yer tutucu taraması: ') +
        yt.bakilan + ' / ' + yt.toplam + ' · <b>' + yt.bulunan + '</b> yer tutucu · ' + yt.yuklenemeyen + ' yüklenemedi' +
        (yt.atlanan ? ' · ' + yt.atlanan + ' kitapta kendi fotoğrafı var (bakılmadı)' : '') + '</div>' +
        (yt.kosuyor ? '<div class="ilerleme"><div style="width:' + yuzde + '%"></div></div>' : '');
    }
    const dugmeler = [];
    if(kosuyor) dugmeler.push('<button class="btn btn-cerceve" data-act="bd-durdur">Durdur</button>');
    else{
      if(n) dugmeler.push('<button class="btn btn-cerceve" data-act="bd-json">Listeyi JSON indir</button>');
      const ytN = ytAdaylar().length;
      if(ytN) dugmeler.push('<button class="btn btn-cerceve" data-act="bd-yt-tara">Kapakları yükleyip yer tutucu ara (' + ytN + ')</button>');
      const kalan = adaylar().filter(b => !(kapakDurum[b.kitapId] && kapakDurum[b.kitapId].durum === 'yazildi')).length;
      if(kalan) dugmeler.push('<button class="btn btn-cerceve" data-act="bd-kapak-tazele">Kapakları kendi ISBN\'iyle yeniden ara (' + kalan + ')</button>');
      if(geri) dugmeler.push('<button class="btn btn-cerceve" data-act="bd-kapak-geri">Kapak değişikliğini geri al (' +
        Object.keys(geri.kayitlar).length + ')</button>');
    }
    const satirlar = son.bulgular.map(b => {
      const t = b.kontrol === 'kapak-isbn' ? kapakDurum[b.kitapId] : null;
      return '<div class="bd-satir" data-bd-kontrol="' + b.kontrol + '" data-bd-id="' + esc(b.kitapId) + '">' +
        '<div class="bd-ad">' + esc(b.ad) + (b.yazar ? ' <span class="bd-yazar">— ' + esc(b.yazar) + '</span>' : '') + '</div>' +
        '<span class="bd-kontrol">' + esc(b.kontrolAd) + '</span>' +
        '<div class="bd-deger">Kayıtta: ' + esc(b.deger) + '</div>' +
        '<div class="bd-neden">' + esc(b.neden) + '</div>' +
        (t ? '<div class="bd-taze" data-bd-taze="' + esc(t.durum) + '">' + esc(TAZE_METIN[t.durum] || t.durum) +
          (t.kaynak ? ' (' + esc(t.kaynak) + ')' : '') + '</div>' : '') +
      '</div>';
    }).join('');
    g.innerHTML = '<div class="bd-ozet">' + ozet + '</div><p class="bd-not">' + esc(not) + '</p>' + ilerlemeHtml +
      (dugmeler.length ? '<div class="bd-eylem">' + dugmeler.join('') + '</div>' : '') +
      (n ? '<div class="bd-liste">' + satirlar + '</div>' : '<p class="bd-not">İşaretlenecek çelişki bulunmadı.</p>');
  }

  document.addEventListener('click', async e => {
    const el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if(!el) return;
    switch(el.dataset.act){
      case 'bd-denetle': {
        if(kosuyor){ ac(); break; }
        ilerleme = null;
        const s = await denetimCalistir();
        if(!s) break;
        stilEkle(); ac(); ciz();
        break;
      }
      case 'bd-kapat': kapat(); break;
      case 'bd-json': {
        const govde = disaGovde();
        if(govde && typeof dosyaIndir === 'function'){
          dosyaIndir(JSON.stringify(govde, null, 2), 'pinakes-baski-denetimi-' + (typeof bugun === 'function' ? bugun() : 'liste') + '.json', 'application/json');
          bildir('Denetim listesi indirildi');
        }
        break;
      }
      case 'bd-kapak-tazele': kapakTazele(); break;
      case 'bd-yt-tara': yerTutucuTara(); break;
      case 'bd-durdur': durdur = true; break;
      case 'bd-kapak-geri': kapakGeriAl(); break;
    }
  });

  window.__baski = { denetle, denetimCalistir, disaGovde, isbn13, onekCoz, kapakIsbn, tabloYukle, kendiKapagiBul,
    kapakTazele, kapakGeriAl, adaylar, yerTutucuTara, yt: () => yt, son: () => son, kapakDurum: () => kapakDurum,
    ISBN13_YIL, YIL_ONEKLER, GERI_ANAHTAR };
})();

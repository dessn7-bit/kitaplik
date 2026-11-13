/* otoyedek.js — OTOMATİK YEREL YEDEK (v137). Ad alanı: oy- (sınıf / data-act), oy (id).

   NE YAPAR
   · Kütüphane verisinin anlık kopyasını bu cihazın IndexedDB deposunda tutar.
     İçerik "JSON indir" yedeğiyle AYNI gövdedir: { surum, tarih, ...veri
     (kitaplar + notlar + oturumlar + hedefler + mezarlar + tercih haritaları),
     ozetler, tercihler }.
   · GÜNLÜK kopya: uygulama açıldığında (ve öne geldiğinde) o gün henüz günlük
     kopya yoksa VE veri son kopyadan farklıysa alınır.
   · İŞLEM ÖNCESİ kopya: tam değiştirme, geri alma, dosyadan toplu düzeltme,
     zenginleştirme taraması, yazar adı birleştirme, kapak tazeleme (baski.js)
     ve kütüphaneyi boşaltma yazımdan HEMEN ÖNCE ayrıca kopya ister. Kopya
     EŞZAMANLI yakalanır (çağrı döndüğünde gövde bellekte dondurulmuştur),
     IndexedDB yazımı arkada sürer — çağıran yolun zamanlaması değişmez ve
     kk_geri_v1 "Geri al" kopyası (zengin.js) bundan bağımsız, eskisi gibi alınır.
   · DEĞİŞİKLİK YOKSA KOPYA YOK: gövdenin izi (tarih ve tercihler hariç) en son
     kopyanın iziyle aynıysa yeni kopya yazılmaz.
   · DÖNDÜRME (Kaan'ın görev tanımı, v137: "son 7 gün + son 4 hafta"):
     kopyası olan en yeni 7 GÜNÜN bütün kopyaları durur; daha eskilerden,
     kopyası olan en yeni 4 HAFTANIN (pazartesi başlangıçlı) her biri için o
     haftanın en yeni tek kopyası durur; gerisi silinir. "Gün" takvim günü
     değil KOPYASI OLAN gündür — veri değişmediği günlerde kopya alınmadığı
     için takvimle saymak, uzun bir aradan sonra bütün kopyaları silerdi.
   · Yedekler CİHAZDA kalır: senkron gövdesine, JSON yedeğine girmez.
   · GERİ YÜKLEME yalnız zengin.js'in mevcut tam-değiştirme önizlemesinden
     geçer (window.__kyYedekten → eklenecek / güncellenecek / silinecek sayıları
     → onay). Bu modülde kitap verisine YAZAN tek satır yoktur.
   · navigator.storage.persist() yalnız kullanıcı düğmeye basınca istenir;
     açılışta yalnız persisted() (soru sormayan okuma) ve estimate() gösterilir.

   BOŞ KÜTÜPHANE KOPYALANMAZ: kitap sayısı 0 iken (ilk kurulum, senkron henüz
   inmemiş cihaz) kopya alınmaz — boş kopyalar döndürmede dolu kopyaları
   iterdi. ÖZET DEPOSU HAZIR DEĞİLKEN KOPYA ALINMAZ: hepsiDisa boş dönerdi ve
   "özetsiz" bir kopya üretilirdi. */
(function(){
  'use strict';
  const DB_AD = 'kk_otoyedek_v1', M_META = 'meta', M_GOVDE = 'govde';
  const GUN_SAKLA = 7, HAFTA_SAKLA = 4;   // görev tanımı (v137): son 7 gün + son 4 hafta
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function bildir(m){ if(typeof toast === 'function') toast(m); }
  /* test kancası: üründe tanımsız, saat gerçek */
  function simdi(){ return (typeof window.__KK_OY_SIMDI === 'number') ? window.__KK_OY_SIMDI : Date.now(); }

  /* ---------- gün / hafta anahtarları (cihazın yerel saati) ---------- */
  function iki(n){ return (n < 10 ? '0' : '') + n; }
  function gunAnahtar(t){
    const d = new Date(t);
    return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate());
  }
  function haftaAnahtar(t){   // o haftanın PAZARTESİ günü
    const d = new Date(t); d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return gunAnahtar(d.getTime());
  }

  /* ---------- DÖNDÜRME (saf) — dönüş: silinecek id dizisi ---------- */
  function dondur(metalar){
    const sirali = (metalar || []).slice().sort((a, b) => (b.tarih - a.tarih) || (b.id - a.id));
    const gunler = [];
    for(const m of sirali) if(gunler.indexOf(m.gun) < 0) gunler.push(m.gun);
    const tutGun = new Set(gunler.slice(0, GUN_SAKLA));
    const haftalar = [], sil = [];
    for(const m of sirali){
      if(tutGun.has(m.gun)) continue;
      const h = m.hafta || haftaAnahtar(m.tarih);
      if(haftalar.indexOf(h) < 0){
        haftalar.push(h);
        if(haftalar.length <= HAFTA_SAKLA) continue;   // haftanın en yeni kopyası durur
      }
      sil.push(m.id);
    }
    return sil;
  }

  /* ---------- iz: cyrb53 (53 bit, eşzamanlı) + uzunluk ---------- */
  function izHesapla(s){
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for(let i = 0; i < s.length; i++){
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + '-' + s.length.toString(36);
  }

  /* ---------- IndexedDB ---------- */
  let dbSoz = null;
  function dbAc(){
    if(dbSoz) return dbSoz;
    dbSoz = new Promise((cozul, kir) => {
      let istek;
      try{ istek = indexedDB.open(DB_AD, 1); }catch(e){ kir(e); return; }
      istek.onupgradeneeded = () => {
        const db = istek.result;
        if(!db.objectStoreNames.contains(M_META)) db.createObjectStore(M_META, { keyPath: 'id' });
        if(!db.objectStoreNames.contains(M_GOVDE)) db.createObjectStore(M_GOVDE);
      };
      istek.onsuccess = () => {
        const db = istek.result;
        db.onclose = () => { dbSoz = null; };
        db.onversionchange = () => { try{ db.close(); }catch(e){} dbSoz = null; };
        cozul(db);
      };
      istek.onerror = () => kir(istek.error || new Error('IDB açılamadı'));
      istek.onblocked = () => kir(new Error('IDB engellendi'));
    });
    dbSoz.catch(() => { dbSoz = null; });
    return dbSoz;
  }
  function islem(magazalar, mod, gorev){
    return dbAc().then(db => new Promise((cozul, kir) => {
      let sonuc, tx;
      try{ tx = db.transaction(magazalar, mod); sonuc = gorev(tx); }
      catch(e){ dbSoz = null; kir(e); return; }
      tx.oncomplete = () => cozul(sonuc && 'result' in sonuc ? sonuc.result : sonuc);
      tx.onerror = () => kir(tx.error || new Error('işlem hatası'));
      tx.onabort = () => kir(tx.error || new Error('işlem iptal'));
    }));
  }
  function metalar(){   // en yeni önce
    return islem([M_META], 'readonly', tx => tx.objectStore(M_META).getAll())
      .then(l => (l || []).sort((a, b) => (b.tarih - a.tarih) || (b.id - a.id)));
  }
  function govdeOku(id){
    return islem([M_GOVDE], 'readonly', tx => tx.objectStore(M_GOVDE).get(id));
  }

  /* ---------- YAKALAMA (eşzamanlı) ----------
     Dönüş: { meta, govde } ya da { atlandi: neden }. Kitap verisini OKUR,
     yazmaz. Gövde dizge olarak dondurulur — çağıran bu satırdan sonra veriyi
     değiştirse de kopya etkilenmez. */
  function yakala(tur, neden){
    if(typeof veri === 'undefined' || !veri || !Array.isArray(veri.kitaplar)) return { atlandi: 'veri-yok' };
    if(!veri.kitaplar.length) return { atlandi: 'bos-kutuphane' };
    if(!window.__ozet || !window.__ozet.hazir || !window.__ozet.hepsiDisa) return { atlandi: 'ozet-hazir-degil' };
    const ozetler = window.__ozet.hepsiDisa();
    const cekirdek = JSON.stringify(Object.assign({}, veri, { ozetler }));
    const t = simdi();
    let tercihler = {};
    try{ if(typeof tercihleriTopla === 'function') tercihler = tercihleriTopla() || {}; }catch(e){}
    const surum = (typeof YEDEK_SURUM === 'number') ? YEDEK_SURUM : 2;
    /* gövde = disaAktar ile aynı anahtarlar; çekirdek tek kez dizgelenir */
    const govde = '{"surum":' + surum + ',"tarih":' + JSON.stringify(new Date(t).toISOString()) +
      ',"tercihler":' + JSON.stringify(tercihler) + (cekirdek.length > 2 ? ',' + cekirdek.slice(1) : '}');
    return { govde, meta: { id: t, tarih: t, gun: gunAnahtar(t), hafta: haftaAnahtar(t), tur, neden: neden || '',
      kitapSayi: veri.kitaplar.length, ozetSayi: Object.keys(ozetler).length,
      boyut: govde.length, iz: izHesapla(cekirdek) } };
  }

  /* ---------- YAZIM — tek sıra (kopyalar birbirinin üstüne binmez) ---------- */
  let sira = Promise.resolve();
  function siraya(gorev){
    const s = sira.then(gorev, gorev);
    sira = s.catch(() => {});
    return s;
  }
  async function yaz(y){
    const l = await metalar();
    if(l.length && l[0].iz === y.meta.iz) return { alindi: false, neden: 'degisiklik-yok', id: l[0].id };
    while(l.some(m => m.id === y.meta.id)) y.meta.id++;   // aynı milisaniye: anahtar çakışmasın
    await islem([M_META, M_GOVDE], 'readwrite', tx => {
      tx.objectStore(M_META).put(y.meta);
      tx.objectStore(M_GOVDE).put(y.govde, y.meta.id);
    });
    /* Az önce yazılan kopya ASLA döndürmeyle silinmez: cihaz saati geri
       alınmışsa yeni kopya "eski" görünür ve aynı çağrıda silinirdi — çağırana
       "alındı" denmişken yedek ortada olmazdı (doğrulayıcı bulgusu, v137). */
    const sil = dondur(l.concat([y.meta])).filter(id => id !== y.meta.id);
    if(sil.length) await islem([M_META, M_GOVDE], 'readwrite', tx => {
      for(const id of sil){ tx.objectStore(M_META).delete(id); tx.objectStore(M_GOVDE).delete(id); }
    });
    listeCiz_();
    return { alindi: true, id: y.meta.id, silinen: sil.length };
  }
  /* İŞLEM ÖNCESİ: gövde ÇAĞRI ANINDA dondurulur; dönen söz yazımı bekler.
     Asla fırlatmaz — yedek alınamaması çağıran işlemi düşürmemeli
     (kararı çağıran verir: baski.js alındı=false ise tazelemeyi başlatmaz). */
  function islemOncesi(neden){
    let y;
    try{ y = yakala('islem', neden); }
    catch(e){ window._iz && window._iz('otoYedekYakala', e); return Promise.resolve({ alindi: false, neden: 'hata' }); }
    if(y.atlandi) return Promise.resolve({ alindi: false, neden: y.atlandi });
    return siraya(() => yaz(y)).catch(e => {
      window._iz && window._iz('otoYedekYaz', e);
      return { alindi: false, neden: 'hata' };
    });
  }
  /* GÜNLÜK: bugün günlük kopya varsa hiç yakalama yapılmaz (dizgeleme de yok).
     Veri değişmediği günde günlük kopya oluşmaz; o gün her çağrı kütüphaneyi
     yeniden dizgeler — bu yüzden açılış / öne gelme tetikleyicisi (gunlukDene)
     aynı gün içinde yalnız BİR kez dener. */
  function gunluk(){
    return siraya(async () => {
      if(window.__ozet && window.__ozet.hazirBekle) await window.__ozet.hazirBekle();
      const l = await metalar();
      const bugun_ = gunAnahtar(simdi());
      if(l.some(m => m.tur === 'gunluk' && m.gun === bugun_)) return { alindi: false, neden: 'bugun-var' };
      const y = yakala('gunluk', '');
      if(y.atlandi) return { alindi: false, neden: y.atlandi };
      return yaz(y);
    }).catch(e => {
      window._iz && window._iz('otoYedekGunluk', e);
      return { alindi: false, neden: 'hata' };
    });
  }

  /* ---------- GERİ YÜKLEME: yalnız önizleme açar ---------- */
  async function yukle(id){
    let ham;
    try{ ham = await govdeOku(id); }catch(e){ ham = null; }
    if(typeof ham !== 'string'){ bildir('Bu yedek okunamadı — hiçbir şey yazılmadı'); return false; }
    let govde;
    try{ govde = JSON.parse(ham); }catch(e){ bildir('Bu yedek bozuk — hiçbir şey yazılmadı'); return false; }
    if(typeof window.__kyYedekten !== 'function'){ bildir('Geri yükleme önizlemesi yüklenemedi — hiçbir şey yazılmadı'); return false; }
    const m = (await metalar()).find(x => x.id === id);
    return window.__kyYedekten(govde, m ? m.tarih : id);
  }

  /* ---------- ARAYÜZ ---------- */
  function tarihYaz(t){
    try{ return new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch(e){ return String(t); }
  }
  function boyutYaz(n){
    if(!(n > 0)) return '0 KB';
    return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  }
  function stilEkle(){
    if(document.getElementById('oyStil')) return;
    const s = document.createElement('style');
    s.id = 'oyStil';
    s.textContent = `
      .oy-liste{margin:8px 0 4px;border-top:1px solid var(--cizgi)}
      .oy-satir{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 0;border-bottom:1px solid var(--cizgi)}
      .oy-bilgi{flex:1 1 170px;min-width:0;font-size:.82rem;line-height:1.35}
      .oy-bilgi b{font-weight:600}
      .oy-alt{display:block;font-size:.74rem;color:var(--muted2)}
      .oy-satir .btn{flex:0 0 auto;width:auto;margin:0;min-height:40px}
      .oy-bos,.oy-depo{font-size:.8rem;color:var(--muted2);margin:8px 0;line-height:1.45;overflow-wrap:anywhere}
    `;
    document.head.appendChild(s);
  }
  let cizSayac = 0;
  async function listeCiz_(){
    const kutu = document.getElementById('oyListe');
    if(!kutu) return;
    const benim = ++cizSayac;
    let l = null;
    try{ l = await metalar(); }catch(e){ l = null; }
    if(benim !== cizSayac) return;
    if(l === null){ kutu.innerHTML = '<div class="oy-bos">Yedek deposu açılamadı (tarayıcı IndexedDB\'ye izin vermiyor olabilir).</div>'; return; }
    if(!l.length){
      kutu.innerHTML = '<div class="oy-bos">Henüz otomatik yedek yok. Kütüphanede kitap varsa ilk kopya ' +
        'uygulama açıldıktan kısa süre sonra alınır.</div>';
      return;
    }
    kutu.innerHTML = '<div class="oy-liste">' + l.map(m =>
      '<div class="oy-satir" data-oy-id="' + m.id + '">' +
        '<span class="oy-bilgi"><b>' + esc(tarihYaz(m.tarih)) + '</b> · ' + m.kitapSayi + ' kitap' +
          '<span class="oy-alt">' + (m.tur === 'gunluk' ? 'günlük kopya' : 'işlem öncesi: ' + esc(m.neden || 'toplu işlem')) +
          ' · ' + boyutYaz(m.boyut) + '</span></span>' +
        '<button class="btn btn-cerceve" data-act="oy-yukle" data-oy-id="' + m.id + '">Geri yükle…</button>' +
      '</div>').join('') + '</div>';
  }
  async function depoCiz(istekSonucu){
    const kutu = document.getElementById('oyDepo');
    if(!kutu) return;
    const st = navigator.storage;
    if(!st || typeof st.estimate !== 'function'){
      kutu.textContent = 'Bu tarayıcı depolama bilgisi vermiyor (navigator.storage yok).';
      return;
    }
    let kalici = null, tahmin = null;
    try{ if(typeof st.persisted === 'function') kalici = await st.persisted(); }catch(e){}
    try{ tahmin = await st.estimate(); }catch(e){}
    const p = [];
    if(istekSonucu === true) p.push('<b>Kalıcı depolama verildi</b> — tarayıcı yer açmak için bu verileri kendiliğinden silmeyecek.');
    else if(istekSonucu === false) p.push('<b>Kalıcı depolama verilmedi</b> — tarayıcı isteği reddetti; veriler duruyor ama yer daralırsa tarayıcı silebilir.');
    else if(kalici === true) p.push('Kalıcı depolama: <b>açık</b>.');
    else if(kalici === false) p.push('Kalıcı depolama: <b>kapalı</b> (istenmedi ya da verilmedi).');
    if(tahmin && typeof tahmin.usage === 'number')
      p.push('Bu sitenin kullandığı alan: <b>' + boyutYaz(tahmin.usage) + '</b>' +
        (typeof tahmin.quota === 'number' ? ' / tarayıcının ayırdığı ' + boyutYaz(tahmin.quota) : '') + ' (tarayıcının tahmini).');
    kutu.innerHTML = p.join(' ') || 'Depolama bilgisi alınamadı.';
    kutu.dataset.oyKalici = istekSonucu === true || kalici === true ? '1' : (istekSonucu === false || kalici === false ? '0' : '');
  }
  async function kaliciIste(){
    const st = navigator.storage;
    if(!st || typeof st.persist !== 'function'){ bildir('Bu tarayıcı kalıcı depolama isteğini desteklemiyor'); depoCiz(); return null; }
    let sonuc = null;
    try{ sonuc = await st.persist(); }catch(e){ sonuc = false; }
    await depoCiz(sonuc === true);
    bildir(sonuc === true ? 'Kalıcı depolama verildi' : 'Kalıcı depolama verilmedi');
    return sonuc === true;
  }
  function tazele(){ listeCiz_(); depoCiz(); }

  document.addEventListener('click', e => {
    const el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if(!el) return;
    const act = el.dataset.act;
    if(act === 'oy-yukle'){ yukle(Number(el.dataset.oyId)); }
    else if(act === 'oy-kalici'){ kaliciIste(); }
    else if(act === 'ayar-ac'){ setTimeout(tazele, 0); }
  });

  /* ---------- açılış: günlük kopya (denetim DEĞİL — yalnız yedek) ---------- */
  let sonDenemeGun = '';
  function gunlukDene(){
    const g = gunAnahtar(simdi());
    if(g === sonDenemeGun) return;   // bu gün zaten denendi (sayfa ömrü boyunca)
    sonDenemeGun = g;
    gunluk();
  }
  function basla(){
    stilEkle();
    tazele();
    /* window.__KK_OY_KAPALI: test kancası — açılış kopyası yüzlerce eski
       vakada gereksiz IDB yazımı üretmesin diye paket genelinde kapatılabilir;
       üründe tanımsızdır. */
    if(window.__KK_OY_KAPALI) return;
    setTimeout(gunlukDene, 4000);
    document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible') gunlukDene(); });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla);
  else basla();

  window.__otoYedek = { islemOncesi, gunluk, yukle, metalar, govdeOku, dondur, izHesapla, gunAnahtar, haftaAnahtar,
    yakala, tazele, kaliciIste, DB_AD, M_META, M_GOVDE, GUN_SAKLA, HAFTA_SAKLA };
})();

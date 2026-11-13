/* v94 ADRES TAŞIMA: tek sw.js İKİ adreste yayınlanır (/kitaplik ve /pinakes).
   Önek scope'tan türer — yeni adres 'pinakes-' ile TEMİZ başlar, eski adres
   'kitaplik-' önekini sürdürür (oradaki eski sürüm kovaları activate'te doğru
   silinsin). kk_* depo anahtarları DEĞİŞMEZ (yedek onlara yazar). */
/* location güvenli okunur: test sandbox'ları (g51 swPushKur) sw.js'i location'sız
   ya da pathname'siz sahte self ile değerlendirir — varsayılan 'kitaplik'
   (eski sözleşme; gerçek SW'de location.pathname her zaman var). */
const SW_YOL = String((self.location && self.location.pathname) || '');
const ONEK = SW_YOL.indexOf('/pinakes/') === 0 ? 'pinakes' : 'kitaplik';
const CACHE = ONEK + '-v139';
// OCR paketi kovası (ocr.js yönetir): ~6 MB'lik tesseract paketi kullanıcı
// ONAYIYLA bir kez iner, buraya alınır. ASSETS'e BİLEREK girmez — ilk PWA
// kurulumunda 6 MB indirtmek yanlış olurdu. ocr.js dosyasının kendisi (küçük
// arayüz kodu) ASSETS'te; ocr/ altındaki paket dosyaları DEĞİL.
const OCR_KOVA = 'kk_ocr_paket_v1';
const ASSETS = ['./index.html', './manifest.json', './icon-192.png', './icon-512.png', './senkron.js', './barkod.js', './oturum.js', './fikir.js', './katalog.js', './gorunum.js', './kart.js', './zeka.js', './fikirag.js', './rapor.js', './kapak.js', './oneri.js', './kesfet.js', './tekrar.js', './ocr.js', './bildirim.js', './zengin.js', './ses.js', './otoyedek.js', './baski.js', './tani.js', './metinara-dil.js', './metinara.js', './metinara-isci.js', './minisearch.js', './veri/isbn-aralik.json', './veri/turler-yerlesik.json', './veri/turkce-adlar-yerlesik.json', './zxing.min.js', './font/cormorant-latin.woff2', './font/cormorant-latin-ext.woff2', './font/lora-latin.woff2', './font/lora-latin-ext.woff2', './font/lora-italik-latin.woff2', './font/lora-italik-latin-ext.woff2'];

const GEZINME_SINIR_MS = 2500;           // v138 — gerekçe fetch dinleyicisinde
const ONBELLEK_ISTEMCI = new Set();      // önbellekten açılmış sayfaların clientId'leri
function istemciIsaretle(id) {
  ONBELLEK_ISTEMCI.add(id);
  if (ONBELLEK_ISTEMCI.size > 50) ONBELLEK_ISTEMCI.delete(ONBELLEK_ISTEMCI.values().next().value);   // tavan: eski sekmeler
}

/* ================= v139 SÜRÜM TUTARLILIĞI — TASARIM =================
   SORUN (v138 doğrulayıcı bulgusu): ağ yavaşken sayfa önbellekten ESKİ
   sürümle açılır; aynı oturumda yeni sürüm kurulup denetimi alırsa sayfanın
   SONRADAN yüklediği dosyalar (minisearch.js, zxing.min.js, veri/*.json)
   YENİ sürümden gelirdi — tek sayfada iki sürüm.

   SEÇİLEN ÇÖZÜM — iki parça:
   (1) SÜRÜMLÜ İSTEK: sayfa kendi sürümünü bilir (index.html <head>:
       window.__SURUM) ve tembel yüklediği her dosyaya ?surum=vNNN ekler
       (window.__surumluYol). sw.js bu isteği O SÜRÜMÜN KOVASINDAN verir
       (ONEK-vNNN). Kova yoksa (sayfa SW'den yeni: yayın yeni çıkmış, yeni SW
       henüz kurulmamış) ağdan alınır — o durumda ağdaki dosya da sayfanın
       sürümüdür.
   (2) ESKİ KOVA ÖMRÜ: yeni sürüm etkinleşirken açık olan sayfaların
       kimlikleri kaydedilir; eski kovalar bu sayfaların HEPSİ kapanınca
       silinir (her gezinmede, sayfa açılış mesajında ve etkinleşmede
       denetlenir). Açık sayfa yoksa eski kova hemen silinir (v137 davranışı).
   Neden "eski kovayı hiç silmemek" değil: her yayın ~1,4 MB kova bırakırdı.
   Neden yalnız istemci kaydı değil: SW uyutulunca bellekteki eşleme gider;
   kayıt bu yüzden Cache Storage'da (CACHE içinde özel bir anahtar) durur.

   KOVA SAFLIĞI (bu tasarımın ön şartı): ONEK-vNNN kovasında YALNIZ vNNN
   dosyası durur. Eskiden ağ-önce yolu ağdan gelen her yanıtı o anki kovaya
   yazıyordu; yeni yayın çıktıktan sonra eski sürümün kovasına yeni dosyalar
   karışabiliyordu. v139'dan beri kova YALNIZ kurulumda (addAll) dolar;
   gezinme HTML'i arkadan tazelemede ancak içindeki __SURUM bu SW'nin
   sürümüyle AYNIYSA yazılır (aynı sürümde içerik düzeltmesi), farklıysa
   yazılmaz ve SW güncellemesi tetiklenir (yeni sürüm kendi kovasını kurar).
   caches.match ARTIK kovasız çağrılmaz: geçiş döneminde birden çok sürüm
   kovası yan yana durur, kovasız arama yanlış sürümü bulabilirdi.

   OCR paketi (ocr/): ayrı, sürümden bağımsız kova (kk_ocr_paket_v1, kullanıcı
   onayıyla iner); paket dosyaları sürümle değişmez, bu tasarımın dışında. */
const SURUM = CACHE.slice(ONEK.length + 1);            // 'v139'
const ESKI_ISTEMCI_ANAHTAR = './__sw_eski_istemciler'; // CACHE içinde JSON: { kovalar, istemciler }

function kovaAc(ad) { return caches.open(ad || CACHE); }
/* Eski kova = bu SW'den KÜÇÜK sürüm numaralı ONEK-vNNN (ve kalmışsa onun
   ONEK-vNNN-kurulum geçici kovası). v139 doğrulayıcı bulgusu Y4: eskiden
   "CACHE dışındaki her ONEK-v kovası" sayılıyordu — hâlâ etkin ESKİ SW, kurulmakta
   olan YENİ sürümün kovasını silebiliyordu (yeni SW kovasız etkinleşir,
   çevrimdışı açılış sonraki yayına kadar bozuk kalırdı). Y5: kurulum sırasında
   SW öldürülürse kalan geçici kova, sonraki sürümde eski sayılıp silinir. */
const SURUM_NO = +SURUM.slice(1);
const ESKI_KOVA_DESEN = new RegExp('^' + ONEK + '-v(\\d+)(-kurulum)?$');
function eskiKovalar() {
  return caches.keys().then(keys => keys.filter(k => {
    const m = ESKI_KOVA_DESEN.exec(k);
    return !!m && +m[1] < SURUM_NO;
  }));
}
function eskiKayitOku() {
  return kovaAc().then(c => c.match(ESKI_ISTEMCI_ANAHTAR)).then(r => r ? r.json() : null).catch(() => null);
}
function eskiKayitYaz(kayit) {
  return kovaAc().then(c => kayit
    ? c.put(ESKI_ISTEMCI_ANAHTAR, new Response(JSON.stringify(kayit), { headers: { 'Content-Type': 'application/json' } }))
    : c.delete(ESKI_ISTEMCI_ANAHTAR)).catch(() => {});
}
/* Eski kovaları, onları kullanabilecek sayfa kalmadıysa siler. */
function istemciler() {
  return Promise.resolve().then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true })).catch(() => []);
}
function eskiKovaTemizle() {
  return Promise.resolve().then(() => Promise.all([eskiKovalar(), eskiKayitOku(), istemciler()]))
    .then(([kovalar, kayit, istemciler]) => {
      if (!kovalar.length) return kayit ? eskiKayitYaz(null) : undefined;
      const canli = new Set(istemciler.map(c => c.id));
      const kalan = ((kayit && kayit.istemciler) || []).filter(id => canli.has(id));
      if (kalan.length) return eskiKayitYaz({ kovalar, istemciler: kalan });
      return Promise.all(kovalar.map(k => caches.delete(k))).then(() => eskiKayitYaz(null));
    }).catch(() => {});
}

/* KURULUM (v139 doğrulayıcı bulgusu üzerine): addAll tarayıcının HTTP
   önbelleğinden okuyabiliyordu — GitHub Pages dosyaları max-age=600 ile
   gönderir; yayından sonraki 10 dk içinde kurulan YENİ sürümün kovasına ESKİ
   sürümün dosyaları girebiliyordu (kopya sunucuda max-age=600 ile
   gösterildi). Şimdi: (1) her dosya cache:'reload' ile ağdan istenir
   (HTTP önbelleği atlanır); (2) inen index.html'in __SURUM'u bu SW'nin
   sürümü DEĞİLSE kurulum düşer ve GEÇİCİ kova silinir — tarayıcı SW güncellemesini
   sonra yeniden dener. addAll Request nesnesinin önbellek kipine uyar ve
   gövdeleri akış hâlinde yazar. (İlk deneme yanıtları toplayıp sonra
   yazıyordu: okunmamış gövdeler sunucu başına 6 bağlantıyı tıkadı, kurulum
   asılı kaldı — gerçek SW vakaları yakaladı.) */
/* GEÇİCİ KOVA (v139 doğrulayıcı bulgusu Y2): kurulum önce CACHE-kurulum
   kovasına yapılır, doğrulanınca asıl kovaya kopyalanır. Eskiden doğrudan
   CACHE'e yapılıyor ve düşünce CACHE siliniyordu — sw.js sürüm artırılmadan
   değişip kurulum ağ hatasıyla düşerse ETKİN sürümün kovası gidiyor,
   çevrimdışı açılış bozuluyordu. Şimdi düşen kurulum yalnız geçici kovayı
   siler; etkin kovaya yalnız doğrulanmış içerik yazılır. */
const KURULUM_KOVA = CACHE + '-kurulum';
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    await caches.delete(KURULUM_KOVA);
    const g = await caches.open(KURULUM_KOVA);
    await g.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })));
    const sayfa = await g.match('./index.html');
    const m = /window\.__SURUM\s*=\s*'(v\d+)'/.exec(sayfa ? await sayfa.text() : '');
    if (!m || m[1] !== SURUM) throw new Error('kurulum: index.html sürümü ' + (m ? m[1] : '?') + ', SW ' + SURUM);
    const c = await caches.open(CACHE);
    for (const istek of await g.keys()) await c.put(istek, await g.match(istek));
    await caches.delete(KURULUM_KOVA);
    await self.skipWaiting();
  })().catch(err => caches.delete(KURULUM_KOVA).then(() => { throw err; })));
});

self.addEventListener('activate', e => {
  /* OCR kovası sürüm temizliğinden MUAF (önek dışı). v94: temizlik KENDİ ÖNEK
     ailesiyle sınırlı — iki adres aynı Cache Storage havuzunu paylaşır.
     v139: eski kovalar ANINDA silinmez — şu an açık sayfalar kaydedilir,
     onlar kapanınca eskiKovaTemizle siler (tasarım yukarıda). */
  e.waitUntil(
    Promise.all([eskiKovalar(), istemciler(), eskiKayitOku()])
      .then(([kovalar, istemciler, onceki]) => {
        if (!kovalar.length) return;
        const ids = new Set(((onceki && onceki.istemciler) || []).concat(istemciler.map(c => c.id)));
        if (!ids.size) return Promise.all(kovalar.map(k => caches.delete(k)));
        return eskiKayitYaz({ kovalar, istemciler: [...ids] });
      })
      .then(() => self.clients.claim())
  );
});

/* Sayfa açılınca "temizlik zamanı" der (index.html SW kaydı): yenilenen
   sekmenin eski belgesi artık kapanmıştır. */
self.addEventListener('message', e => {
  if (e.data && e.data.tur === 'surum-temizlik' && e.waitUntil) e.waitUntil(eskiKovaTemizle());
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // YALNIZ kendi kökenimiz cache'lenir. Dış kaynaklara (googleapis, firebasedatabase
  // — URL'inde auth token'ı var —, workers.dev, openlibrary, kapak CDN'leri) hiç
  // karışma: tarayıcı doğrudan gitsin, hiçbir şey saklanmasın.
  let ayniKoken = false;
  let yol = '';
  let istenenSurum = '';
  let temizUrl = '';
  try {
    const u = new URL(e.request.url);
    ayniKoken = u.origin === self.location.origin; yol = u.pathname;
    istenenSurum = (u.searchParams && u.searchParams.get('surum')) || '';
    temizUrl = u.origin + u.pathname;
  } catch (h) { /* URL ayrıştırılamadı — sessiz geçiş kasıtlı */ }
  if (!ayniKoken) return;

  // OCR paket dosyaları: ÖNCE kova, yoksa ağ. Network-first buraya uygulanmaz —
  // her kullanımda 6 MB'ı yeniden indirirdi; ana kovaya da YAZILMAZ (çift kopya).
  // Kova boşken (indirme onayı verilmemiş ya da paket silinmişken) istek ağa
  // düşer; indirme akışının kendisi de bu daldan geçer ve ocr.js kovaya yazar.
  if (yol.indexOf('/ocr/') !== -1) {
    e.respondWith(
      caches.open(OCR_KOVA).then(c => c.match(e.request)).then(r => r || fetch(e.request))
    );
    return;
  }

  /* (1) SÜRÜMLÜ İSTEK: ?surum=vNNN → o sürümün kovası; kova yoksa ağ
     (sayfa bu SW'den yeni demektir — ağdaki dosya da onun sürümü). */
  if (/^v\d+$/.test(istenenSurum)) {
    const kovaAdi = ONEK + '-' + istenenSurum;
    /* Kova da ağ da yoksa BAŞKA sürümün kovasına düşülmez (v139 doğrulayıcı
       bulgusu: eski hâl o anki SW kovasından veriyordu — çevrimdışında yine
       iki sürüm). Modül yüklenemez; sayfa bunu hata olarak gösterir. */
    /* v139 doğrulayıcı bulgusu Y1: istenen sürüm bu SW'den ESKİYSE ve kovası
       yoksa ağa da gidilmez — ağdaki dosya artık yeni sürümündür (iki sürüm
       karışırdı). Eski sayfa modülü yükleyemez; yenilenince tek sürüme döner. */
    const eskiSurum = +istenenSurum.slice(1) < +SURUM.slice(1);
    e.respondWith(caches.has(kovaAdi)
      .then(var_ => var_ ? kovaAc(kovaAdi).then(c => c.match(temizUrl)) : undefined)
      .then(r => r || (eskiSurum ? new Response('', { status: 504, statusText: 'Eski surum' }) : fetch(e.request)))
      .catch(() => new Response('', { status: 504, statusText: 'Cevrimdisi' })));
    return;
  }

  /* v138: gezinme isteğine (sayfanın kendisi) 2,5 sn SINIR. Sınır geçerse
     kayıtlı kopya açılır. 2,5 sn: Kaan'ın v138 görev metni; web.dev "Largest
     Contentful Paint" iyi eşiğiyle aynı (≤ 2,5 s, https://web.dev/articles/lcp).
     Kayıtlı kopya YOKSA (ilk ziyaret) ağ beklenir. Çevrimdışı: fetch hemen
     reddedilir, kayıtlı kopya hemen açılır.
     Önbellekten açılan sayfanın ilk yüklemedeki alt kaynakları da AYNI
     kovadan verilir (ONBELLEK_ISTEMCI); sonradan yüklenenler (1)'den geçer. */
  const gezinme = e.request.mode === 'navigate';
  const onbellektenAcilan = !gezinme && e.clientId && ONBELLEK_ISTEMCI.has(e.clientId);
  const bekle = p => { if (e.waitUntil) { try { e.waitUntil(p); } catch (h) { /* olay bitti */ } } return p; };
  /* Ağ yanıtı kovaya YALNIZ gezinme HTML'i ise ve sürümü bu SW'ninkiyle aynıysa
     yazılır (kova saflığı). Farklı sürüm görülürse SW güncellemesi istenir. */
  /* v139 doğrulayıcı bulgusu Y1: gezinme HTML'i tarayıcının HTTP önbelleğinden
     (GitHub Pages max-age=600) ESKİ sürümle gelebiliyordu; o sürümün kovası
     silinmişse sayfa modülleri yeni sürümden alırdı. Gezinmede HTML her zaman
     sunucuya doğrulatılır (cache: 'no-cache' — koşullu istek, değişmemişse 304
     ile ucuz). GitHub'ın CDN kenar önbelleği bununla aşılmaz (ASKIDA). */
  const agIstegi = () => {
    if (!gezinme) return e.request;
    try { return new Request(e.request, { cache: 'no-cache' }); }
    catch (h) { return new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin', redirect: 'manual' }); }
  };
  const agdanAl = () => fetch(agIstegi()).then(res => {
    if (gezinme && res && res.ok && typeof res.clone === 'function') {
      const kopya = res.clone();
      bekle(Promise.resolve(kopya.text ? kopya.text() : '').then(metin => {
        const m = /window\.__SURUM\s*=\s*'(v\d+)'/.exec(String(metin || ''));
        if (m && m[1] === SURUM) return kovaAc().then(c => c.put(e.request, new Response(metin, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
        if (m && m[1] !== SURUM && self.registration && self.registration.update) return self.registration.update().catch(() => {});
      }).catch(() => {}));
    }
    return res;
  });
  const onbellek = () => kovaAc().then(c => c.match(e.request, gezinme ? { ignoreSearch: true } : undefined)
    .then(r => {
      if (r) return r;
      // index.html yedeği YALNIZ gezinme isteklerine. Eskiden her cache-miss'e HTML
      // dönüyordu: çevrimdışında kapak istekleri HTML alıp onerror yolunu tetikliyordu.
      if (gezinme) return c.match('./index.html');
      return undefined;
    }));
  const yedek = () => onbellek().then(r => r || new Response('', { status: 504, statusText: 'Cevrimdisi' }));

  if (onbellektenAcilan) {
    e.respondWith(onbellek().then(r => r || agdanAl().catch(yedek)));
    return;
  }
  if (!gezinme) {
    e.respondWith(agdanAl().catch(yedek));
    return;
  }
  bekle(eskiKovaTemizle());
  e.respondWith(new Promise(coz => {
    let bitti = false;
    const ver = (r, kaynak) => {
      if (bitti || !r) return false;
      bitti = true;
      if (kaynak === 'onbellek' && e.resultingClientId) istemciIsaretle(e.resultingClientId);
      coz(r); return true;
    };
    const ag = agdanAl();
    bekle(ag.catch(() => {}));
    const zaman = setTimeout(() => {
      onbellek().then(r => { ver(r, 'onbellek'); }, () => {});   // kopya yoksa ağ beklenmeye devam
    }, GEZINME_SINIR_MS);
    ag.then(r => { clearTimeout(zaman); ver(r, 'ag'); },
      () => { clearTimeout(zaman); yedek().then(r => ver(r, 'onbellek')); });
  }));
});

/* ---------- push bildirimi (bildirim.js ile ortak sözleşme) ----------
   GİZLİLİK: push PAYLOAD'SIZ gelir — sunucu yalnız "uyan" der. Bildirim
   içeriği bildirim.js'in IndexedDB'ye yazdığı özetten üretilir; alıntı
   metni sunucuya hiç gitmediği için burada da ağa hiçbir şey yazılmaz.
   Özet SAYI değil VADE listesi taşır: "bugün kaç alıntı" sayımı push
   ANINDA yapılır — gece yarısı devrinde bayat sayı gösterilmez. */
const BILDIRIM_DB = 'kk_bildirim_v1';
function bildirimOzetOku(anahtar) {
  return new Promise(resolve => {
    let bitti = false;
    const son = v => { if (!bitti) { bitti = true; resolve(v); } };
    try {
      const istek = indexedDB.open(BILDIRIM_DB, 1);
      istek.onupgradeneeded = () => { try { istek.result.createObjectStore('ozet'); } catch (e) { /* mağaza zaten var — sessiz geçiş kasıtlı */ } };
      istek.onsuccess = () => {
        const db = istek.result;
        try {
          const g = db.transaction('ozet', 'readonly').objectStore('ozet').get(anahtar || 'guncel');
          g.onsuccess = () => { son(g.result || null); try { db.close(); } catch (e) { /* zaten kapalı — kasıtlı */ } };
          g.onerror = () => { son(null); try { db.close(); } catch (e) { /* zaten kapalı — kasıtlı */ } };
        } catch (e) { son(null); try { db.close(); } catch (h) { /* zaten kapalı — kasıtlı */ } }
      };
      istek.onerror = () => son(null);
    } catch (e) { son(null); }
  });
}
function bildirimGunIso() {
  const s = new Date();
  return s.getFullYear() + '-' + String(s.getMonth() + 1).padStart(2, '0') +
    '-' + String(s.getDate()).padStart(2, '0');
}
/* ---------- v63+v88: ON BİR TETİK ----------
   ÖNCELİK worker.js'teki ONCELIK dizisiyle BİREBİR aynı olmalı — statik vaka
   kilitler. Sıra = KITLIK/kırılganlık: penceresi en dar olan (kaçırılırsa en
   geç dönen) önce — gecenYil yılda 1 gün, tempo/bag/cilt ayda 1 gün, yarim
   10-gün merdiveni, oneri haftada 1, okuma 7-gün merdiveni, hedef aynı-gün
   bayrağı, alinti vadesi geçtikçe BEKLER (kaçsa da kaybolmaz), parca/gunluk
   süreklidir ve dönüşümlü olarak boş günleri doldurur. */
const ONCELIK = ['gecenYil', 'tempo', 'bag', 'cilt', 'yarim', 'oneri', 'okuma', 'hedef', 'alinti', 'parca', 'gunluk'];
const OKUMA_ESIK = 7;              // worker.js ile aynı — ölçülerek seçildi
const YARIM_ESIK = 10;             // worker.js ile aynı — yarım kitap merdiveni
const PARCA_TEKRAR_GUN = 90;       // bildirim.js ile aynı — parça tekrar penceresi

function swGunFarki(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}
function swEpochGun(gun) {         // parça/günlük dönüşümü için gün paritesi
  return Math.floor(Date.parse(gun + 'T00:00:00Z') / 86400000);
}
/* Tetik hazır mı? worker.js'teki tetikHazirMi'nin İKİZİ — girdi AYNADIR
   (sunucuya gönderilen alanlar), taze veri değil. Böylece sunucunun "gönder"
   kararıyla cihazın "ne göstereyim" kararı ayrışamaz. */
function swTetikHazir(t, ayna, bugun) {
  if (!ayna) return false;
  if (t === 'alinti') return !!ayna.vade && ayna.vade <= bugun;
  if (t === 'okuma') {
    if (!ayna.okumaSonGun) return false;
    const g = swGunFarki(ayna.okumaSonGun, bugun);
    return g >= OKUMA_ESIK && g % OKUMA_ESIK === 0;
  }
  if (t === 'oneri') {
    if (!ayna.oneriVar || ayna.oneriGun === null || ayna.oneriGun === undefined) return false;
    return new Date(bugun + 'T00:00:00Z').getUTCDay() === ayna.oneriGun;
  }
  if (t === 'tempo') return !!ayna.tempoGeride && parseInt(bugun.slice(8, 10), 10) === 1;
  /* v88 — hepsi saf fonksiyon (alanlar + tarih), durum damgası YOK. */
  if (t === 'gunluk') return !!ayna.gunlukVar;
  if (t === 'yarim') {
    if (!ayna.yarimSonGun) return false;
    const g = swGunFarki(ayna.yarimSonGun, bugun);
    return g >= YARIM_ESIK && g % YARIM_ESIK === 0;
  }
  if (t === 'hedef') return !!ayna.hedefGeride && ayna.hedefGun === bugun;
  if (t === 'gecenYil') return !!ayna.gecenYilGun && ayna.gecenYilGun === bugun;
  /* parca: tek günlerde; okunuyor kitap yoksa (gunluk sessizken) her gün —
     iki sürekli tetik fixed sırayla birbirini boğmasın diye tarihe bağlı nöbet. */
  if (t === 'parca') return !!ayna.parcaVar && (swEpochGun(bugun) % 2 === 1 || !ayna.gunlukVar);
  if (t === 'bag') return !!ayna.bagVar && parseInt(bugun.slice(8, 10), 10) === 8;
  if (t === 'cilt') return !!ayna.ciltVar && parseInt(bugun.slice(8, 10), 10) === 15;
  return false;
}
/* Metni ÖZETTEN (taze yerel veri) üretir. Ayrıntı yoksa aynı tetiğin YUMUŞAK
   metnine düşer — SESSİZ KALMAZ: userVisibleOnly gereği her push bir bildirim
   göstermek zorunda; göstermezsek Chrome jenerik bildirim basar ve tekrarında
   aboneliği düşürebilir. */
function bildirimIcerik(tetik, ozet, bugun) {
  if (tetik === 'alinti') {
    const sayi = (ozet && Array.isArray(ozet.vadeler))
      ? ozet.vadeler.filter(v => v && v <= bugun).length : 0;
    return { baslik: sayi === 1 ? '1 alıntı seni bekliyor'
        : (sayi ? sayi + ' alıntı seni bekliyor' : 'Tekrar vakti'),
      govde: (ozet && ozet.ornekMetin) || 'Bugünün tekrar kuyruğu hazır.',
      etiket: 'kitaplik-tekrar', hedef: './index.html?sekme=alinti' };
  }
  if (tetik === 'okuma') {
    const o = ozet && ozet.okuma;
    if (!o || !o.ad) return { baslik: 'Yarım kalan kitabın var',
      govde: 'Kaldığın yerden devam etmeye ne dersin?',
      etiket: 'kitaplik-okuma', hedef: './index.html?sekme=raf' };
    const gun = o.sonGun ? swGunFarki(o.sonGun, bugun) : 0;
    const nerede = o.sayfa ? o.sayfa + '. sayfadasın' : 'başlamıştın';
    return { baslik: o.ad,
      govde: nerede + ' — ' + (gun > 0 ? gun + ' gündür ara verdin.' : 'ara verdin.'),
      etiket: 'kitaplik-okuma',
      hedef: o.id ? './index.html?kitap=' + encodeURIComponent(o.id) : './index.html?sekme=raf' };
  }
  if (tetik === 'oneri') {
    const o = ozet && ozet.oneri;
    if (!o || !o.ad) return { baslik: 'Sırada ne var?',
      govde: 'Rafında seni bekleyenlere bak.',
      etiket: 'kitaplik-oneri', hedef: './index.html?sekme=kesfet' };
    return { baslik: 'Bu hafta: ' + o.ad, govde: o.neden || 'Rafında seni bekliyor.',
      etiket: 'kitaplik-oneri', hedef: './index.html?sekme=kesfet' };
  }
  if (tetik === 'tempo') {
    const t = ozet && ozet.tempo;
    if (!t || !t.hedef) return { baslik: 'Yıl hedefin', govde: 'Tempona göz at.',
      etiket: 'kitaplik-tempo', hedef: './index.html?sekme=ist' };
    return { baslik: 'Yıl hedefin geride',
      govde: 'Bu tempoyla yıl sonunda ~' + t.projeksiyon + ' kitap; hedefin ' + t.hedef + '.',
      etiket: 'kitaplik-tempo', hedef: './index.html?sekme=ist' };
  }
  /* ---------- v88 tetik metinleri ---------- */
  if (tetik === 'gunluk') {
    const o = ozet && ozet.gunluk;
    if (!o || !o.ad) return { baslik: 'Bugün birkaç sayfa?',
      govde: 'Okuduğun kitaba dönmeye ne dersin?',
      etiket: 'kitaplik-gunluk', hedef: './index.html?sekme=raf' };
    const yer = o.sayfa
      ? (o.toplam ? o.sayfa + '/' + o.toplam + '. sayfadasın.' : o.sayfa + '. sayfadasın.')
      : 'Henüz başındasın — bugün birkaç sayfa?';
    return { baslik: o.ad, govde: yer, etiket: 'kitaplik-gunluk',
      hedef: o.id ? './index.html?kitap=' + encodeURIComponent(o.id) : './index.html?sekme=raf' };
  }
  if (tetik === 'yarim') {
    const o = ozet && ozet.yarim;
    if (!o || !o.ad || !o.sonGun) return { baslik: 'Yarım kalan kitabın var',
      govde: 'Kaldığın yerden devam etmeye ne dersin?',
      etiket: 'kitaplik-yarim', hedef: './index.html?sekme=raf' };
    const gun = swGunFarki(o.sonGun, bugun);
    return { baslik: o.ad,
      govde: (gun > 0 ? gun + ' gündür ' : '') + (o.sayfa ? o.sayfa + '. sayfadasın.' : 'ilerleme yok.'),
      etiket: 'kitaplik-yarim',
      hedef: o.id ? './index.html?kitap=' + encodeURIComponent(o.id) : './index.html?sekme=raf' };
  }
  if (tetik === 'hedef') {
    const h = ozet && ozet.hedef;
    /* Özet bayat (başka güne ait) ise sayı UYDURULMAZ — yumuşak metin. */
    if (!h || !h.hedef || h.gun !== bugun) return { baslik: 'Günlük sayfa hedefin',
      govde: 'Bugünün payına göz at.',
      etiket: 'kitaplik-hedef', hedef: './index.html?sekme=ist' };
    return { baslik: 'Günlük sayfa hedefin',
      govde: 'Bugün ' + h.okunan + ' sayfa okudun, hedefin ' + h.hedef + '.',
      etiket: 'kitaplik-hedef', hedef: './index.html?sekme=ist' };
  }
  if (tetik === 'gecenYil') {
    const g = ozet && ozet.gecenYil;
    if (!g || !g.ad || g.gun !== bugun) return { baslik: 'Bugünün bir geçmişi var',
      govde: 'Bitirdiğin kitaplara göz at.',
      etiket: 'kitaplik-gecenyil', hedef: './index.html?sekme=raf' };
    const buYil = parseInt(bugun.slice(0, 4), 10);
    const baslik = (buYil - g.yil === 1) ? 'Geçen yıl bugün' : g.yil + ' yılında bugün';
    return { baslik, govde: g.ad + ' kitabını bitirmiştin.',
      etiket: 'kitaplik-gecenyil',
      hedef: g.id ? './index.html?kitap=' + encodeURIComponent(g.id) : './index.html?sekme=raf' };
  }
  if (tetik === 'bag') {
    const b = ozet && ozet.bag;
    if (!b || !b.kavram) return { baslik: 'Fikirlerin arasında bağ var',
      govde: 'Fikir ağına göz at.',
      etiket: 'kitaplik-bag', hedef: './index.html?sekme=alinti' };
    return { baslik: 'İki kitap, bir fikir',
      govde: '"' + b.kavram + '" — ' + b.k1 + ' ile ' + b.k2 + ' bu kavramda buluşuyor.',
      etiket: 'kitaplik-bag', hedef: './index.html?sekme=alinti' };
  }
  if (tetik === 'cilt') {
    const c = ozet && ozet.cilt;
    if (!c || !c.seri || !(c.gosterilen || []).length) return { baslik: 'Serilerinde boşluk var',
      govde: 'Eksik ciltlere göz at.',
      etiket: 'kitaplik-cilt', hedef: './index.html?sekme=raf' };
    /* TAVAN: en fazla 3 cilt yazılır (oneri.js ile aynı karar) — gosterilen
       zaten kırpılmış gelir, kalan sayıyla söylenir. */
    const coklu = c.gosterilen.length > 1;
    return { baslik: c.seri + ' serisi',
      govde: c.gosterilen.join(' ve ') + '. ' + (coklu ? 'ciltleri' : 'cildi') + ' eksik' +
        (c.kalan > 0 ? ' (ve ' + c.kalan + ' cilt daha)' : '') + '.',
      etiket: 'kitaplik-cilt', hedef: './index.html?seri=' + encodeURIComponent(c.seri) };
  }
  return null;
}
/* ---------- v88: parça seçimi + gösterim geçmişi ----------
   Havuz bildirim.js'te kurulur (bitmiş+özetli kitaplardan süzülmüş paragraflar);
   SW gösterim ANINDA geçmişe yazar — aynı parça 90 gün içinde tekrar seçilmez.
   Geçmiş cihaz-yerelidir, sunucuya hiçbir şey gitmez. */
function parcaSec(ozet, gecmis, bugun) {
  const havuz = (ozet && ozet.parca && Array.isArray(ozet.parca.havuz)) ? ozet.parca.havuz : [];
  const taze = (Array.isArray(gecmis) ? gecmis : [])
    .filter(g => g && g.a && g.g && swGunFarki(g.g, bugun) < PARCA_TEKRAR_GUN);
  const yasak = new Set(taze.map(g => g.a));
  const p = havuz.find(x => x && x.ad && x.metin && !yasak.has(x.k + ':' + x.kay + ':' + x.i));
  if (!p) return null;
  taze.push({ a: p.k + ':' + p.kay + ':' + p.i, g: bugun });
  return { icerik: { baslik: p.ad, govde: p.metin, etiket: 'kitaplik-parca',
      hedef: p.k ? './index.html?kitap=' + encodeURIComponent(p.k) : './index.html' },
    gecmis: taze.slice(-400) };   // 90 günlük pencerede fazlası zaten elenir; tavan emniyet
}
function bildirimGecmisYaz(liste) {
  return new Promise(resolve => {
    let bitti = false;
    const son = () => { if (!bitti) { bitti = true; resolve(); } };
    try {
      const istek = indexedDB.open(BILDIRIM_DB, 1);
      istek.onupgradeneeded = () => { try { istek.result.createObjectStore('ozet'); } catch (e) { /* mağaza zaten var — sessiz geçiş kasıtlı */ } };
      istek.onsuccess = () => {
        const db = istek.result;
        try {
          const tx = db.transaction('ozet', 'readwrite');
          tx.objectStore('ozet').put(liste, 'parcaGecmis');
          tx.oncomplete = () => { son(); try { db.close(); } catch (e) { /* zaten kapalı — kasıtlı */ } };
          tx.onerror = () => { son(); try { db.close(); } catch (e) { /* zaten kapalı — kasıtlı */ } };
          tx.onabort = () => { son(); try { db.close(); } catch (e) { /* zaten kapalı — kasıtlı */ } };
        } catch (e) { son(); try { db.close(); } catch (h) { /* zaten kapalı — kasıtlı */ } }
      };
      istek.onerror = () => son();
    } catch (e) { son(); }
  });
}
self.addEventListener('push', e => {
  e.waitUntil(Promise.all([bildirimOzetOku('ayna'), bildirimOzetOku('guncel'),
    bildirimOzetOku('parcaGecmis')]).then(([ayna, ozet, gecmis]) => {
    const bugun = bildirimGunIso();
    /* HANGİ tetik: aynadan (sunucuyla aynı girdi). NE yazılacağı: özetten.
       Ayna yoksa/hiçbir tetik hazır değilse GENEL yedek — sessizlik YOK. */
    const tetik = ONCELIK.find(t => swTetikHazir(t, ayna, bugun));
    let i = null;
    let gecmisYeni = null;
    if (tetik === 'parca') {
      /* v88: parça içeriği geçmişe bakarak seçilir; havuz tükendiyse (hepsi
         90 gün penceresinde gösterilmiş) yumuşak metin — sessizlik yine YOK. */
      const secim = parcaSec(ozet, gecmis, bugun);
      if (secim) { i = secim.icerik; gecmisYeni = secim.gecmis; }
      else i = { baslik: 'Kitaplığından bir satır', govde: 'Özetlerine yeniden göz atmaya ne dersin?',
        etiket: 'kitaplik-parca', hedef: './index.html' };
    } else if (tetik) i = bildirimIcerik(tetik, ozet, bugun);
    const g = i || { baslik: 'Kitaplığın seni bekliyor',
      govde: 'Bugün için bir hatırlatman var.',
      etiket: 'kitaplik-genel', hedef: './index.html' };
    return self.registration.showNotification(g.baslik, {
      body: g.govde,
      tag: g.etiket,                    // aynı günkü ikinci push üst üste binmez
      icon: './icon-192.png',
      badge: './icon-192.png',
      data: { hedef: g.hedef }
    }).then(() => {
      /* Geçmiş, bildirim GERÇEKTEN gösterildikten sonra yazılır — gösterilmeyen
         parça yakılmaz. Yazım düşerse bir sonraki push aynı parçayı seçebilir
         (kabul edilen küçük risk; veri kaybı yok). */
      if (gecmisYeni) return bildirimGecmisYaz(gecmisYeni);
    });
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  /* v63: hedef artık bildirimin KENDİSİNDE (data.hedef) — her tetik kendi
     ekranına gider (okuma → kitabın detayı, öneri → Keşfet, tempo → Rakamlar,
     alıntı → Alıntılar). Eski bildirimlerde data olmayabilir: alıntı hedefi
     yedek kalır (geriye uyum). */
  const hedef = (e.notification.data && e.notification.data.hedef) || './index.html?sekme=alinti';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(liste => {
    for (const istemci of liste) {
      let ayni = false;
      try { ayni = new URL(istemci.url).origin === self.location.origin; } catch (h) { /* URL ayrıştırılamadı — sessiz geçiş kasıtlı */ }
      if (ayni) {
        /* açık sekme: odakla + sayfaya NEREYE gideceğini söyle. 'tekrar-ac'
           mesajı korunuyor (mevcut vaka + eski SW/sayfa eşleşmesi). */
        istemci.postMessage({ tur: 'bildirim-ac', hedef });
        if (hedef.indexOf('sekme=alinti') !== -1) istemci.postMessage({ tur: 'tekrar-ac' });
        return istemci.focus();
      }
    }
    // kapalıysa derin bağlantı deseniyle aç (?sekme= / ?kitap= boot'ta işlenir)
    return self.clients.openWindow(hedef);
  }));
});

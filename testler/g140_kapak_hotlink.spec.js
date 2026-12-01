'use strict';
/* G140 — KAPAK HOTLINK + YER TUTUCU KAPAK (v140)
   Kusur (ölçüldü 1 Aralık 2026): BKM'nin görsel sunucuları Referer'li isteğe
   gerçek kapak yerine 512×512 "HOTLINK IMAGE NOT FOUND" görseli veriyor.
   Sözleşme:
   · Uzak kapak gösteren HER <img> referrerpolicy="no-referrer" taşır; sahte CDN
     (testler/sunucu.js, 8125 — sayfadan AYRI köken, Referer gelirse 512×512,
     gelmezse 320×525) her görünümde 320×525 verir ve günlükte Referer görünmez.
   · Uzak kapağa giden fetch'ler (HEAD denetimleri) Referer taşımaz.
   · Sayfa geneli politika YOK: Google Books API isteği (anahtar referrer kısıtlı)
     Referer'ini taşımaya devam eder.
   · Yer tutucu tespiti: BKM hotlink (512×512, witcdn/bkmkitap), Open Library boş
     (1×1), Google "image not available" (128×170 …) yakalanır; aynı boyutta
     BAŞKA kökten gelen ya da gerçek kapak yakalanmaz. Listede kapaksız (kesikli
     çerçeve); Baskı denetimi düğmeyle tarar ve işaretler, kayıt değiştirmez.
   · Senkron şeması değişmez.
   MUTASYON DENETİMİ — dosyanın sonundaki notta. */
const fs = require('fs');
const path = require('path');
const { test, expect, tohumla, sahteKitap, rafAc, ayarlarAc } = require('./yardim');
const { pngUret, gif1x1 } = require('./sahte_gorsel');

const KOK = path.join(__dirname, '..');
const CDN = 'http://127.0.0.1:8125/sahte-cdn/';
const ANLIK_V137 = 13;   // g138 E2 ile aynı (senkron şeması v137'den beri değişmedi)
const ALANLAR_V137 = ['ad','adTr','baslamaTarihi','bitisTarihi','cevirmen','ciltNo','dil','durum','eklenme','ertelemeTarihi','etiketler','g','gsG','guncelSayfa','id','isbn','kapak','kapakYerel','notlar','odunc','okumalar','oturumlar','ozetG','ozetUzunluk','ozetVar','puan','puanYok','raf','sahiplik','sayfa','seanslar','seri','silinenNotlar','tur','yayinevi','yazar','yil'];

/* Her vakaya benzersiz yol öneki: paralel işçiler aynı sahte CDN'i paylaşır */
function anahtar() { return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
async function gunluk(page, k) {
  const r = await page.request.get('http://127.0.0.1:8125/gunluk');
  return (await r.json()).filter(g => g.yol.includes(k));
}
/* Kapsamdaki sahte-CDN <img>'leri yüklenene kadar bekler, ölçüleri döndürür */
async function cdnOlc(page, kapsam, en) {
  const oku = () => page.evaluate(s => [...document.querySelectorAll(s + ' img')]
    .filter(i => (i.currentSrc || i.src || '').includes('/sahte-cdn/'))
    .map(i => ({ src: i.currentSrc || i.src, pol: i.referrerPolicy, w: i.naturalWidth, h: i.naturalHeight, tamam: i.complete })), kapsam);
  await expect.poll(async () => { const l = await oku(); return l.length >= en && l.every(x => x.tamam && x.w > 0); },
    { message: kapsam + ': sahte-CDN görselleri yüklendi', timeout: 10000 }).toBe(true);
  return oku();
}
function gercekKapakmi(l, ad) {
  for (const x of l) {
    expect(x.pol, ad + ': referrerpolicy').toBe('no-referrer');
    expect([x.w, x.h], ad + ': gerçek kapak (320×525), hotlink görseli (512×512) DEĞİL — ' + x.src).toEqual([320, 525]);
  }
}
async function refererYok(page, k, enAz) {
  const g = await gunluk(page, k);
  expect(g.length, 'sahte CDN en az ' + enAz + ' istek aldı').toBeGreaterThanOrEqual(enAz);
  expect(g.filter(x => x.referer).map(x => x.yol + ' ← ' + x.referer), 'hiçbir kapak isteği Referer taşımadı').toEqual([]);
}

/* Gerçek kökenli adresler için görsel taklidi (sonra kurulan route agTaklit'ten önce gelir).
   BKM ölçülen davranışı: Referer varsa 512×512, yoksa 320×525. "hotlink-zorla" yolu
   Referer'den bağımsız 512×512 (CDN'in yer tutucu verdiği durum). */
const P = {
  gercek: pngUret(320, 525), bkmTutucu: pngUret(512, 512, [210, 210, 210]),
  googleTutucu: pngUret(128, 170, [230, 230, 230]), googleGercek: pngUret(128, 195),
  kare512: pngUret(512, 512, [20, 90, 160]), olBos: gif1x1()
};
async function gorselRotalari(page, kayit) {
  const ver = (route, b, tur) => route.fulfill({ status: 200, contentType: tur || 'image/png', body: b });
  await page.route(u => /(^|\.)(witcdn\.net|bkmkitap\.com)$/.test(u.hostname), async route => {
    const h = await route.request().allHeaders();
    if (kayit) kayit.push({ url: route.request().url(), referer: h.referer || '' });
    if (route.request().url().includes('hotlink-zorla')) return ver(route, P.bkmTutucu);
    return ver(route, h.referer ? P.bkmTutucu : P.gercek);
  });
  await page.route(u => u.hostname === 'books.google.com', route =>
    ver(route, route.request().url().includes('id=YOKTUR') ? P.googleTutucu : P.googleGercek));
  await page.route(u => u.hostname === 'covers.openlibrary.org', route => ver(route, P.olBos, 'image/gif'));
  await page.route(u => u.hostname === 'i.gr-assets.com', route => ver(route, P.kare512));
}

test.describe('G140 kapak hotlink (Referer\'siz kapak istekleri)', () => {

  test('R1) Kütüphane: liste, ızgara, yoğun, SIRADA şeridi ve yerel-foto yedeği gerçek kapağı Referer\'siz alır', async ({ page }) => {
    const k = anahtar();
    await page.setViewportSize({ width: 551, height: 1000 });
    await tohumla(page, [
      sahteKitap({ id: 'a1', ad: 'Müfettiş', yazar: 'Gogol', kapak: CDN + k + '-liste.png' }),
      sahteKitap({ id: 'a2', ad: 'Yerel Fotoğrafı Bu Cihazda Yok', yazar: 'Y', kapakYerel: true, kapak: CDN + k + '-yerel.png' })
    ]);
    await rafAc(page);
    gercekKapakmi(await cdnOlc(page, '#liste', 2), 'liste');
    gercekKapakmi(await cdnOlc(page, '#ktSiradaSerit', 1), 'SIRADA şeridi');
    await page.click('#duzenIzgara');
    gercekKapakmi(await cdnOlc(page, '#liste', 2), 'ızgara');
    await page.click('#duzenYogun');
    gercekKapakmi(await cdnOlc(page, '#liste', 2), 'yoğun');
    /* yerel-foto yedeği: kapak.js dataset.kpYedek'i atadı */
    const yerel = await page.evaluate(() => {
      const i = document.querySelector('#liste img[data-kp-id="a2"]');
      return i ? { src: i.currentSrc || i.src, pol: i.referrerPolicy } : null;
    });
    expect(yerel && yerel.src, 'yerel fotoğraf yoksa uzak yedek yüklendi').toContain(k + '-yerel.png');
    expect(yerel.pol).toBe('no-referrer');
    await refererYok(page, k, 2);   // tarayıcı aynı adresi bellek önbelleğinden yeniden kullanır: ayrı adres sayısı
  });

  test('R2) Ana Sayfa (devam eden okuma + SIRADA), detay ve Keşfet gerçek kapağı Referer\'siz alır', async ({ page }) => {
    const k = anahtar();
    await page.setViewportSize({ width: 551, height: 1000 });
    await tohumla(page, [
      sahteKitap({ id: 'o1', ad: 'Okunan Kitap', yazar: 'A', durum: 'okunuyor', sayfa: 300, guncelSayfa: 20, kapak: CDN + k + '-devam.png' }),
      sahteKitap({ id: 's1', ad: 'Sıradaki Kitap', yazar: 'B', durum: 'okunacak', sahiplik: 'sahip', kapak: CDN + k + '-sira.png' })
    ]);
    await page.goto('/');
    gercekKapakmi(await cdnOlc(page, '#panel-ana', 2), 'Ana Sayfa');
    /* detay */
    await page.evaluate(() => detayAc('o1'));
    gercekKapakmi(await cdnOlc(page, '#ortuDetay', 1), 'detay');
    await page.keyboard.press('Escape');
    await expect(page.locator('#ortuDetay')).not.toHaveClass(/acik/);
    /* Keşfet */
    await page.click('nav [data-act="sekme"][data-v="kesfet"]');
    await expect(page.locator('#ksIcerik .ks-ust')).toBeVisible();
    gercekKapakmi(await cdnOlc(page, '#ksIcerik', 1), 'Keşfet');
    await refererYok(page, k, 2);
  });

  test('R3) Ekleme formu: arama sonucu küçük kapağı ve seçilen kapak önizlemesi Referer\'siz', async ({ page }) => {
    const k = anahtar();
    await tohumla(page, []);
    await rafAc(page);
    await page.click('.fab[data-act="yeni"]');
    page.__agAyar.worker = { sonuclar: [
      { ad: 'Müfettiş', yazar: 'Nikolay Gogol', yayinevi: '', yil: null, sayfa: null, kapak: CDN + k + '-arama.png', kaynak: 'Goodreads' }] };
    await page.fill('#f-ad', 'müfettiş');
    gercekKapakmi(await cdnOlc(page, '#olSonuc', 1), 'arama sonucu');
    await page.click('#olSonuc .ol-item >> nth=0');
    await expect(page.locator('#kapakOnizle')).toBeVisible();
    gercekKapakmi(await cdnOlc(page, '#kapakOnizle', 1), 'kapak önizleme');
    await refererYok(page, k, 1);
  });

  test('R4) gerçek BKM adresi biçimi: Referer\'siz istek → 320×525 (route istek başlığını görür)', async ({ page }) => {
    const kayit = [];
    await gorselRotalari(page, kayit);
    await tohumla(page, [sahteKitap({ id: 'b1', ad: 'Müfettiş', yazar: 'Gogol',
      kapak: 'https://bkmcdn03.witcdn.net/mufettis-12466621-31-O.png' }),
      sahteKitap({ id: 'b2', ad: 'Müfettiş 2', yazar: 'Gogol', kapak: 'https://cdn.bkmkitap.com/mufettis-12466621-31-O.png' })]);
    await rafAc(page);
    const l = await page.evaluate(() => [...document.querySelectorAll('#liste .kart .plate > img')].map(i => i.complete));
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#liste .kart .plate > img')]
      .filter(i => i.complete && i.naturalWidth > 0).map(i => i.naturalWidth + 'x' + i.naturalHeight).sort().join(',')))
      .toBe('320x525,320x525');
    expect(l.length).toBe(2);
    expect(kayit.length).toBeGreaterThanOrEqual(2);
    expect(kayit.filter(x => x.referer), 'BKM adreslerine Referer gitmedi').toEqual([]);
  });

  test('R5) kendi baskısı kapağını soran HEAD isteği Referer\'siz (zengin.js HEAD\'leri: S1 kaynak taraması)', async ({ page }) => {
    await tohumla(page, [sahteKitap({ id: 'h1', ad: 'X', yazar: 'Y' })]);
    await rafAc(page);
    const s = await page.evaluate(async () => {
      const g = [];
      const asil = window.fetch;
      window.fetch = function (u, o) { g.push({ u: String(u), pol: o && o.referrerPolicy, m: o && o.method }); return Promise.resolve(new Response(null, { status: 404 })); };
      try {
        await window.__baski.kendiKapagiBul('9789750719387');
      } finally { window.fetch = asil; }
      return g.filter(x => x.u.includes('covers.openlibrary.org'));
    });
    expect(s.length, 'Open Library HEAD isteği görüldü (zengin.js HEAD\'leri S1 kaynak taramasında)').toBeGreaterThanOrEqual(1);
    for (const x of s) { expect(x.m).toBe('HEAD'); expect(x.pol, x.u).toBe('no-referrer'); }
  });
});

test.describe('G140 Referer\'e ihtiyaç duyan istekler bozulmadı', () => {

  test('G1) sayfa geneli referrer politikası YOK; Google Books API isteği Referer taşır (anahtar referrer kısıtlı)', async ({ page }) => {
    const gorulen = [];
    await page.route(u => u.hostname === 'www.googleapis.com' && u.pathname.startsWith('/books/'), async route => {
      const h = await route.request().allHeaders();
      gorulen.push({ url: route.request().url(), referer: h.referer || '' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ totalItems: 1,
        items: [{ volumeInfo: { title: 'Tanrı Yanılgısı', authors: ['Richard Dawkins'] } }] }) });
    });
    await tohumla(page, []);
    await rafAc(page);
    expect(await page.evaluate(() => document.querySelectorAll('meta[name="referrer" i]').length), 'meta referrer yok').toBe(0);
    expect(await page.evaluate(() => document.referrer === '' || typeof document.referrer === 'string')).toBe(true);
    await page.click('.fab[data-act="yeni"]');
    await page.fill('#f-ad', 'tanrı yanılgısı');
    await expect(page.locator('#olSonuc .ol-item').first()).toContainText('Tanrı Yanılgısı');
    expect(gorulen.length, 'Google Books arandı').toBeGreaterThanOrEqual(1);
    for (const g of gorulen) {
      expect(g.url).toContain('key=');
      expect(g.referer, 'Google Books isteği Referer taşıyor (anahtar kısıtı bunu ister)').toMatch(/^http:\/\/127\.0\.0\.1:8124\//);
    }
    /* ISBN araması (barkod.js) da aynı anahtarla ve Referer'le gider */
    const n0 = gorulen.length;
    await page.evaluate(() => window.__barkod.isbnAra('9789750719387'));
    expect(gorulen.length).toBeGreaterThan(n0);
    expect(gorulen.slice(n0).every(g => /^http:\/\/127\.0\.0\.1:8124\//.test(g.referer))).toBe(true);
  });
});

test.describe('G140 yer tutucu kapak tespiti', () => {

  test('Y1) ölçüt: üç yer tutucu türü yakalanır; gerçek kapak ve başka kökten aynı boyut yakalanmaz', async ({ page }) => {
    await tohumla(page, []);
    await page.goto('/');
    const s = await page.evaluate(() => {
      const f = window.kapakYerTutucuMu;
      return {
        bkm1: f('https://bkmcdn03.witcdn.net/mufettis-12466621-31-O.png', 512, 512),
        bkm2: f('https://cdn.bkmkitap.com/x-1-O.jpg', 512, 512),
        ol: f('https://covers.openlibrary.org/b/isbn/9789750000000-M.jpg', 1, 1),
        g1: f('https://books.google.com/books/content?id=90z_ygEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api', 128, 170),
        g0: f('https://books.google.com/books/content?id=X&img=1&zoom=0', 575, 750),
        g5: f('https://books.google.com/books/content?id=X&img=1&zoom=5', 57, 80),
        bkmGercek: f('https://bkmcdn03.witcdn.net/mufettis-12466621-31-O.png', 320, 525),
        bkmGercek2: f('https://cdn.bkmkitap.com/anilarda-sait-faik-9451084-55-O.jpg', 246, 400),
        googleGercek: f('https://books.google.com/books/content?id=Y&img=1&zoom=1', 128, 171),
        baskaKok512: f('https://i.gr-assets.com/images/x.jpg', 512, 512),
        baskaKok128: f('https://1k-cdn.com/resimler/kitaplar/x.jpg', 128, 170),
        sahteBkm: f('https://witcdn.net.example.com/x.png', 512, 512),
        bozukAdres: f('::::', 512, 512)
      };
    });
    expect(s).toEqual({ bkm1: 'bkm-hotlink', bkm2: 'bkm-hotlink', ol: 'ol-bos', g1: 'google-yok', g0: 'google-yok', g5: 'google-yok',
      bkmGercek: '', bkmGercek2: '', googleGercek: '', baskaKok512: '', baskaKok128: '', sahteBkm: '', bozukAdres: '' });
  });

  test('Y2) listede yer tutucu gelen kapak kesikli çerçeveye döner (uyarı görseli gösterilmez); gerçek kapak kalır', async ({ page }) => {
    await gorselRotalari(page);
    const kitaplar = [
      sahteKitap({ id: 'y-bkm', ad: 'BKM Yer Tutucu', yazar: 'A', kapak: 'https://bkmcdn03.witcdn.net/hotlink-zorla-1-O.png' }),
      sahteKitap({ id: 'y-gb', ad: 'Google Yer Tutucu', yazar: 'A', kapak: 'https://books.google.com/books/content?id=YOKTUR&printsec=frontcover&img=1&zoom=1&source=gbs_api' }),
      sahteKitap({ id: 'y-ol', ad: 'OL Boş', yazar: 'A', kapak: 'https://covers.openlibrary.org/b/id/1-M.jpg' }),
      sahteKitap({ id: 'g-bkm', ad: 'BKM Gerçek', yazar: 'A', kapak: 'https://bkmcdn03.witcdn.net/mufettis-12466621-31-O.png' }),
      sahteKitap({ id: 'g-gb', ad: 'Google Gerçek', yazar: 'A', kapak: 'https://books.google.com/books/content?id=VAR&printsec=frontcover&img=1&zoom=1' }),
      sahteKitap({ id: 'g-gr', ad: 'Goodreads Kare', yazar: 'A', kapak: 'https://i.gr-assets.com/images/kare.jpg' })
    ];
    await tohumla(page, kitaplar);
    await rafAc(page);
    const durum = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#liste .kart')].map(kart => {
      const p = kart.querySelector('.plate');
      const ad = p && p.dataset.ad;
      return [ad, p ? (p.classList.contains('p-bos') && !p.querySelector('img') ? 'bos' : (p.querySelector('img') && p.querySelector('img').naturalWidth > 0 ? 'kapak' : 'bekliyor')) : 'yok'];
    })));
    const beklenen = { 'BKM Yer Tutucu': 'bos', 'Google Yer Tutucu': 'bos', 'OL Boş': 'bos',
      'BKM Gerçek': 'kapak', 'Google Gerçek': 'kapak', 'Goodreads Kare': 'kapak' };
    await expect.poll(durum, { timeout: 10000 }).toEqual(beklenen);
    /* ızgarada da aynı (gorunum.js yolu) — ad karosu görünür */
    await page.click('#duzenIzgara');
    await expect.poll(durum, { timeout: 10000 }).toEqual(beklenen);
    expect((await page.locator('#liste .kart .plate.p-bos .iz-yedek').allTextContents()).sort(),
      'ızgarada ad karosu').toEqual(['BKM Yer Tutucu', 'Google Yer Tutucu', 'OL Boş'].sort());
    /* Kütüphane SIRADA şeridi ve Ana Sayfa "Sıradaki" (çekirdek ktPlateHata yolu):
       yer tutucular kesikli, gerçekler kapaklı */
    const TUTUCU = ['BKM Yer Tutucu', 'Google Yer Tutucu', 'OL Boş'];
    await page.setViewportSize({ width: 1400, height: 1000 });   // şerit tembel yüklüyor: hepsi görünür olsun
    const levhalar = sec => page.evaluate(s => [...document.querySelectorAll(s)].filter(p => p.dataset.ad)
      .map(p => [p.dataset.ad, p.classList.contains('p-bos') && !p.querySelector('img') ? 'bos'
        : (p.querySelector('img') && p.querySelector('img').complete && p.querySelector('img').naturalWidth > 0 ? 'kapak' : 'bekliyor')]), sec);
    for (const [sec, ad] of [['#ktSiradaSerit .kt-sira-plate', 'Kütüphane SIRADA'], ['#panel-ana .plate', 'Ana Sayfa']]) {
      if (ad === 'Ana Sayfa') await page.goto('/');
      await expect.poll(async () => { const l = await levhalar(sec); return l.length > 0 && l.every(x => x[1] !== 'bekliyor'); },
        { message: ad + ': levhalar yüklendi', timeout: 10000 }).toBe(true);
      const l = await levhalar(sec);
      for (const [kitap, d] of l) expect(d, ad + ': ' + kitap).toBe(TUTUCU.includes(kitap) ? 'bos' : 'kapak');
      expect(l.some(x => TUTUCU.includes(x[0])), ad + ': en az bir yer tutuculu kitap görünüyor').toBe(true);
    }
  });

  test('Y3) arama sonucunda ve form önizlemesinde yer tutucu görsel gösterilmez', async ({ page }) => {
    await gorselRotalari(page);
    await tohumla(page, []);
    await rafAc(page);
    await page.click('.fab[data-act="yeni"]');
    page.__agAyar.worker = { sonuclar: [
      { ad: 'Yer Tutuculu Aday', yazar: 'A', kapak: 'https://bkmcdn03.witcdn.net/hotlink-zorla-2-O.png', kaynak: 'Goodreads' },
      { ad: 'Gerçek Kapaklı Aday', yazar: 'B', kapak: 'https://bkmcdn03.witcdn.net/gercek-2-O.png', kaynak: 'Goodreads' }] };
    await page.fill('#f-ad', 'aday');
    await expect(page.locator('#olSonuc .ol-item')).toHaveCount(2);
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#olSonuc .ol-item')].map(b =>
      (b.querySelector('.oi-ad').textContent) + ':' + (b.querySelector(':scope > img') ? 'img' : 'bos')).sort()), { timeout: 10000 })
      .toEqual(['Gerçek Kapaklı Aday:img', 'Yer Tutuculu Aday:bos']);
    await page.locator('#olSonuc .ol-item', { hasText: 'Yer Tutuculu Aday' }).click();
    await expect(page.locator('#kapakOnizle'), 'yer tutucu önizlemede gösterilmez').toBeHidden({ timeout: 10000 });
  });

  test('Y4) Baskı denetimi: düğmeyle tarar, üç türü işaretler, gerçek kapağı ve kendi fotoğraflı kitabı işaretlemez; kayıt değişmez; 551 / 320 px', async ({ page }) => {
    await gorselRotalari(page);
    await page.setViewportSize({ width: 551, height: 900 });
    await tohumla(page, [
      sahteKitap({ id: 'y-bkm', ad: 'BKM Yer Tutucu', yazar: 'A', kapak: 'https://bkmcdn03.witcdn.net/hotlink-zorla-3-O.png' }),
      sahteKitap({ id: 'y-gb', ad: 'Google Yer Tutucu', yazar: 'A', kapak: 'https://books.google.com/books/content?id=YOKTUR&printsec=frontcover&img=1&zoom=1&source=gbs_api' }),
      sahteKitap({ id: 'y-ol', ad: 'OL Boş', yazar: 'A', kapak: 'https://covers.openlibrary.org/b/isbn/9789750000000-M.jpg' }),
      sahteKitap({ id: 'g-bkm', ad: 'BKM Gerçek', yazar: 'A', kapak: 'https://bkmcdn03.witcdn.net/mufettis-12466621-31-O.png' }),
      sahteKitap({ id: 'g-gr', ad: 'Goodreads Kare', yazar: 'A', kapak: 'https://i.gr-assets.com/images/kare.jpg' }),
      sahteKitap({ id: 'f-yerel', ad: 'Kendi Fotoğrafı', yazar: 'A', kapakYerel: true, kapak: 'https://bkmcdn03.witcdn.net/hotlink-zorla-4-O.png' }),
      sahteKitap({ id: 'k-yok', ad: 'Kapaksız', yazar: 'A' })
    ]);
    await rafAc(page);
    await ayarlarAc(page);
    const once = await page.evaluate(() => JSON.stringify(veri)), depoOnce = await page.evaluate(() => localStorage.getItem('kk_kitaplik_v1'));
    await page.click('#ortuAyar [data-act="bd-denetle"]');
    await expect(page.locator('#bdOrtu')).toHaveClass(/acik/);
    await expect(page.locator('#bdGovde .bd-ozet').first()).toContainText('kapak yer tutucu (taranmadı)');
    await expect(page.locator('#bdGovde .bd-satir[data-bd-kontrol="kapak-yer-tutucu"]')).toHaveCount(0);
    await page.click('#bdOrtu [data-act="bd-yt-tara"]');
    await expect(page.locator('#bdYtSayi')).toHaveText('3', { timeout: 20000 });
    await expect(page.locator('#bdYtIlerleme')).toContainText('5 / 5');
    await expect(page.locator('#bdYtIlerleme')).toContainText('1 kitapta kendi fotoğrafı var');
    const isaretli = await page.evaluate(() => [...document.querySelectorAll('#bdGovde .bd-satir[data-bd-kontrol="kapak-yer-tutucu"]')].map(s => s.dataset.bdId).sort());
    expect(isaretli).toEqual(['y-bkm', 'y-gb', 'y-ol']);
    const s = page.locator('#bdGovde .bd-satir[data-bd-id="y-bkm"]');
    await expect(s.locator('.bd-kontrol')).toHaveText('Kapak yer tutucu');
    await expect(s.locator('.bd-neden')).toContainText('BKM hotlink görseli veriyor (512×512)');
    await expect(page.locator('#bdGovde .bd-satir[data-bd-id="y-gb"] .bd-neden')).toContainText('128×170');
    expect(await page.evaluate(() => JSON.stringify(veri)), 'tarama belleği değiştirmedi').toBe(once);
    expect(await page.evaluate(() => localStorage.getItem('kk_kitaplik_v1')), 'tarama depoyu değiştirmedi').toBe(depoOnce);
    /* JSON dışa aktarımda tarama özeti ve ölçüt kaynağı */
    const govde = await page.evaluate(() => window.__baski.disaGovde());
    expect(govde.yerTutucuTarama).toEqual({ toplam: 5, bakilan: 5, bulunan: 3, yuklenemeyen: 0, kendiFotografiAtlanan: 1, yarida: false });
    expect(govde.kaynaklar.kapakYerTutucu).toContain('KAPAK_YER_TUTUCU');
    expect(govde.bulgular.filter(b => b.kontrol === 'kapak-yer-tutucu').map(b => b.yerTutucu).sort()).toEqual(['bkm-hotlink', 'google-yok', 'ol-bos']);
    /* yeniden tarama mükerrer satır üretmez */
    await page.click('#bdOrtu [data-act="bd-yt-tara"]');
    await expect(page.locator('#bdYtIlerleme')).toContainText('Yer tutucu taraması: 5 / 5', { timeout: 20000 });
    await expect(page.locator('#bdGovde .bd-satir[data-bd-kontrol="kapak-yer-tutucu"]')).toHaveCount(3);
    for (const gen of [551, 320]) {
      await page.setViewportSize({ width: gen, height: 800 });
      const o = await page.evaluate(() => {
        const sh = document.querySelector('#bdOrtu .sheet');
        return { sheet: sh.scrollWidth - sh.clientWidth, belge: document.documentElement.scrollWidth - window.innerWidth,
          tasan: [...document.querySelectorAll('#bdOrtu .bd-satir, #bdOrtu .btn, #bdOrtu .bd-ozet')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 0.5).length };
      });
      expect(o.sheet, gen + ' px: pencere yatay taşmıyor').toBeLessThanOrEqual(0);
      expect(o.belge, gen + ' px: belge yatay taşmıyor').toBeLessThanOrEqual(0);
      expect(o.tasan, gen + ' px: satır / düğme ekran dışına çıkmıyor').toBe(0);
      await page.screenshot({ path: path.join(KOK, 'test-results', 'g140', 'baski_yer_tutucu_' + gen + '.png') });
    }
  });
});

test.describe('G140 kaynak taraması ve şema', () => {

  test('S1) uzak kapak basabilecek her <img> şablonu ve img.src ataması no-referrer taşır', async () => {
    const dosyalar = fs.readdirSync(KOK).filter(f => /\.(js|html)$/.test(f) && !/^(minisearch|zxing\.min)\.js$/.test(f));
    const eksik = [];
    /* yalnız yerel kaynak gösteren img'ler (bilinçli istisna, gerekçeli):
       kpOnizle = kullanıcının seçtiği dosyanın objectURL'i (kapak.js), ocr.js = yerel görsel */
    const ISTISNA = [/id="kpOnizle"/];
    for (const f of dosyalar) {
      if (f === 'ocr.js' || f === 'sw.js') continue;
      const metin = fs.readFileSync(path.join(KOK, f), 'utf8');
      const re = /<img\s[^>]*>/g;   // öznitelikli şablonlar (yorumlardaki "<img>" sözcüğü değil)
      let m;
      while ((m = re.exec(metin))) {
        const t = m[0];
        if (ISTISNA.some(r => r.test(t))) continue;
        if (!/referrerpolicy="no-referrer"|\$\{KAPAK_REF\}|' \+ REF \+ '|\+ REF \+/.test(t)) eksik.push(f + ': ' + t.slice(0, 90));
      }
    }
    expect(eksik, 'referrerpolicy taşımayan <img> şablonu').toEqual([]);
    /* tek kaynak: KAPAK_REF ve gorunum REF gerçekten no-referrer */
    const ana = fs.readFileSync(path.join(KOK, 'index.html'), 'utf8');
    expect(ana).toContain(`const KAPAK_REF = ' referrerpolicy="no-referrer"';`);
    expect(fs.readFileSync(path.join(KOK, 'gorunum.js'), 'utf8')).toContain(`const REF = ' referrerpolicy="no-referrer"';`);
    /* sayfa geneli politika YOK (Google Books anahtarı referrer kısıtlı) */
    expect(/<meta[^>]+name=["']referrer["'][^>]*content=/i.test(ana)).toBe(false);
    /* uzak kapağa giden HEAD fetch'leri */
    const heads = [];
    for (const f of dosyalar) {
      const metin = fs.readFileSync(path.join(KOK, f), 'utf8');
      const re = /fetch\([^;]*method: 'HEAD'[^;]*\)/g;
      let m;
      while ((m = re.exec(metin))) heads.push(f + ': ' + m[0]);
    }
    expect(heads.length, 'HEAD istekleri bulundu').toBeGreaterThanOrEqual(3);
    expect(heads.filter(h => !h.includes("referrerPolicy: 'no-referrer'")), 'Referer taşıyan kapak HEAD isteği').toEqual([]);
  });

  test('E1) senkron şeması DEĞİŞMEDİ: kitapNormalize alanları ve ANLIK_SURUM v137 ile aynı', async ({ page }) => {
    await tohumla(page, [sahteKitap({ id: 'z1' })]);
    await page.goto('/');
    const d = await page.evaluate(() => ({ surum: window.__senkron.ANLIK_SURUM, alanlar: Object.keys(kitapNormalize({ id: 'x', ad: 'y' })).sort() }));
    expect(d).toEqual({ surum: ANLIK_V137, alanlar: ALANLAR_V137 });
  });
});

/* MUTASYON DENETİMİ (v140, koşuldu 2 Aralık 2026 — 10/10 öldürüldü; betik dosyayı
   yedekleyip değiştirir, değişimi dosyada doğrular, g140'ı koşar, geri yazar):
   M1  index.html KAPAK_REF = ''                         → R1 R2 R3 R4 Y2 Y3 Y4 S1 kırmızı
   M2  gorunum.js REF = ''                               → R1 S1
   M3  kapakGorseliBos yalnız naturalWidth ≤ 1           → Y2 Y3
   M4  KAPAK_YER_TUTUCU google boyutu 128×171            → Y1 Y2 Y4
   M5  baski.js tutucuMu sonucu yok sayılır              → Y4
   M6  <meta name="referrer" content="no-referrer">      → G1 S1
   M7  zengin.js olKapakOluMu HEAD'inden referrerPolicy  → S1 (çalışma anı kancası yok: kaynak taraması)
   M8  baski.js HEAD'inden referrerPolicy                → R5 S1
   M9  arama sonucu (ol-item) <img>'inden KAPAK_REF      → R3 S1 Y3
   M10 #kapakImg özniteliği                              → R3 S1
   Hayatta kalabilecek bilinçli fazlalık: kapak.js'in kpYedek atamasından önceki
   img.referrerPolicy satırı — şablonlar özniteliği zaten taşıdığı için tek başına
   kaldırılması gözlenebilir davranışı değiştirmez (emniyet kemeri). */

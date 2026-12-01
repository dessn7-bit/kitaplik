'use strict';
/* G127 — BASKI TUTARLILIK DENETİMİ + YANLIŞ BASKI KAPAĞI TAZELEME (baski.js, v137)
   Sözleşme:
   · Denetim AĞSIZ, kendiliğinden çalışmaz, HİÇBİR KAYDI DEĞİŞTİRMEZ.
   · (a) ISBN öneki ↔ yayınevi: çoğunluk kullanıcının kendi kayıtlarından;
     azınlık "gözden geçir"; tek kayıtlı / çoğunluksuz önek işaretlenmez.
   · (b) yıl ↔ ISBN dönemi: 978-605 / 978-625 + yıl < 2007; yıl boşsa işaret yok.
   · (c) kapak ↔ ISBN: kapak adresindeki ISBN kaydınki değilse; ISBN boşsa işaret yok.
   · Liste satırı: kitap, kontrol, kayıttaki değer, neden; JSON dışa aktarım.
   · Kapak tazeleme: önce yedek; kendi ISBN'iyle bulunan yazılır; bulunamayınca
     ESKİ KAPAK DURUR; tek dokunuşla geri alınır; yeni alan yok.
   MUTASYON DENETİMİ (README yöntemi) — dosyanın sonundaki notta. */
const { test, expect, tohumla, sahteKitap, rafAc, ayarlarAc } = require('./yardim');

/* 12 haneden geçerli ISBN-13 üretir (sağlama hanesi hesaplanır) */
function i13(on12) {
  let top = 0;
  for (let i = 0; i < 12; i++) top += (+on12[i]) * (i % 2 ? 3 : 1);
  return on12 + ((10 - (top % 10)) % 10);
}
/* 9 haneden geçerli ISBN-10 */
function i10(on9) {
  let top = 0;
  for (let i = 0; i < 9; i++) top += (+on9[i]) * (10 - i);
  const s = (11 - (top % 11)) % 11;
  return on9 + (s === 10 ? 'X' : s);
}
const OL = isbn => 'https://covers.openlibrary.org/b/isbn/' + isbn + '-M.jpg';
const CAN1 = i13('978975070001'), CAN2 = i13('978975070002'), CAN3 = i13('978975070003'), CAN4 = i13('978975070004');
const YKY1 = i13('978975080001');            // 978-975-08: tek kayıtlı önek
const ES1 = i13('978975100001'), ES2 = i13('978975100002');   // 978-975-10: 1'e 1 bölünmüş
const T605a = i13('978605332001'), T605b = i13('978605332002'), T605c = i13('978605332003');
const T625 = i13('978625429001');
const BASKA = i13('978014044913');           // kapak adresindeki "başka baskı" ISBN'i

function kutuphane() {
  return [
    sahteKitap({ id: 'c1', ad: 'Can Bir', yazar: 'Y', isbn: CAN1, yayinevi: 'Can Yayınları', yil: 2015, g: 1000 }),
    sahteKitap({ id: 'c2', ad: 'Can İki', yazar: 'Y', isbn: CAN2, yayinevi: 'Can Sanat Yayınları', yil: 2016, g: 1000 }),
    sahteKitap({ id: 'c3', ad: 'Can Üç', yazar: 'Y', isbn: CAN3, yayinevi: 'Can', yil: 2017, g: 1000 }),
    sahteKitap({ id: 'c4', ad: 'Önek Azınlığı', yazar: 'Y', isbn: CAN4, yayinevi: 'Everest Yayınları', yil: 2018, g: 1000 }),
    sahteKitap({ id: 't1', ad: 'Tek Önek', yazar: 'Y', isbn: YKY1, yayinevi: 'Yapı Kredi Yayınları', yil: 2012, g: 1000 }),
    sahteKitap({ id: 'e1', ad: 'Eşit Bir', yazar: 'Y', isbn: ES1, yayinevi: 'Alfa', yil: 2012, g: 1000 }),
    sahteKitap({ id: 'e2', ad: 'Eşit İki', yazar: 'Y', isbn: ES2, yayinevi: 'Kırmızı Kedi', yil: 2012, g: 1000 }),
    sahteKitap({ id: 'y1', ad: 'Suç ve Ceza', yazar: 'Dostoyevski', isbn: T605a, yayinevi: 'İş Bankası Kültür Yayınları', yil: 1866, g: 1000 }),
    sahteKitap({ id: 'y2', ad: 'Yılı Boş', yazar: 'Y', isbn: T605b, yayinevi: 'Türkiye İş Bankası Kültür Yayınları', yil: null, g: 1000 }),
    sahteKitap({ id: 'y3', ad: 'Yılı Doğru', yazar: 'Y', isbn: T605c, yayinevi: 'İş Bankası Kültür Yayınları', yil: 2019, g: 1000 }),
    sahteKitap({ id: 'y4', ad: 'Altı Yüz Yirmi Beş', yazar: 'Y', isbn: T625, yayinevi: 'Z', yil: 1990, g: 1000 }),
    sahteKitap({ id: 'y5', ad: 'Eski Türkiye Öneki', yazar: 'Y', isbn: i13('978975470001'), yayinevi: 'İletişim', yil: 1990, g: 1000 }),
    sahteKitap({ id: 'k1', ad: 'Yanlış Kapak', yazar: 'Y', isbn: i13('978975470002'), yayinevi: 'İletişim', yil: 2001, kapak: OL(BASKA), g: 1000 }),
    sahteKitap({ id: 'k2', ad: 'Kendi Kapağı', yazar: 'Y', isbn: i13('978975470003'), yayinevi: 'İletişim', yil: 2002, kapak: OL(i13('978975470003')), g: 1000 }),
    sahteKitap({ id: 'k3', ad: 'On Haneli Kendi Kapağı', yazar: 'Y', isbn: i13('978014044914'), yayinevi: 'Penguin', yil: 2003, kapak: OL(i10('014044914')), g: 1000 }),
    sahteKitap({ id: 'k4', ad: 'ISBNsiz Kapaklı', yazar: 'Y', isbn: '', yayinevi: 'BKM', yil: null, kapak: OL(BASKA), g: 1000 }),
    sahteKitap({ id: 'k5', ad: 'Google Kapaklı', yazar: 'Y', isbn: i13('978975470004'), yayinevi: 'İletişim', yil: 2004,
      kapak: 'https://books.google.com/books/content?id=AbCdEfGhIjKl&printsec=frontcover&img=1', g: 1000 })
  ];
}
const veriOku = page => page.evaluate(() => JSON.stringify(veri));
const depoOku = page => page.evaluate(() => localStorage.getItem('kk_kitaplik_v1'));
async function denetimAc(page) {
  await page.click('#ortuAyar [data-act="bd-denetle"]');
  await expect(page.locator('#bdOrtu')).toHaveClass(/acik/);
}

test.describe('G127 baskı denetimi (v137)', () => {

  test('A) saf denetim: bilinen çelişkiler işaretlenir; yılı boş, ISBN\'i boş, tek kayıtlı ve çoğunluksuz önek işaretlenmez', async ({ page }) => {
    await tohumla(page, kutuphane());
    await rafAc(page);
    const s = await page.evaluate(async () => {
      const t = await window.__baski.tabloYukle();
      return window.__baski.denetle(veri.kitaplar, t);
    });
    const kume = k => s.bulgular.filter(b => b.kontrol === k).map(b => b.kitapId).sort();
    expect(kume('onek-yayinevi'), 'yalnız çoğunluğa uymayan kayıt').toEqual(['c4']);
    expect(kume('yil-isbn'), '978-605 ve 978-625, yıl < 2007').toEqual(['y1', 'y4']);
    expect(kume('kapak-isbn'), 'kapaktaki ISBN kaydınki değil').toEqual(['k1']);
    expect(s.ozet.kitapSayi).toBe(17);
    expect(s.ozet.tekKayitliOnek, 'tek kayıtlı önek sayılır ama işaretlenmez').toBeGreaterThanOrEqual(1);
    expect(s.ozet.cogunluksuzOnek, '1\'e 1 bölünmüş önek').toBe(1);
    expect(s.ozet.isbnsiz).toBe(1);
    expect(s.ozet.yilsiz).toBe(2);
    /* satır içeriği: kitap, kontrol, kayıttaki değer, neden */
    const c4 = s.bulgular.find(b => b.kitapId === 'c4');
    expect(c4.onek).toBe('978-975-07');
    expect(c4.cogunlukSayi).toBe(3);
    expect(c4.onekKayitSayi).toBe(4);
    expect(c4.deger).toContain('Everest Yayınları');
    expect(c4.neden).toContain('hüküm değil işarettir');
    const y1 = s.bulgular.find(b => b.kitapId === 'y1');
    expect(y1.deger).toContain('1866');
    expect(y1.neden).toContain('2007');
    const k1 = s.bulgular.find(b => b.kitapId === 'k1');
    expect(k1.kapakIsbn).toBe(BASKA);
    expect(k1.deger).toBe(OL(BASKA));
  });

  test('B) yardımcılar: ISBN-10 ↔ 13 dönüşümü, önek çözümü aralık tablosundan, kapak adresinden ISBN', async ({ page }) => {
    await rafAc(page);
    const s = await page.evaluate(async ([on10, on13, bozuk]) => {
      const B = window.__baski, t = await B.tabloYukle();
      return { cevir: B.isbn13(on10), ayni: B.isbn13(on13), bozuk: B.isbn13(bozuk),
        o1: B.onekCoz(on13, t), kaynak: t.kaynak, grupSayi: Object.keys(t.grup).length,
        kOl10: B.kapakIsbn('https://covers.openlibrary.org/b/isbn/' + on10 + '-M.jpg'),
        kSerbest: B.kapakIsbn('https://ornek.example/kapak/' + on13 + '.jpg?x=1'),
        kYok: B.kapakIsbn('https://books.google.com/books/content?id=1234567890123456&img=1'),
        kUrun: B.kapakIsbn('https://ornek.example/urun/1234567890.jpg') };
    }, [i10('014044914'), CAN1, CAN1.slice(0, 12) + ((+CAN1[12] + 1) % 10)]);
    expect(s.cevir).toBe(i13('978014044914'));
    expect(s.ayni).toBe(CAN1);
    expect(s.bozuk, 'sağlaması tutmayan ISBN yok sayılır').toBe('');
    expect(s.o1).toEqual({ ean: '978', grup: '975', yayinci: '07', onek: '978-975-07' });
    expect(s.kaynak).toContain('International ISBN Agency');
    expect(s.grupSayi).toBeGreaterThan(200);
    expect(s.kOl10).toBe(i13('978014044914'));
    expect(s.kSerbest).toBe(CAN1);
    expect(s.kYok, '16 haneli kimlik ISBN değil').toBe('');
    expect(s.kUrun, 'yolsuz 10 hane ISBN sayılmaz').toBe('');
  });

  test('C) arayüz: açılışta çalışmaz; düğmeyle liste gelir; ağa çıkmaz; HİÇBİR kayıt değişmez; 551 ve 320 px taşma yok', async ({ page }) => {
    await page.setViewportSize({ width: 551, height: 900 });
    await tohumla(page, kutuphane());
    await rafAc(page);
    expect(await page.evaluate(() => window.__baski.son()), 'açılışta denetim koşmadı').toBeNull();
    await expect(page.locator('#bdOrtu')).toHaveCount(0);
    await ayarlarAc(page);
    const once = await veriOku(page), depoOnce = await depoOku(page);
    const sayacOnce = JSON.stringify(page.__agSayac);
    await denetimAc(page);
    await expect(page.locator('#bdToplam')).toHaveText('4');
    await expect(page.locator('#bdGovde .bd-ozet').first()).toContainText('17 kitap denetlendi');
    await expect(page.locator('#bdGovde .bd-satir')).toHaveCount(4);
    const satir = page.locator('#bdGovde .bd-satir[data-bd-id="y1"]');
    await expect(satir.locator('.bd-ad')).toContainText('Suç ve Ceza');
    await expect(satir.locator('.bd-kontrol')).toHaveText('Yıl ↔ ISBN dönemi');
    await expect(satir.locator('.bd-deger')).toContainText('Kayıtta: yıl 1866');
    await expect(satir.locator('.bd-neden')).toContainText('özgün eserin yılı');
    await expect(page.locator('#bdGovde .bd-satir[data-bd-id="c4"] .bd-neden')).toContainText('Gözden geçir');
    expect(await veriOku(page), 'denetim belleği değiştirmedi').toBe(once);
    expect(await depoOku(page), 'denetim depoyu değiştirmedi').toBe(depoOnce);
    expect(JSON.stringify(page.__agSayac), 'denetim dış ağa çıkmadı').toBe(sayacOnce);
    for (const gen of [551, 320]) {
      await page.setViewportSize({ width: gen, height: 800 });
      const o = await page.evaluate(() => {
        const s = document.querySelector('#bdOrtu .sheet');
        return { sheet: s.scrollWidth - s.clientWidth, belge: document.documentElement.scrollWidth - window.innerWidth,
          tasan: [...document.querySelectorAll('#bdOrtu .bd-satir, #bdOrtu .btn')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 0.5).length };
      });
      expect(o.sheet, gen + ' px: pencere yatay taşmıyor').toBeLessThanOrEqual(0);
      expect(o.belge, gen + ' px: belge yatay taşmıyor').toBeLessThanOrEqual(0);
      expect(o.tasan, gen + ' px: satır / düğme ekran dışına çıkmıyor').toBe(0);
    }
  });

  test('D) JSON dışa aktarım: bulgular kitap + kontrol + değer + nedenle iner', async ({ page }) => {
    await tohumla(page, kutuphane());
    await rafAc(page);
    await ayarlarAc(page);
    await denetimAc(page);
    const [inen] = await Promise.all([page.waitForEvent('download'), page.click('#bdOrtu [data-act="bd-json"]')]);
    expect(inen.suggestedFilename()).toMatch(/^pinakes-baski-denetimi-.*\.json$/);
    const akis = await inen.createReadStream();
    const parcalar = [];
    for await (const p of akis) parcalar.push(p);
    const j = JSON.parse(Buffer.concat(parcalar).toString('utf8'));
    expect(j.tur).toBe('pinakes-baski-denetimi');
    expect(j.ozet).toMatchObject({ kitapSayi: 17, onekYayinevi: 1, yilIsbn: 2, kapakIsbn: 1 });
    expect(j.bulgular.length).toBe(4);
    for (const b of j.bulgular) {
      expect(b.kitapId && b.ad && b.kontrol && b.kontrolAd && b.deger && b.neden, 'satır alanları dolu').toBeTruthy();
      expect('isbn' in b && 'yayinevi' in b && 'yil' in b && 'kapak' in b).toBe(true);
    }
    expect(j.kaynaklar.isbn13Yil).toContain('isbn-international.org');
  });

  /* ---------- KAPAK TAZELEME ---------- */
  const K_OL = i13('978975470011'), K_GB = i13('978975470012'), K_YOK = i13('978975470013');
  function kapakKutuphanesi() {
    return [
      sahteKitap({ id: 'ol', ad: 'OL Bulur', yazar: 'Y', isbn: K_OL, yayinevi: 'İletişim', yil: 2010, kapak: OL(BASKA), g: 1000 }),
      sahteKitap({ id: 'gb', ad: 'Zincir Bulur', yazar: 'Y', isbn: K_GB, yayinevi: 'İletişim', yil: 2010, kapak: OL(BASKA), g: 1000 }),
      sahteKitap({ id: 'yok', ad: 'Hiçbiri Bulamaz', yazar: 'Y', isbn: K_YOK, yayinevi: 'İletişim', yil: 2010, kapak: OL(BASKA), g: 1000 }),
      sahteKitap({ id: 'temiz', ad: 'Dokunulmaz', yazar: 'Y', isbn: i13('978975470014'), yayinevi: 'İletişim', yil: 2010, kapak: OL(i13('978975470014')), g: 1000 })
    ];
  }
  async function tazelemeHazirla(page, olKapak, google) {
    await page.addInitScript(() => { window.__KK_OY_KAPALI = true; window.__KK_GB_BEKLE = 1; });
    await tohumla(page, kapakKutuphanesi());
    await rafAc(page);
    page.__agAyar.olKapak = olKapak;
    page.__agAyar.google = google;
    await ayarlarAc(page);
    await denetimAc(page);
    await expect(page.locator('#bdToplam')).toHaveText('3');
  }
  const gbYanit = url => decodeURIComponent(url).includes('isbn:' + K_GB)
    ? { totalItems: 1, items: [{ volumeInfo: { title: 'Zincir Bulur', imageLinks: { thumbnail: 'http://books.google.com/books/content?id=ZINCIR&img=1&edge=curl' } } }] }
    : { totalItems: 0, items: [] };

  test('E) kapak tazeleme: önce yedek; kendi ISBN\'iyle bulunan yazılır (OL → zincir); bulunamayınca ESKİ KAPAK DURUR; geri al tek dokunuş', async ({ page }) => {
    const sorulan = [];
    /* v140: yalnız tazelemenin HEAD'i sayılır — listedeki kapak <img>'lerinin GET'i
       (ör. 'temiz' kitabın kendi kapağı) zamanlamaya göre araya giriyordu */
    await tazelemeHazirla(page, (url, yontem) => { if (yontem === 'HEAD') sorulan.push(url); return url.includes(K_OL) ? 200 : 404; }, gbYanit);
    const once = await page.evaluate(() => JSON.parse(JSON.stringify(veri.kitaplar)));
    await page.click('#bdOrtu [data-act="bd-kapak-tazele"]');
    await expect(page.locator('#toast')).toContainText('2 kitapta kendi baskısının kapağı yazıldı, 1 kitapta bulunamadı', { timeout: 20000 });
    /* Open Library kaydın KENDİ ISBN'iyle ve default=false ile soruldu */
    expect([...new Set(sorulan.filter(u => u.includes('default=false')).map(u => u.match(/isbn\/(\d+)/)[1]))].sort()).toEqual([K_GB, K_OL, K_YOK].sort());
    const sonra = await page.evaluate(() => JSON.parse(JSON.stringify(veri.kitaplar)));
    const bul = (l, id) => l.find(k => k.id === id);
    expect(bul(sonra, 'ol').kapak).toBe(OL(K_OL));
    expect(bul(sonra, 'gb').kapak).toBe('https://books.google.com/books/content?id=ZINCIR&img=1');
    expect(bul(sonra, 'yok').kapak, 'bulunamayan: ESKİ KAPAK DURUYOR').toBe(OL(BASKA));
    expect(bul(sonra, 'yok'), 'bulunamayan kayıt hiç değişmedi').toEqual(bul(once, 'yok'));
    expect(bul(sonra, 'temiz')).toEqual(bul(once, 'temiz'));
    /* yeni alan yok: kayıt anahtarları aynı; yalnız kapak ve senkron damgası değişti */
    expect(Object.keys(bul(sonra, 'ol')).sort()).toEqual(Object.keys(bul(once, 'ol')).sort());
    const fark = Object.keys(bul(once, 'ol')).filter(a => JSON.stringify(bul(once, 'ol')[a]) !== JSON.stringify(bul(sonra, 'ol')[a]));
    expect(fark.sort()).toEqual(['g', 'kapak']);
    expect(bul(sonra, 'ol').g, 'senkron damgası tazelendi (mevcut yol)').toBeGreaterThan(1000);
    /* depoya da yazıldı */
    const depo = JSON.parse(await depoOku(page));
    expect(depo.kitaplar.find(k => k.id === 'ol').kapak).toBe(OL(K_OL));
    /* liste satırları sonucu söyler */
    await expect(page.locator('#bdGovde .bd-satir[data-bd-id="yok"] .bd-taze')).toContainText('kendi baskısının kapağı bulunamadı');
    await expect(page.locator('#bdGovde .bd-satir[data-bd-id="ol"] .bd-taze')).toContainText('yazıldı (Open Library)');
    await expect(page.locator('#bdGovde .bd-satir[data-bd-id="gb"] .bd-taze')).toContainText('yazıldı (Google Books)');
    /* ÖNCE yedek: otomatik yedekte işlem öncesi kopya, ESKİ kapaklarla */
    const yedek = await page.evaluate(async () => {
      const l = await window.__otoYedek.metalar();
      const g = JSON.parse(await window.__otoYedek.govdeOku(l[0].id));
      return { tur: l[0].tur, neden: l[0].neden, kapaklar: g.kitaplar.map(k => k.kapak) };
    });
    expect(yedek.tur).toBe('islem');
    expect(yedek.neden).toBe('kapak tazeleme');
    expect(yedek.kapaklar).toEqual(once.map(k => k.kapak));
    /* GERİ AL — tek dokunuş */
    await page.click('#bdOrtu [data-act="bd-kapak-geri"]');
    await expect(page.locator('#toast')).toContainText('2 kitabın kapağı eski adresine döndü');
    const geri = await page.evaluate(() => veri.kitaplar.map(k => k.kapak));
    expect(geri).toEqual(once.map(k => k.kapak));
    await expect(page.locator('#bdOrtu [data-act="bd-kapak-geri"]')).toHaveCount(0);
  });

  test('F) kaynağa ulaşılamazsa "bulunamadı" denmez: ölçülemedi yazılır, eski kapak durur; yedek alınamazsa hiç başlamaz', async ({ page }) => {
    await tazelemeHazirla(page, () => 'hata', 'hata');
    const once = await page.evaluate(() => veri.kitaplar.map(k => k.kapak));
    await page.click('#bdOrtu [data-act="bd-kapak-tazele"]');
    await expect(page.locator('#toast')).toContainText('0 kitapta kendi baskısının kapağı yazıldı, 0 kitapta bulunamadı, 3 ölçülemedi', { timeout: 20000 });
    expect(await page.evaluate(() => veri.kitaplar.map(k => k.kapak))).toEqual(once);
    await expect(page.locator('#bdGovde .bd-satir[data-bd-id="ol"] .bd-taze')).toContainText('ölçülemedi');
    /* yedek alınamıyor → kapaklara dokunulmaz, ağ da sorulmaz */
    page.__agAyar.olKapak = () => 200;
    const n0 = page.__agSayac.olKapak || 0;
    await page.evaluate(() => { window.__otoYedek.islemOncesi = () => Promise.resolve({ alindi: false, neden: 'hata' }); });
    await page.click('#bdOrtu [data-act="bd-kapak-tazele"]');
    await expect(page.locator('#toast')).toContainText('Otomatik yedek alınamadı — kapaklara dokunulmadı');
    expect(await page.evaluate(() => veri.kitaplar.map(k => k.kapak))).toEqual(once);
    expect(page.__agSayac.olKapak || 0).toBe(n0);
  });

  test('H) kayıt arama sürerken değiştiyse tazeleme o kayda dokunmaz; durdurulup yeniden başlatılan koşu yazılmışları atlar', async ({ page }) => {
    await tazelemeHazirla(page, url => (url.includes(K_OL) || url.includes(K_GB)) ? 200 : 404, { totalItems: 0, items: [] });
    const ARADA = 'https://books.google.com/books/content?id=ARADA&img=1';
    /* 'ol' için Open Library sorulduğu ANDA kullanıcı (ya da senkron) o kaydın kapağını değiştiriyor */
    await page.evaluate(([isbn, arada]) => {
      const asil = window.fetch;
      window.fetch = function (u, o) {
        if (String(u).includes(isbn) && o && o.method === 'HEAD') veri.kitaplar.find(k => k.id === 'ol').kapak = arada;
        return asil.apply(this, arguments);
      };
    }, [K_OL, ARADA]);
    await page.click('#bdOrtu [data-act="bd-kapak-tazele"]');
    await expect(page.locator('#toast')).toContainText('1 kitapta kendi baskısının kapağı yazıldı, 1 kitapta bulunamadı', { timeout: 20000 });
    const s = await page.evaluate(() => Object.fromEntries(veri.kitaplar.map(k => [k.id, k.kapak])));
    expect(s.ol, 'arada değişen kapak ezilmedi').toBe(ARADA);
    expect(s.gb).toBe(OL(K_GB));
    await expect(page.locator('#bdGovde .bd-satir[data-bd-id="ol"] .bd-taze')).toContainText('kayıt bu arada değişmiş');
    /* yeniden başlat: yazılmış 'gb' bir daha sorulmaz, etiketi "yazıldı" kalır */
    const sorulan = [];
    page.__agAyar.olKapak = url => { sorulan.push(url); return 404; };
    await page.click('#bdOrtu [data-act="bd-kapak-tazele"]');
    await expect(page.locator('#bdIlerleme')).toContainText('2 / 2', { timeout: 20000 });
    expect(sorulan.filter(u => u.includes('default=false') && u.includes(K_GB)).length, 'yazılmış kitap yeniden sorulmadı').toBe(0);
    await expect(page.locator('#bdGovde .bd-satir[data-bd-id="gb"] .bd-taze')).toContainText('yazıldı');
    expect(await page.evaluate(() => veri.kitaplar.find(k => k.id === 'gb').kapak)).toBe(OL(K_GB));
  });

  test('G) geri al elle değiştirilmiş kapağı EZMEZ', async ({ page }) => {
    await tazelemeHazirla(page, url => (url.includes(K_OL) || url.includes(K_GB)) ? 200 : 404, { totalItems: 0, items: [] });
    await page.click('#bdOrtu [data-act="bd-kapak-tazele"]');
    await expect(page.locator('#toast')).toContainText('2 kitapta kendi baskısının kapağı yazıldı', { timeout: 20000 });
    /* kullanıcı bu arada 'gb' kapağını elle değiştirdi */
    await page.evaluate(() => { veri.kitaplar.find(k => k.id === 'gb').kapak = 'https://books.google.com/books/content?id=ELLE&img=1'; depoKaydet(); });
    await page.click('#bdOrtu [data-act="bd-kapak-geri"]');
    await expect(page.locator('#toast')).toContainText('1 kitabın kapağı eski adresine döndü');
    const s = await page.evaluate(() => Object.fromEntries(veri.kitaplar.map(k => [k.id, k.kapak])));
    expect(s.ol).toBe(OL(BASKA));
    expect(s.gb, 'elle girilen kapak korunur').toBe('https://books.google.com/books/content?id=ELLE&img=1');
  });
});

/* MUTASYON DENETİMİ (v137, README yöntemi: mutasyonu uygula → ilgili vaka kırmızı → geri al)
   M1 baski.js (b): `yil &&` kapısını kaldır / `yil < ISBN13_YIL` → `<=` 2100   → A kırmızı
   M2 baski.js (a): `if(uyeler.length < 2)` tek-kayıt kapısını kaldır           → A kırmızı (çoğunluksuz sayaç / işaret)
   M3 baski.js (c): `kI !== i13` → `kI`  (kendi ISBN'i de işaretlensin)          → A kırmızı
   M4 baski.js tazeleme: bulunamadı dalında `k.kapak = null`                     → E kırmızı (eski kapak durur)
   M5 baski.js kapakGeriAl: `k.kapak !== c.yeni` kapısını kaldır                 → G kırmızı
   Sonuç (2026-11-13): yukarıdakiler + doğrulayıcı sonrası eklenen 4 mutasyon, toplam 19 mutasyonun 19'u kırmızı verdi. */

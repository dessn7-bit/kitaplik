'use strict';
/* G128 — OTOMATİK YEREL YEDEK (otoyedek.js, v137)
   Sözleşme:
   · günlük kopya IndexedDB'de (kk_otoyedek_v1); veri değişmediyse yeni kopya YOK;
   · döndürme: kopyası olan son 7 gün + ondan önceki 4 haftanın haftada birer kopyası;
   · büyük işlemden ÖNCE ayrıca kopya (eşzamanlı yakalanır); kk_geri_v1 "Geri al"
     eskisi gibi çalışır;
   · geri yükleme YALNIZ tam-değiştirme önizlemesinden (eklenecek / güncellenecek /
     silinecek) geçer; önizlemesiz yazım yok;
   · persist() yalnız düğmeyle; sonuç + estimate() gösterilir;
   · yedekler cihazda kalır (senkron gövdesine / JSON yedeğine girmez).
   MUTASYON DENETİMİ notu dosyanın sonunda. */
const { test, expect, tohumla, sahteKitap, rafAc, ayarlarAc, dosyadanYukle, jsonDosya } = require('./yardim');

const G0 = 1700000000000;
const GUN = 86400000;
/* Yerel öğlen: gün anahtarı saat dilimine göre kaymasın */
const T0 = new Date(2026, 10, 13, 12, 0, 0).getTime();   // 13 Kasım 2026 Cuma
function ucKitap() {
  return [
    sahteKitap({ id: 'ka', ad: 'Kitap A', yazar: 'Yazar A', yayinevi: 'Yayın A', g: G0 + 1 }),
    sahteKitap({ id: 'kb', ad: 'Kitap B', yazar: 'Yazar B', g: G0 + 2,
      notlar: [{ id: 'nb1', tip: 'alinti', metin: 'B alıntısı', tarih: '2024-01-01', sayfa: 3, ng: 9 }] }),
    sahteKitap({ id: 'kc', ad: 'Kitap C', yazar: 'Yazar C', g: G0 + 3 })];
}
/* Açılış kopyası KAPALI (vakalar saati kendisi yönetir); açılışı sınayan vaka bayraksız açar */
async function hazirla(page, kitaplar, bayrak) {
  if (bayrak !== false) await page.addInitScript(() => { window.__KK_OY_KAPALI = true; });
  await tohumla(page, { kitaplar: kitaplar || ucKitap(), hedef: { 2026: 10 }, hedefG: { 2026: G0 } });
  await rafAc(page);
  await page.evaluate(() => window.__ozet.hazirBekle());
}
const saat = (page, t) => page.evaluate(x => { window.__KK_OY_SIMDI = x; }, t);
const metalar = page => page.evaluate(() => window.__otoYedek.metalar());
const veriOku = page => page.evaluate(() => JSON.parse(JSON.stringify(veri)));

test.describe('G128 otomatik yerel yedek (v137)', () => {

  test('A) döndürme (saf): son 7 günün hepsi + önceki 4 haftanın en yeni birer kopyası durur, gerisi silinir', async ({ page }) => {
    await hazirla(page);
    const s = await page.evaluate(([t0, gun]) => {
      const O = window.__otoYedek;
      const m = [];
      /* 40 gün, günde bir kopya; en yeni günde ayrıca bir işlem öncesi kopya */
      for (let i = 0; i < 40; i++) m.push({ id: t0 - i * gun, tarih: t0 - i * gun, gun: O.gunAnahtar(t0 - i * gun), hafta: O.haftaAnahtar(t0 - i * gun), tur: 'gunluk' });
      m.push({ id: t0 + 1000, tarih: t0 + 1000, gun: O.gunAnahtar(t0 + 1000), hafta: O.haftaAnahtar(t0 + 1000), tur: 'islem' });
      const sil = new Set(O.dondur(m));
      const kalan = m.filter(x => !sil.has(x.id)).sort((a, b) => b.tarih - a.tarih);
      return { kalanGunFarki: kalan.map(x => Math.abs(Math.round((t0 - x.tarih) / gun))), silSayi: sil.size,
        haftalar: kalan.slice(8).map(x => x.hafta), GUN_SAKLA: O.GUN_SAKLA, HAFTA_SAKLA: O.HAFTA_SAKLA,
        azVeri: O.dondur(m.slice(0, 5)).length,
        /* değişmeyen günlerde kopya yok: 3 kopya 60 güne yayılmış — "takvim günü" sayılsaydı ikisi silinirdi */
        seyrek: O.dondur([0, 30, 60].map(i => ({ id: t0 - i * gun, tarih: t0 - i * gun, gun: O.gunAnahtar(t0 - i * gun), hafta: O.haftaAnahtar(t0 - i * gun) }))).length };
    }, [T0, GUN]);
    expect(s.GUN_SAKLA).toBe(7);
    expect(s.HAFTA_SAKLA).toBe(4);
    /* en yeni 7 gün: 0..6 (0. günde iki kopya) → 8 kayıt */
    expect(s.kalanGunFarki.slice(0, 8)).toEqual([0, 0, 1, 2, 3, 4, 5, 6]);
    /* 13 Kasım Cuma; 7. gün = 6 Kasım Cuma. Önceki haftalar pazartesi başlangıçlı:
       2–8 Kasım haftasından en yeni kalan gün 6 Kasım (7. gün), sonra 1 Kasım Pazar (12),
       25 Ekim (19), 18 Ekim (26) → 4 hafta */
    expect(s.kalanGunFarki.slice(8)).toEqual([7, 12, 19, 26]);
    expect(new Set(s.haftalar).size).toBe(4);
    expect(s.silSayi).toBe(41 - 12);
    expect(s.azVeri, '7 günden az kopya varken hiçbiri silinmez').toBe(0);
    expect(s.seyrek, 'gün = kopyası olan gün; seyrek kopyalar silinmez').toBe(0);
  });

  test('B) günlük kopya: aynı gün ikinci kopya yok; veri değişmediyse ertesi gün de yok; değişince var', async ({ page }) => {
    await hazirla(page);
    await saat(page, T0);
    expect(await page.evaluate(() => window.__otoYedek.gunluk())).toMatchObject({ alindi: true });
    expect(await page.evaluate(() => window.__otoYedek.gunluk())).toMatchObject({ alindi: false, neden: 'bugun-var' });
    await saat(page, T0 + GUN);
    expect(await page.evaluate(() => window.__otoYedek.gunluk()), 'değişiklik yok → kopya yok').toMatchObject({ alindi: false, neden: 'degisiklik-yok' });
    expect((await metalar(page)).length).toBe(1);
    await page.evaluate(() => { veri.kitaplar.find(k => k.id === 'ka').yayinevi = 'Yayın A2'; depoKaydet(); });
    expect(await page.evaluate(() => window.__otoYedek.gunluk())).toMatchObject({ alindi: true });
    const l = await metalar(page);
    expect(l.length).toBe(2);
    expect(l.map(m => m.tur)).toEqual(['gunluk', 'gunluk']);
    expect(l.map(m => m.kitapSayi)).toEqual([3, 3]);
    /* içerik "JSON indir" gövdesiyle aynı anahtarlar: kitaplar + notlar + özetler */
    const g = await page.evaluate(async id => JSON.parse(await window.__otoYedek.govdeOku(id)), l[0].id);
    expect(g.surum).toBe(2);
    expect(Object.keys(g)).toEqual(expect.arrayContaining(['surum', 'tarih', 'kitaplar', 'hedef', 'silinenler', 'ozetler', 'tercihler']));
    expect(g.kitaplar.find(k => k.id === 'ka').yayinevi).toBe('Yayın A2');
    expect(g.kitaplar.find(k => k.id === 'kb').notlar[0].metin).toBe('B alıntısı');
    /* senkron gövdesine ve JSON yedeğine girmez: kütüphane deposunda yedek izi yok */
    const depo = await page.evaluate(() => localStorage.getItem('kk_kitaplik_v1'));
    expect(depo).not.toContain('otoyedek');
    /* hiçbir localStorage anahtarı yedek taşımaz (senkron gövdesi localStorage'daki veriden kurulur);
       "JSON indir" gövdesinin anahtarları = veri + surum/tarih/ozetler/tercihler, yedek alanı yok */
    const ls = await page.evaluate(() => Object.keys(localStorage).map(a => [a, localStorage.getItem(a)]));
    expect(ls.filter(([a, d]) => /otoyedek|oy_/i.test(a) || d.includes('"govde"') || d.includes('kk_otoyedek')).map(x => x[0])).toEqual([]);
    expect(Object.keys(await veriOku(page)).filter(a => /yedek/i.test(a))).toEqual([]);
    expect(Object.keys(JSON.parse(depo)).sort()).toEqual(Object.keys(await veriOku(page)).sort());
  });

  test('C) döndürme uçtan uca: 14 değişen günün kopyasından 7 gün + haftalıklar kalır; boş kütüphane kopyalanmaz', async ({ page }) => {
    await hazirla(page);
    for (let i = 13; i >= 0; i--) {
      await saat(page, T0 - i * GUN);
      await page.evaluate(n => { veri.kitaplar[0].sayfa = 100 + n; depoKaydet(); }, i);
      expect(await page.evaluate(() => window.__otoYedek.gunluk())).toMatchObject({ alindi: true });
    }
    const l = await metalar(page);
    const farklar = l.map(m => Math.round((T0 - m.tarih) / GUN));
    expect(farklar.slice(0, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    /* 6 Kasım Cuma (7) kendi haftasının en yenisi; 1 Kasım Pazar (12) önceki haftanın en yenisi */
    expect(farklar.slice(7), '7. günden eskiler: hafta başına en yeni tek kopya').toEqual([7, 12]);
    /* gövdeler de silindi: meta sayısı = gövde sayısı */
    const govdeSayi = await page.evaluate(() => new Promise(c => {
      const i = indexedDB.open('kk_otoyedek_v1');
      i.onsuccess = () => { const s = i.result.transaction('govde').objectStore('govde').count(); s.onsuccess = () => c(s.result); };
    }));
    expect(govdeSayi).toBe(l.length);
    /* boş kütüphane */
    await saat(page, T0 + 2 * GUN);
    await page.evaluate(() => { veri.kitaplar = []; });
    expect(await page.evaluate(() => window.__otoYedek.gunluk())).toMatchObject({ alindi: false, neden: 'bos-kutuphane' });
    expect(await page.evaluate(() => window.__otoYedek.islemOncesi('x'))).toMatchObject({ alindi: false, neden: 'bos-kutuphane' });
  });

  test('D) açılışta kendiliğinden günlük kopya alınır; işlem öncesi kopya yazımdan ÖNCEKİ hâli dondurur', async ({ page }) => {
    await hazirla(page, null, false);
    await expect.poll(async () => (await metalar(page)).length, { timeout: 15000 }).toBe(1);
    expect((await metalar(page))[0]).toMatchObject({ tur: 'gunluk', kitapSayi: 3 });
    /* eşzamanlı yakalama: çağrıdan HEMEN sonra (await'siz) veri değişse de kopya eski hâli taşır */
    const s = await page.evaluate(async () => {
      veri.kitaplar[0].ad = 'Önceki Ad'; depoKaydet();
      const soz = window.__otoYedek.islemOncesi('deneme işlemi');
      veri.kitaplar[0].ad = 'Sonraki Ad';
      veri.kitaplar.pop();
      const r = await soz;
      const g = JSON.parse(await window.__otoYedek.govdeOku(r.id));
      return { r, ad: g.kitaplar[0].ad, sayi: g.kitaplar.length, l: await window.__otoYedek.metalar() };
    });
    expect(s.r.alindi).toBe(true);
    expect(s.ad).toBe('Önceki Ad');
    expect(s.sayi).toBe(3);
    expect(s.l[0]).toMatchObject({ tur: 'islem', neden: 'deneme işlemi', kitapSayi: 3 });
  });

  test('E) geri yükleme önizlemeden geçer: sayılar görünür, onaysız yazılmaz, Vazgeç bırakır, Uygula döndürür; özet de döner, sonradan yazılan özet silinmez', async ({ page }) => {
    await hazirla(page);
    await saat(page, T0);
    await page.evaluate(async () => { await window.__ozet.kaydet('ka', 'yedekteki özet A'); });
    expect(await page.evaluate(() => window.__otoYedek.gunluk())).toMatchObject({ alindi: true });
    const yedekteki = await veriOku(page);
    /* yedekten SONRA: kb güncellendi, kc silindi, kd eklendi, ka özeti değişti, kb'ye yeni özet yazıldı */
    await page.evaluate(async () => {
      veri.kitaplar.find(k => k.id === 'kb').yayinevi = 'Sonradan';
      veri.kitaplar = veri.kitaplar.filter(k => k.id !== 'kc');
      veri.kitaplar.push(kitapNormalize({ id: 'kd', ad: 'Kitap D', yazar: 'Yazar D' }));
      depoKaydet();
      await window.__ozet.kaydet('ka', 'sonradan değişen özet A');
      await window.__ozet.kaydet('kb', 'yedekten sonra yazılan özet B');
    });
    const once = JSON.stringify(await veriOku(page));
    await ayarlarAc(page);
    const satir = page.locator('#oyListe .oy-satir');
    await expect(satir).toHaveCount(1);
    await expect(satir.locator('.oy-bilgi')).toContainText('3 kitap');
    await expect(satir.locator('.oy-bilgi')).toContainText('13 Kasım 2026');
    await satir.locator('[data-act="oy-yukle"]').click();
    /* ÖNİZLEME: mevcut tam-değiştirme penceresi, sayılarla */
    await expect(page.locator('#kyOrtu')).toHaveClass(/acik/);
    await expect(page.locator('#kyOrtu .ky-ozet').nth(1)).toContainText('1 eklenecek · 1 güncellenecek · 1 silinecek · 1 aynı kalacak');
    await expect(page.locator('#kyOrtu .ky-ozet').nth(1)).toContainText('1 özet kopyadan geri gelecek');
    await expect(page.locator('#kyOrtu .ky-uyari')).toContainText('kopyada olmayan 1 kayıt SİLİNİR');
    expect(JSON.stringify(await veriOku(page)), 'önizleme açıkken hiçbir şey yazılmadı').toBe(once);
    expect(await page.evaluate(() => window.__ozet.oku('ka'))).toBe('sonradan değişen özet A');
    /* Vazgeç → değişmez */
    await page.click('#kyOrtu [data-act="ky-vazgec"]');
    expect(JSON.stringify(await veriOku(page))).toBe(once);
    /* Uygula → yedekteki hâl */
    await satir.locator('[data-act="oy-yukle"]').click();
    await page.click('#kyOrtu [data-act="ky-uygula"]');
    await expect(page.locator('#toast')).toContainText('Geri alındı — 3 kayıt işlendi: 1 eklendi, 1 güncellendi, 1 silindi, 1 özet yazıldı');
    const sonra = await veriOku(page);
    expect(sonra.kitaplar.map(k => k.id).sort()).toEqual(['ka', 'kb', 'kc']);
    expect(sonra.kitaplar.find(k => k.id === 'kb').yayinevi).toBe(yedekteki.kitaplar.find(k => k.id === 'kb').yayinevi);
    expect(sonra.kitaplar.find(k => k.id === 'kb').notlar[0].metin).toBe('B alıntısı');
    const oz = await page.evaluate(() => ({ a: window.__ozet.oku('ka'), b: window.__ozet.oku('kb') }));
    expect(oz.a, 'özet yedekteki hâline döndü').toBe('yedekteki özet A');
    expect(oz.b, 'yedekten sonra yazılan özet SİLİNMEDİ').toBe('yedekten sonra yazılan özet B');
    /* geri yüklemenin kendisi de geri alınabilir: kk_geri_v1 yüklemeden önceki durumu tutuyor */
    const kopya = await page.evaluate(() => window.__ky.anlikOku());
    expect(JSON.stringify(kopya.veri)).toBe(once);
    expect(kopya.ozetler.ka.m).toBe('sonradan değişen özet A');
    /* ve otomatik yedekte işlem öncesi kopya: kd'li durum */
    const l = await metalar(page);
    expect(l[0]).toMatchObject({ tur: 'islem', neden: 'geri alma / yedekten yükleme' });
    const g = await page.evaluate(async id => JSON.parse(await window.__otoYedek.govdeOku(id)), l[0].id);
    expect(g.kitaplar.map(k => k.id).sort()).toEqual(['ka', 'kb', 'kd']);
  });

  test('F) yukle() kendi başına yazmaz; bozuk / kayıp yedek hiçbir şey yazmaz', async ({ page }) => {
    await hazirla(page);
    await saat(page, T0);
    await page.evaluate(() => window.__otoYedek.gunluk());
    await page.evaluate(() => { veri.kitaplar.pop(); depoKaydet(); });
    const once = JSON.stringify(await veriOku(page));
    const id = (await metalar(page))[0].id;
    await page.evaluate(x => window.__otoYedek.yukle(x), id);
    await expect(page.locator('#kyOrtu')).toHaveClass(/acik/);
    expect(JSON.stringify(await veriOku(page)), 'yukle yalnız önizleme açar').toBe(once);
    await page.click('#kyOrtu [data-act="ky-vazgec"]');
    expect(await page.evaluate(() => window.__otoYedek.yukle(123))).toBe(false);
    await expect(page.locator('#toast')).toContainText('hiçbir şey yazılmadı');
    await expect(page.locator('#kyOrtu.acik')).toHaveCount(0);
    expect(JSON.stringify(await veriOku(page))).toBe(once);
  });

  test('G) tam değiştirme: otomatik yedek AYRICA alınır; kk_geri_v1 "Geri al" eskisi gibi çalışır', async ({ page }) => {
    await hazirla(page);
    await ayarlarAc(page);
    const once = await veriOku(page);
    const A = once.kitaplar.find(k => k.id === 'ka');
    await dosyadanYukle(page, jsonDosya({ surum: 2, kitaplar: [A, { ad: 'Kitap E', yazar: 'Yazar E' }], hedef: { 2026: 10 }, hedefG: { 2026: G0 }, ozetler: {} }, 'duzeltme.json'), 'degistir');
    await page.click('#kyOrtu [data-act="ky-uygula"]');
    await expect(page.locator('#toast')).toContainText('Kütüphane dosyadan yüklendi — 2 kayıt işlendi: 1 eklendi, 0 güncellendi, 2 silindi');
    /* kk_geri_v1: tek kayıt 'son', yazımdan önceki durum — biçim ve içerik değişmedi */
    const kopya = await page.evaluate(() => window.__ky.anlikOku());
    expect(kopya.kaynak).toBe('dosya');
    expect(kopya.veri).toEqual(once);
    expect(kopya.sonuc).toEqual({ ekle: 1, guncelle: 0, sil: 2 });
    /* otomatik yedek: işlem öncesi kopya, 3 kitaplı durum */
    await expect.poll(async () => (await metalar(page)).length).toBe(1);
    const m = (await metalar(page))[0];
    expect(m).toMatchObject({ tur: 'islem', neden: 'tam değiştirme', kitapSayi: 3 });
    await expect(page.locator('#oyListe .oy-satir')).toHaveCount(1);
    await expect(page.locator('#oyListe .oy-alt')).toContainText('işlem öncesi: tam değiştirme');
    /* Geri al kartı → aynı boru → eski durum */
    const kart = page.locator('#kyGeriKart');
    await expect(kart).toBeVisible();
    await kart.locator('[data-act="ky-geri"]').click();
    await expect(page.locator('#kyOrtu .sheet-baslik')).toHaveText('Geri al — önceki duruma dön');
    await expect(page.locator('#kyOrtu .ky-ozet').nth(1)).toContainText('2 eklenecek · 0 güncellenecek · 1 silinecek · 1 aynı kalacak');
    await page.click('#kyOrtu [data-act="ky-uygula"]');
    await expect(page.locator('#toast')).toContainText('Geri alındı — 3 kayıt işlendi: 2 eklendi, 0 güncellendi, 1 silindi');
    const sonra = await veriOku(page);
    expect(sonra.kitaplar.map(k => k.ad).sort()).toEqual(['Kitap A', 'Kitap B', 'Kitap C']);
    expect(sonra.kitaplar.find(k => k.id === 'kb').notlar[0].metin).toBe('B alıntısı');
  });

  test('I) yedekteki BOŞ özet (silinmiş özetin mezarı) sonradan yazılan özeti söndürmez; önizleme "geri gelecek" demez', async ({ page }) => {
    await hazirla(page);
    await saat(page, T0);
    /* özet yazılıp silinir → canlı kitabın mezarı yedeğe girer */
    await page.evaluate(async () => { await window.__ozet.kaydet('ka', 'silinecek özet'); await window.__ozet.kaydet('ka', ''); });
    expect(await page.evaluate(() => window.__otoYedek.gunluk())).toMatchObject({ alindi: true });
    const id = (await metalar(page))[0].id;
    const yedekOzet = await page.evaluate(async x => JSON.parse(await window.__otoYedek.govdeOku(x)).ozetler, id);
    expect(yedekOzet.ka && yedekOzet.ka.m, 'ön koşul: yedekte ka için boş kayıt (mezar) var').toBe('');
    await page.evaluate(async () => { await window.__ozet.kaydet('ka', 'yedekten sonra yazılan özet'); });
    await page.evaluate(x => window.__otoYedek.yukle(x), id);
    await expect(page.locator('#kyOrtu')).toHaveClass(/acik/);
    await expect(page.locator('#kyOrtu .ky-ozet').nth(1)).not.toContainText('geri gelecek');
    await page.click('#kyOrtu [data-act="ky-uygula"]');
    await expect(page.locator('#toast')).toContainText('Geri alındı');
    expect(await page.evaluate(() => window.__ozet.oku('ka'))).toBe('yedekten sonra yazılan özet');
  });

  test('J) cihaz saati geri alınmış olsa da az önce alınan kopya döndürmeyle silinmez', async ({ page }) => {
    await hazirla(page);
    for (let i = 9; i >= 0; i--) {
      await saat(page, T0 - i * GUN);
      await page.evaluate(n => { veri.kitaplar[0].sayfa = 200 + n; depoKaydet(); }, i);
      expect(await page.evaluate(() => window.__otoYedek.gunluk())).toMatchObject({ alindi: true });
    }
    await saat(page, T0 - 8 * GUN + 3600000);   // saat 8 gün geri
    await page.evaluate(() => { veri.kitaplar[0].sayfa = 999; depoKaydet(); });
    const r = await page.evaluate(() => window.__otoYedek.islemOncesi('saat geri'));
    expect(r.alindi).toBe(true);
    const s = await page.evaluate(async x => ({ meta: (await window.__otoYedek.metalar()).some(m => m.id === x),
      govde: typeof (await window.__otoYedek.govdeOku(x)) }), r.id);
    expect(s, '"alındı" denen kopya gerçekten duruyor').toEqual({ meta: true, govde: 'string' });
  });

  test('H) persist() yalnız düğmeyle istenir; sonuç ve estimate() kullanımı gösterilir; 551 ve 320 px taşma yok', async ({ page }) => {
    await page.addInitScript(() => {
      window.__persistSayi = 0;
      const st = navigator.storage;
      st.persist = async () => { window.__persistSayi++; return true; };
      st.persisted = async () => window.__persistSayi > 0;
      st.estimate = async () => ({ usage: 5 * 1048576, quota: 2048 * 1048576 });
    });
    await page.setViewportSize({ width: 551, height: 900 });
    await hazirla(page, null, false);
    await expect.poll(async () => (await metalar(page)).length, { timeout: 15000 }).toBe(1);
    await ayarlarAc(page);
    await expect(page.locator('#oyDepo')).toContainText('Kalıcı depolama: kapalı');
    await expect(page.locator('#oyDepo')).toContainText('5,0 MB');
    await expect(page.locator('#oyDepo')).toContainText('2048,0 MB');
    expect(await page.evaluate(() => window.__persistSayi), 'açılış ve Ayarlar persist() istemedi').toBe(0);
    await page.click('#ayBolumIce [data-act="oy-kalici"]');
    await expect(page.locator('#oyDepo')).toContainText('Kalıcı depolama verildi');
    expect(await page.evaluate(() => window.__persistSayi)).toBe(1);
    for (const gen of [551, 320]) {
      await page.setViewportSize({ width: gen, height: 800 });
      const o = await page.evaluate(() => {
        const s = document.querySelector('#ortuAyar .sheet');
        return { sheet: s.scrollWidth - s.clientWidth,
          bilgiGen: document.querySelector('#oyListe .oy-bilgi').getBoundingClientRect().width,
          tasan: [...document.querySelectorAll('#oyListe .oy-satir, #oyListe .btn, #oyDepo, #ayBolumIce [data-act="oy-kalici"]')]
            .filter(e => e.getBoundingClientRect().right > window.innerWidth + 0.5).length };
      });
      expect(o.sheet, gen + ' px: Ayarlar yatay taşmıyor').toBeLessThanOrEqual(0);
      expect(o.tasan, gen + ' px: yedek satırı ekran dışına çıkmıyor').toBe(0);
      expect(o.bilgiGen, gen + ' px: tarih / kitap sayısı satırı ezilmiyor (harf harf alt alta dizilmiyor)').toBeGreaterThanOrEqual(170);
    }
  });
});

/* MUTASYON DENETİMİ (v137, README yöntemi)
   M6 otoyedek.js yaz(): `l[0].iz === y.meta.iz` değişiklik kapısını kaldır      → B kırmızı
   M7 otoyedek.js dondur(): `slice(0, GUN_SAKLA)` → `slice(0, 99)`               → A + C kırmızı
   M8 otoyedek.js yukle(): önizleme yerine doğrudan yazım (veri.kitaplar = …)    → E + F kırmızı
   M9 zengin.js kyUygula: kyAnlikYaz çağrısını kaldır (kk_geri_v1 alınmasın)     → G kırmızı
   M10 otoyedek.js kaliciIste: açılışta çağır                                    → H kırmızı
   Sonuç (2026-11-13): yukarıdakiler + doğrulayıcı sonrası eklenen 4 mutasyon, toplam 19 mutasyonun 19'u kırmızı verdi. */

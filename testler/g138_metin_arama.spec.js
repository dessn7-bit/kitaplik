'use strict';
/* G138 (v138) — özet ve notlarda kelimeyle arama (metinara.js), açılışta ağ
   zaman aşımı (sw.js), cihazda hata kaydı (tani.js), rakamlı ad sıralaması ve
   uzun listede content-visibility.
   Ağ YOK: kurgu metinler bu dosyada; gerçek kullanıcı verisi kullanılmaz. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect, tohumla, sahteKitap, rafAc, rafaGec, ayarlarAc, tehlikeAc, onaylariKabulEt } = require('./yardim');

const KOK = path.join(__dirname, '..');
const DOSYA = 'test-results/g138';
/* sayfa/SW sürümü kaynaktan okunur — her yayında test elle değişmez */
const SURUM = /const CACHE = ONEK \+ '-(v\d+)'/.exec(fs.readFileSync(path.join(KOK, 'sw.js'), 'utf8'))[1];
/* v137 (f5d785d) canlı sürümünden ölçüldü — v138 şemaya dokunmaz */
const ANLIK_V137 = 13;
const ALANLAR_V137 = ['ad','adTr','baslamaTarihi','bitisTarihi','cevirmen','ciltNo','dil','durum','eklenme','ertelemeTarihi','etiketler','g','gsG','guncelSayfa','id','isbn','kapak','kapakYerel','notlar','odunc','okumalar','oturumlar','ozetG','ozetUzunluk','ozetVar','puan','puanYok','raf','sahiplik','sayfa','seanslar','seri','silinenNotlar','tur','yayinevi','yazar','yil'];

/* ---------------- kurgu kütüphane ---------------- */
function kutuphane() {
  return [
    sahteKitap({ id: 'oid', ad: "Oidipus Kolonos'ta", yazar: 'Sofokles', durum: 'bitti',
      notlar: [] }),
    sahteKitap({ id: 'aias', ad: 'Aias', yazar: 'Sofokles', durum: 'bitti' }),
    sahteKitap({ id: 'odys', ad: 'Odysseia', yazar: 'Homeros', durum: 'bitti' }),
    sahteKitap({ id: 'ivan', ad: "İvan İlyiç'in Ölümü", yazar: 'Tolstoy', durum: 'bitti',
      notlar: [{ id: 'n1', tip: 'not', metin: 'Son sayfalarda ölüm korkusu kaybolur ve yerini acıma alır.', tarih: '2026-10-01', sayfa: 80 }] }),
    sahteKitap({ id: 'baslik', ad: 'Ölüm Korkusu Üzerine', yazar: 'Deneme Yazar', durum: 'okunacak' }),
    sahteKitap({ id: 'yum', ad: 'Ses Olayları Defteri', yazar: 'Deneme Yazar', durum: 'bitti' }),
    sahteKitap({ id: 'kanada', ad: 'Göç Günlüğü', yazar: 'Deneme Yazar', durum: 'bitti' }),
    sahteKitap({ id: 'isik', ad: 'Karanlık Oda', yazar: 'Deneme Yazar', durum: 'bitti' }),
    sahteKitap({ id: 'xss', ad: 'Kaçış Denemesi', yazar: 'Deneme Yazar', durum: 'bitti' })
  ];
}
const OZETLER = {
  oid: { m: 'Kolonos halkı yabancının kim olduğunu öğrenince korkar: babasını öldüren ve annesiyle evlenen adam şehirdedir.\n\nOidipus kızlarıyla birlikte tanrılara sığınır.' },
  aias: { m: "Kâhin uyarır: Athena'nın öfkesi yalnız bir gün sürecektir.\n\nAias tanrıların yardımını küçümsemişti; tanrıların öfkesi bu yüzden üstüne çöker." },
  odys: { m: 'Truva sonrası bir yolculuk anlatılır.', o: 'Bu bir dönüş anlatısıdır.\n\nKahramanın dönüşü yirmi yıl sürer ve eve varışla biter.' },
  ivan: { m: 'Bir memurun hastalığı ve çevresinin kayıtsızlığı.' },
  baslik: { m: 'Bahçecilik üzerine kısa bir rehber.' },
  yum: { m: 'Raftaki kitabı aldım. Bahçedeki ağacı budadık. Duvarın rengi soldu. Kuşun kanadı kırıldı. Çocuğun burnu üşüdü.' },
  kanada: { m: "Yazar Kanada'ya göç etti. Sonra biz de Kanada sınırına vardık.\n\nKanada büyük ve soğuk bir ülkedir." },
  isik: { m: 'IŞIK VE GÖLGE bölümü burada başlar.\n\nİnsan karanlıkta ışığı arar.' },
  xss: { m: 'Bu özette <img src=x onerror="window.__xss=1"> etiketi ve kitap kelimesi geçer.' }
};
async function ozetYaz(page, ozetler) {
  await page.waitForFunction(() => window.__ozet && window.__ozet.hazir);
  await page.evaluate(async oz => {
    for (const [id, v] of Object.entries(oz)) await window.__ozet.kaydetHam(id, v.m || '', 1000, v.o || '');
  }, ozetler);
}
async function hazirla(page, kitaplar, ozetler) {
  await tohumla(page, kitaplar || kutuphane());
  await page.goto('/');
  await ozetYaz(page, ozetler || OZETLER);
  await rafaGec(page);
}
async function metinAra(page, q) {
  await page.fill('#arama', q);
  if (!(await page.evaluate(() => window.__mt.aktif()))) await page.click('#mtModDugme');
  await page.waitForFunction(() => window.__mt.asama === 'hazir');
  await expect(page.locator('#liste .mt-satir, #liste .mt-bos').first()).toBeVisible();
  return page.evaluate(() => [...document.querySelectorAll('#liste .mt-satir')].map(e => ({
    id: e.dataset.id, kay: e.dataset.kay, bolum: e.querySelector('.mt-bolum').textContent,
    isaret: [...e.querySelectorAll('mark')].map(m => m.textContent), cumle: e.querySelector('.mt-cumle').textContent })));
}
const idler = r => r.map(x => x.id);

test.describe('G138-A metin araması (metinara.js)', () => {
  test('A1) dört örnek arama sonuç verir; ilk sonuç ilgili kitap, eşleşen kelimeler vurgulu', async ({ page }) => {
    await hazirla(page);
    const r1 = await metinAra(page, 'babasını öldüren');
    expect(r1[0]).toMatchObject({ id: 'oid', kay: 'm' });
    expect(r1[0].isaret).toEqual(['babasını', 'öldüren']);
    const r2 = await metinAra(page, 'tanrıların öfkesi');
    expect(r2[0].id).toBe('aias');
    expect(r2[0].isaret).toEqual(expect.arrayContaining(['tanrıların', 'öfkesi']));
    const r3 = await metinAra(page, 'kahramanın dönüşü');
    expect(r3[0]).toMatchObject({ id: 'odys', kay: 'o' });
    expect(r3[0].bolum).toContain('Ontoloji');
    const r4 = await metinAra(page, 'ölüm korkusu');
    expect(r4[0]).toMatchObject({ id: 'ivan', kay: 'n:n1' });
    expect(r4[0].bolum).toContain('Not');
    expect(idler(r4), 'metin modu başlığa bakmaz (başlık araması normal modda)').not.toContain('baslik');
    await expect(page.locator('#sayac')).toContainText('kitap');
  });

  test('A2) yumuşama kuralı: kitap→kitabı, ağaç→ağacı, renk→rengi, kanat→kanadı, burun→burnu; tek heceli "at" varyant üretmez', async ({ page }) => {
    await hazirla(page);
    for (const q of ['kitap', 'ağaç', 'renk', 'kanat', 'burun'])
      expect(idler(await metinAra(page, q)), q).toContain('yum');
    const d = await page.evaluate(() => {
      const v = window.__mt.dil.varyantlar;
      return { kitap: v('kitap'), agac: v('agac'), renk: v('renk'), kanat: v('kanat'), at: v('at'), top: v('top'),
        olum: v('olum'), burun: v('burun'), dort: v('dort'), kurt: v('kurt'), kirk: v('kirk') };
    });
    /* tek heceli: yalnız -nk (renk/denk). kurt→"kurd" "kurduğu"yu, kırk→"kırg" "kırgın"ı yakalıyordu */
    expect(d).toEqual({ kitap: ['kitab'], agac: [], renk: ['reng'], kanat: ['kanad'], at: [], top: [],
      olum: [], burun: ['burn'], dort: [], kurt: [], kirk: [] });
  });

  test('A3) bilinen yanlış eşleşme kapalı: "kanat" cümle ortasındaki, kesmeli ve (kitapta özel ad olarak görüldüyse) cümle başındaki "Kanada"yı BULMAZ', async ({ page }) => {
    await hazirla(page);
    const r = await metinAra(page, 'kanat');
    expect(idler(r)).not.toContain('kanada');
    expect(idler(await metinAra(page, 'kanat soğuk')), 'cümle başı "Kanada büyük ve soğuk" paragrafı').not.toContain('kanada');
    expect(idler(await metinAra(page, 'kanada')), 'özel adın kendisi yine bulunur').toContain('kanada');
  });

  test('A4) Türkçe büyük/küçük harf: İNSAN, ışık, ISIK (ASCII) ve büyük harfli başlık; İ tek harfe iner', async ({ page }) => {
    await hazirla(page);
    expect(idler(await metinAra(page, 'İNSAN'))).toContain('isik');
    expect(idler(await metinAra(page, 'ışık'))).toContain('isik');
    expect(idler(await metinAra(page, 'ISIK'))).toContain('isik');
    expect(idler(await metinAra(page, 'gölge'))).toContain('isik');
    const s = await page.evaluate(() => window.__mt.dil.simgele('İstanbul IRMAK Işık').map(x => x.t));
    expect(s).toEqual(['istanbul', 'irmak', 'isik']);
  });

  test('A5) özet değişince dizin güncellenir — yalnız o kitap; not ekleme de; yeniden açılışta IDB\'den yüklenir', async ({ page }) => {
    await hazirla(page);
    await metinAra(page, 'babasını');
    const once = await page.evaluate(() => window.__mt.olcum().guncellenen);
    expect(once).toBe(9);
    await page.evaluate(() => window.__ozet.kaydet('aias', 'Zeytin ağaçları arasında geçen bir sahne.'));
    await expect.poll(() => page.evaluate(() => window.__mt.olcum().guncellenen)).toBe(once + 1);
    expect(idler(await metinAra(page, 'zeytin'))).toEqual(['aias']);
    expect(idler(await metinAra(page, 'tanrıların öfkesi')), 'eski metin dizinden çıktı').not.toContain('aias');
    await page.evaluate(() => { const k = veri.kitaplar.find(x => x.id === 'odys'); k.notlar.push({ id: 'yeni1', tip: 'not', metin: 'Penelope dokuduğu örtüyü her gece söker.', tarih: '2026-11-01' }); depoKaydet(); });
    await expect.poll(() => page.evaluate(() => window.__mt.olcum().guncellenen)).toBe(once + 2);
    expect((await metinAra(page, 'örtüyü'))[0]).toMatchObject({ id: 'odys', kay: 'n:yeni1' });
    await page.evaluate(() => window.__mt.kaydetSimdi());
    /* dizin KAPALIYKEN değişiklik: yeniden açılışta yalnız o kitap yenilenir */
    await page.reload();
    await ozetYaz(page, { ivan: { m: 'Mahkeme salonunda geçen uzun bir gün.' } });
    await rafaGec(page);
    const r = await metinAra(page, 'mahkeme');
    expect(idler(r)).toEqual(['ivan']);
    expect(await page.evaluate(() => window.__mt.olcum())).toMatchObject({ kaynak: 'idb', guncellenen: 1 });
  });

  test('A6) ad/yazar araması DEĞİŞMEDİ: mod kapalıyken eski sonuç; mod kapanınca liste geri gelir', async ({ page }) => {
    await hazirla(page);
    await page.fill('#arama', 'ölüm korkusu');
    await expect(page.locator('#liste .kart')).toHaveCount(1);
    await expect(page.locator('#liste .kart .kart-baslik')).toHaveText('Ölüm Korkusu Üzerine');
    await page.fill('#arama', 'sofokles');
    await expect(page.locator('#liste .kart')).toHaveCount(2);
    await expect(page.locator('#mtSecenek')).toBeVisible();
    await page.click('#mtModDugme');
    await expect(page.locator('#mtModDugme')).toHaveAttribute('aria-pressed', 'true');
    await page.click('#mtModDugme');
    await expect(page.locator('#liste .kart')).toHaveCount(2);
    expect(await page.evaluate(() => window.__mt.isciAcik), 'kapatmak dizini silmez (v139: dizin işçide)').toBe(true);
    await page.fill('#arama', '');
    await expect(page.locator('#mtSecenek')).toBeHidden();
  });

  test('A7) sonuca dokununca kitabın ilgili sekmesi açılır: ontoloji sekmesi / not kartı vurgulu', async ({ page }) => {
    await hazirla(page);
    await metinAra(page, 'kahramanın dönüşü');
    await page.click('#liste .mt-satir[data-id="odys"]');
    await expect(page.locator('#ortuDetay')).toHaveClass(/acik/);
    await expect(page.locator('#msSekmeOnto')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#dOntoBlok')).toContainText('Kahramanın dönüşü');
    await page.click('#ortuDetay .d-geri');
    await metinAra(page, 'ölüm korkusu');
    await page.click('#liste .mt-satir[data-id="ivan"]');
    await expect(page.locator('#detayIcerik .not-kart[data-nid="n1"]')).toHaveClass(/mt-vurgu/);
    await expect(page.locator('#detayIcerik .not-kart[data-nid="n1"]')).toBeInViewport();
  });

  test('A8) açılışta yük yok: minisearch.js inmez, metin dizini veritabanı açılmaz', async ({ page }) => {
    await hazirla(page);
    await page.reload();
    await page.waitForFunction(() => window.__ozet && window.__ozet.hazir);
    const d = await page.evaluate(async () => ({
      ms: !!window.MiniSearch || performance.getEntriesByType('resource').some(r => /minisearch/.test(r.name)),
      db: (await indexedDB.databases()).map(x => x.name).includes('kk_metinara_v1') }));
    expect(d).toEqual({ ms: false, db: false });
  });

  test('A9) eşleşen cümle kaçışlıdır (özetteki HTML çalışmaz); hiçbir kitapta yoksa dürüst boş durum', async ({ page }) => {
    await hazirla(page);
    const r = await metinAra(page, 'etiketi');
    expect(r[0].id).toBe('xss');
    expect(r[0].cumle).toContain('<img src=x');
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    await metinAra(page, 'olmayanbirkelime');
    await expect(page.locator('#liste .mt-bos')).toContainText('bu kelimelerin hepsini birlikte');
  });

  test('A11) raf süzgeçleri metin aramasında da geçerli (durum çipi); boşaltınca metin dizini silinir', async ({ page }) => {
    onaylariKabulEt(page);
    const ks = kutuphane();
    ks.find(k => k.id === 'aias').durum = 'okunacak';
    await hazirla(page, ks);
    expect(idler(await metinAra(page, 'öfkesi'))).toContain('aias');
    await page.click('#panel-raf [data-act="filtre"][data-v="okunacak"]');
    await expect(page.locator('#liste .mt-satir')).toHaveCount(1);
    await expect(page.locator('#liste .mt-satir')).toHaveAttribute('data-id', 'aias');
    await page.click('#panel-raf [data-act="filtre"][data-v="bitti"]');
    await expect(page.locator('#liste .mt-satir, #liste .mt-bos').first()).toBeVisible();
    await expect(page.locator('#liste .mt-satir[data-id="aias"]')).toHaveCount(0);
    await page.evaluate(() => window.__mt.kaydetSimdi());
    expect(await page.evaluate(async () => (await indexedDB.databases()).map(x => x.name))).toContain('kk_metinara_v1');
    await ayarlarAc(page);
    await tehlikeAc(page);
    await page.click('#ortuAyar [data-act="tumunu-sil"]');
    await expect(page.locator('#toast')).toContainText('boşaltıldı');
    await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).map(x => x.name))).not.toContain('kk_metinara_v1');
  });

  test('A10) 551 ve 320 px: sonuç satırı ve seçenek taşmaz (ekran görüntüleri test-results/g138)', async ({ page }) => {
    await hazirla(page);
    for (const gen of [551, 320]) {
      await page.setViewportSize({ width: gen, height: 820 });
      await metinAra(page, 'ölüm korkusu');
      const o = await page.evaluate(() => ({
        sayfa: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        tasan: [...document.querySelectorAll('#liste .mt-satir, #mtSecenek, #mtModDugme')]
          .filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5).length }));
      expect(o, gen + ' px').toEqual({ sayfa: 0, tasan: 0 });
      await page.screenshot({ path: path.join(DOSYA, 'metin_arama_' + gen + '.png') });
    }
  });
});

/* ---------------- B: hata kaydı ---------------- */
async function hataUret(page, mesaj) {
  await page.evaluate(m => setTimeout(() => window.__g138HataUret(m), 0), mesaj || null);
}
test.describe('G138-B hata kaydı (tani.js)', () => {
  test('B1) yakalanmayan hata kaydedilir: sürüm, mesaj, dosya, satır, ekran; reddedilen promise de', async ({ page }) => {
    await tohumla(page, kutuphane());
    await rafAc(page);
    await page.addScriptTag({ url: '/testler/g138_hata_uret.js' });
    await page.click('#liste .kart[data-id="aias"]');
    await hataUret(page);
    await expect.poll(() => page.evaluate(() => window.__tani.oku().length)).toBe(1);
    const k = (await page.evaluate(() => window.__tani.oku()))[0];
    expect(k).toMatchObject({ s: SURUM, tur: 'hata', d: 'g138_hata_uret.js', l: 6, n: 1 });
    expect(k.m).toMatch(/^TypeError: /);
    expect(k.e).toBe('raf › detay');
    expect(Date.parse(k.z)).toBeGreaterThan(Date.now() - 60000);
    await page.evaluate(() => { Promise.reject(new Error('reddedildi')); });
    await expect.poll(() => page.evaluate(() => window.__tani.oku().length)).toBe(2);
    expect((await page.evaluate(() => window.__tani.oku()))[1]).toMatchObject({ tur: 'red', m: 'Error: reddedildi' });
  });

  test('B2) kişisel veri yazılmaz: kitap adı, yazar, oda kodu, adres/jeton, e-posta, ISBN, JSON parçası', async ({ page }) => {
    await tohumla(page, [sahteKitap({ id: 'gz', ad: 'Zümrüt Kanatlı Saray', yazar: 'Leyla Gizliyazar' })],
      { kk_senkron_v1: { oda: 'odakodu-xyz123' } });
    await rafAc(page);
    await page.addScriptTag({ url: '/testler/g138_hata_uret.js' });
    await hataUret(page, 'Zümrüt Kanatlı Saray kaydı leyla gizliyazar için düştü; oda odakodu-xyz123 https://ornek.firebaseio.com/odalar/odakodu-xyz123.json?auth=GIZLIJETON ali@ornek.com 9789750700012');
    await page.evaluate(() => setTimeout(() => JSON.parse('{"ozet":"Saray bahçesinde gizli bir mektup bulunur'), 0));
    await page.evaluate(() => { Promise.reject('Saray bahçesinde gizli mektup'); });
    await expect.poll(() => page.evaluate(() => window.__tani.oku().length)).toBe(3);
    const ham = await page.evaluate(() => localStorage.getItem('kk_tani_v1'));
    for (const yasak of ['Zümrüt', 'zümrüt', 'Gizliyazar', 'gizliyazar', 'odakodu', 'GIZLIJETON', 'firebaseio.com/odalar', 'ali@', '978975', 'mektup', 'bahçesinde'])
      expect(ham, yasak).not.toContain(yasak);
    const l = await page.evaluate(() => window.__tani.oku());
    expect(l[0].m).toContain('‹…›');
    expect(l[0].m).toContain('<ornek.firebaseio.com>');
    expect(l[2].m).toBe('(Error olmayan red gerekçesi: string, 29 karakter)');
  });

  test('B2c) döngüdeki hata: 100 aynı hata → temizlik BİR kez, tek kayıt n=100 (kütüphane metni her hatada yeniden taranmaz)', async ({ page }) => {
    const ks = [];
    for (let i = 0; i < 60; i++) ks.push(sahteKitap({ notlar: [{ id: 'n' + i, tip: 'not', metin: 'Uzun bir not metni ' + i + ' içinde birkaç cümle geçer ve döngü sınanır.', tarih: '2026-10-01' }] }));
    await tohumla(page, ks);
    await rafAc(page);
    await page.addScriptTag({ url: '/testler/g138_hata_uret.js' });
    const once = await page.evaluate(() => window.__tani._temizlikSayisi);
    await page.evaluate(() => { for (let i = 0; i < 100; i++) setTimeout(() => window.__g138HataUret('x.foo is not a function in loop'), 0); });
    await expect.poll(() => page.evaluate(() => (window.__tani.oku()[0] || {}).n)).toBe(100);
    expect(await page.evaluate(() => window.__tani.oku().length)).toBe(1);
    expect(await page.evaluate(() => window.__tani._temizlikSayisi) - once).toBe(1);
  });

  test('B2b) tırnaksız not/özet metni, jeton, yıl maskelenir; kısa ad sıradan mesajı BOZMAZ ("Can" yayınevi ↛ "Cannot")', async ({ page }) => {
    /* "Perti" (4+ harf) "properties" içinde ALT DİZGİ — tam sözcük kuralı olmasa maskelenirdi */
    await tohumla(page, [sahteKitap({ id: 'k1', ad: 'İon', yayinevi: 'Can', yazar: 'Platon', cevirmen: 'Perti',
      notlar: [{ id: 'nn', tip: 'not', metin: 'Oyun tamamen Pers başkentinde geçiyor ve tek bir Yunan karakter yok.', tarih: '2026-10-01' }] })]);
    await rafAc(page);
    await page.waitForFunction(() => window.__ozet && window.__ozet.hazir);
    await page.evaluate(() => window.__ozet.kaydetHam('k1', 'Sokrates rapsodos İon ile ilham üzerine konuşur.', 1000, ''));
    await page.addScriptTag({ url: '/testler/g138_hata_uret.js' });
    await page.evaluate(() => { setTimeout(() => { null.alan; }, 0); });
    await hataUret(page, 'Not kaydedilemedi: Oyun tamamen Pers başkentinde geçiyor; özet: rapsodos İon ile ilham üzerine; auth=eyJhbGciOiJIUzI1NiJ9abc123 yıl 2026');
    await page.evaluate(() => { Promise.reject({ name: 'Hata', message: 'tek bir Yunan karakter yok' }); });
    await expect.poll(() => page.evaluate(() => window.__tani.oku().length)).toBe(3);
    const l = await page.evaluate(() => window.__tani.oku());
    expect(l[0].m).toBe("TypeError: Cannot read properties of null (reading 'alan')");
    const ham = l.map(k => k.m).join('\n');   // zaman damgası (z) doğal olarak yıl taşır — yalnız mesajlar
    for (const yasak of ['Pers başkentinde', 'tamamen', 'rapsodos', 'ilham üzerine', 'eyJhbGci', '2026', 'Yunan karakter'])
      expect(ham, yasak).not.toContain(yasak);
    expect(l[1].m).toContain('‹metin›');
    expect(l[1].m).toContain('auth=‹…›');
    /* kod adları tanının bilgisidir — maskelenmez; ayraçsız opak jeton maskelenir */
    expect(await page.evaluate(() => window.__tani.temizle("QuotaExceededError: 'kk_senkron_anlik_v1' lora-italik-latin-ext.woff2 window.__otoYedek2 v131-545 jeton Ab12Cd34Ef56Gh78Ij90")))
      .toBe("QuotaExceededError: 'kk_senkron_anlik_v1' lora-italik-latin-ext.woff2 window.__otoYedek2 v131-545 jeton ‹jeton›");
  });

  test('B3) 200 kayıt sınırı (en eskiler düşer); art arda aynı hata sayaçla tek kayıt', async ({ page }) => {
    await tohumla(page, []);
    await page.goto('/');
    await page.addScriptTag({ url: '/testler/g138_hata_uret.js' });
    await page.evaluate(() => { for (let i = 0; i < 250; i++) setTimeout(() => window.__g138HataUret('hata no ' + i), 0); });
    await expect.poll(() => page.evaluate(() => { const l = window.__tani.oku(); return l.length && l[l.length - 1].m; })).toBe('Error: hata no 249');
    const l = await page.evaluate(() => window.__tani.oku());
    expect(l.length).toBe(200);
    expect(l[0].m, 'en eski 50 kayıt düştü').toBe('Error: hata no 50');
    await page.evaluate(() => localStorage.removeItem('kk_tani_v1'));
    await page.evaluate(() => { for (let i = 0; i < 5; i++) setTimeout(() => window.__g138HataUret('aynı'), 0); });
    await expect.poll(() => page.evaluate(() => (window.__tani.oku()[0] || {}).n)).toBe(5);
    expect(await page.evaluate(() => window.__tani.oku().length)).toBe(1);
  });

  test('B4) Ayarlar ▸ Bu cihaz ▸ Tanı: liste, dışa aktarma (JSON), temizleme; erken açılış hatası da kayıtta', async ({ page }) => {
    await page.addInitScript(() => {
      /* tani.js etiketi DOM'a girdiği an (betik henüz çalışmamışken) hata fırlatılır:
         kayda head'deki tampondan geçerek girmeli. */
      new MutationObserver((l, o) => {
        for (const k of l) for (const n of k.addedNodes) if (n.tagName === 'SCRIPT' && /tani\.js$/.test(n.src || '')) {
          o.disconnect(); window.__g138Tampon = Array.isArray(window.__taniTampon);
          throw new Error('erken açılış hatası');
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await tohumla(page, []);
    await page.goto('/');
    await expect.poll(() => page.evaluate(() => window.__tani.oku().map(k => k.m))).toContain('Error: erken açılış hatası');
    expect(await page.evaluate(() => window.__g138Tampon), 'hata anında tampon açıktı (tani.js henüz yoktu)').toBe(true);
    await ayarlarAc(page);
    await expect(page.locator('#ayBolumTani .kicker')).toHaveText('Tanı');
    await expect(page.locator('#tnListe .tn-satir')).toHaveCount(1);
    await expect(page.locator('#tnListe .tn-mesaj')).toHaveText('Error: erken açılış hatası');
    const [inen] = await Promise.all([page.waitForEvent('download'), page.click('#ayBolumTani [data-act="tn-disa"]')]);
    expect(inen.suggestedFilename()).toMatch(/^pinakes-tani-\d{4}-\d{2}-\d{2}\.json$/);
    const govde = JSON.parse(fs.readFileSync(await inen.path(), 'utf8'));
    expect(govde).toMatchObject({ tur: 'pinakes-tani', surum: SURUM, kayitSayisi: 1 });
    expect(govde.kayitlar[0].m).toBe('Error: erken açılış hatası');
    await page.click('#ayBolumTani [data-act="tn-temizle"]');
    await expect(page.locator('#tnSayi')).toHaveText('Kayıtlı hata yok.');
    await expect(page.locator('#ayBolumTani [data-act="tn-disa"]')).toBeDisabled();
    expect(await page.evaluate(() => localStorage.getItem('kk_tani_v1'))).toBeNull();
  });

  test('B5) tanı kaydı JSON yedeğine ve kütüphane deposuna girmez', async ({ page }) => {
    await tohumla(page, [sahteKitap({ id: 'y1' })]);
    await page.goto('/');
    await page.evaluate(() => window.__tani._ekle(window.__tani._kayitKur('hata', 'yedek denemesi', 'x.js', 1, 1)));
    const depo = await page.evaluate(() => localStorage.getItem('kk_kitaplik_v1'));
    expect(depo).not.toContain('yedek denemesi');
    const govde = await page.evaluate(async () => { await window.__otoYedek.gunluk(); const l = await window.__otoYedek.metalar(); return window.__otoYedek.govdeOku(l[0].id); });
    expect(govde).not.toContain('yedek denemesi');
    expect(govde).not.toContain('kk_tani');
  });
});

/* ---------------- C: açılışta ağ zaman aşımı (sw.js) ---------------- */
function swKur(ayar) {
  const a = ayar || {};
  const kod = fs.readFileSync(path.join(KOK, 'sw.js'), 'utf8');
  const dinleyici = {};
  const depo = new Map();
  const anahtar = i => (i && i.url) || i;
  const sahteCache = { put: async (i, y) => { depo.set(anahtar(i), y); }, match: async i => depo.get(anahtar(i)), addAll: async () => {} };
  const sayac = { fetch: 0 };
  const ctx = {
    self: { location: { origin: 'https://dessn7-bit.github.io', pathname: '/pinakes/sw.js' },
      addEventListener: (t, f) => { dinleyici[t] = f; }, skipWaiting: () => {}, clients: { claim: () => {} } },
    caches: { open: async () => sahteCache, keys: async () => [], delete: async () => {}, match: async i => depo.get(anahtar(i)) },
    fetch: (istek) => {
      sayac.fetch++;
      if (a.cevrimdisi) return Promise.reject(new TypeError('Failed to fetch'));
      /* v139: gezinme yanıtı sürümlü HTML taşır — SW kovaya yalnız kendi sürümünü yazar */
      const html = "<script>window.__SURUM = '" + (a.agSurum || SURUM) + "';</script>AG-" + anahtar(istek);
      const yanit = () => ({ ok: true, govde: 'AG-' + anahtar(istek), text: async () => html, clone: () => yanit() });
      return new Promise(c => setTimeout(() => c(yanit()), a.gecikme || 0));
    },
    Response: class { constructor(g, o) { this.govde = g; Object.assign(this, o || {}); } }, Request: class { constructor(i, o) { this.url = (i && i.url) || i; this.mode = i && i.mode === 'navigate' ? 'same-origin' : (i && i.mode); Object.assign(this, o || {}); } },
    URL, console, setTimeout, clearTimeout, Set, Map, Promise
  };
  vm.createContext(ctx);
  vm.runInContext(kod, ctx);
  for (const [k, v] of Object.entries(a.onbellek || {})) depo.set(k, v);
  return { dinleyici, depo, sayac };
}
async function swIstek(k, url, mod, ek) {
  let soz = null; const bekleyen = [];
  const olay = Object.assign({ request: { url, method: 'GET', mode: mod || 'no-cors' },
    respondWith: p => { soz = p; }, waitUntil: p => { bekleyen.push(p); } }, ek || {});
  const t0 = Date.now();
  k.dinleyici.fetch(olay);
  const yanit = soz ? await soz : null;
  return { yanit, ms: Date.now() - t0, bekleyen };
}
const SAYFA = 'https://dessn7-bit.github.io/pinakes/index.html';
const KABUK = { './index.html': { govde: 'KAYITLI-KABUK' } };

test.describe('G138-C gezinme zaman aşımı (sw.js)', () => {
  test('C1) ağ 2,5 sn içinde yanıt vermezse kayıtlı kopya açılır; ağ yanıtı gelince önbellek ARKADAN tazelenir', async () => {
    const k = swKur({ gecikme: 4000, onbellek: { [SAYFA]: { govde: 'ESKI-SAYFA' } } });
    const r = await swIstek(k, SAYFA, 'navigate', { resultingClientId: 'c1' });
    expect(r.yanit.govde).toBe('ESKI-SAYFA');
    expect(r.ms).toBeGreaterThanOrEqual(2400);
    expect(r.ms).toBeLessThan(3400);
    await Promise.all(r.bekleyen);
    expect(k.depo.get(SAYFA).govde, 'arkadan tazelendi (aynı sürüm)').toContain('AG-' + SAYFA);
  });
  test('C2) hızlı ağ: ağ yanıtı verilir (kayıtlı kopya beklenmez)', async () => {
    const k = swKur({ gecikme: 50, onbellek: { [SAYFA]: { govde: 'ESKI-SAYFA' } } });
    const r = await swIstek(k, SAYFA, 'navigate');
    expect(r.yanit.govde).toBe('AG-' + SAYFA);
    expect(r.ms).toBeLessThan(1000);
  });
  test('C3) kayıtlı kopya yoksa (ilk ziyaret) yavaş ağ beklenir — boş sayfa yok', async () => {
    const k = swKur({ gecikme: 3200 });
    const r = await swIstek(k, SAYFA, 'navigate');
    expect(r.yanit.govde).toBe('AG-' + SAYFA);
    expect(r.ms).toBeGreaterThanOrEqual(3100);
  });
  test('C4) çevrimdışı: kayıtlı kabuk HEMEN açılır (2,5 sn beklenmez); gezinme olmayan istek HTML almaz', async () => {
    const k = swKur({ cevrimdisi: true, onbellek: KABUK });
    const r = await swIstek(k, 'https://dessn7-bit.github.io/pinakes/?kitap=abc', 'navigate');
    expect(r.yanit.govde).toBe('KAYITLI-KABUK');
    expect(r.ms).toBeLessThan(300);
    const g = await swIstek(k, 'https://dessn7-bit.github.io/pinakes/icon-192.png', 'no-cors');
    expect(g.yanit.status).toBe(504);
  });
  test('C5) önbellekten açılan sayfanın alt kaynakları da önbellekten (sürüm tutarlılığı); öbür sayfalar ağ-önce', async () => {
    const JS = 'https://dessn7-bit.github.io/pinakes/zengin.js';
    const k = swKur({ gecikme: 4000, onbellek: { [SAYFA]: { govde: 'ESKI-SAYFA' }, [JS]: { govde: 'ESKI-JS' } } });
    await swIstek(k, SAYFA, 'navigate', { resultingClientId: 'sekme1' });
    const r = await swIstek(k, JS, 'no-cors', { clientId: 'sekme1' });
    expect(r.yanit.govde).toBe('ESKI-JS');
    expect(r.ms).toBeLessThan(300);
    const k2 = swKur({ gecikme: 30, onbellek: { [JS]: { govde: 'ESKI-JS' } } });
    const r2 = await swIstek(k2, JS, 'no-cors', { clientId: 'baskaSekme' });
    expect(r2.yanit.govde).toBe('AG-' + JS);
  });
});

test.describe('G138-C gerçek service worker (Chromium)', () => {
  test.use({ serviceWorkers: 'allow' });
  async function swHazir(page) {
    await tohumla(page, [sahteKitap({ id: 's1', ad: 'SW Kitabı' })]);
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  }
  test('C6) yavaş ağ (6 sn): sayfa ≈2,5 sn\'de kayıtlı kopyadan açılır; çevrimdışı açılış çalışır', async ({ page, context }) => {
    await swHazir(page);
    await context.route(u => u.origin === 'http://127.0.0.1:8124' && (u.pathname === '/' || u.pathname === '/index.html'),
      async r => { await new Promise(x => setTimeout(x, 6000)); try { await r.continue(); } catch (e) { /* sayfa kapandı */ } });
    const t0 = Date.now();
    await page.reload({ waitUntil: 'domcontentloaded' });
    const sure = Date.now() - t0;
    expect(sure).toBeGreaterThan(2000);
    expect(sure).toBeLessThan(5000);
    await expect(page.locator('#panel-ana')).toBeVisible();
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.setOffline(true);
    const t1 = Date.now();
    await page.reload({ waitUntil: 'domcontentloaded' });
    expect(Date.now() - t1).toBeLessThan(2000);
    await expect(page.locator('.app-title')).toHaveText('Pinakes');
    await context.setOffline(false);
  });
  test('C7) yeni sürüm güncelleme akışı bozulmaz (yavaş ağda bile): yeni sw kurulur, eski kova silinir, sayfa açılır', async ({ browser }) => {
    /* Playwright SW betiğinin güncelleme isteğini route ile YAKALAYAMIYOR (denendi:
       0 yakalama). Bu yüzden uygulamanın kopyası geçici klasörden kendi küçük
       sunucusuyla servis edilir ve sw.js DİSKTE değiştirilir. */
    const http = require('http');
    const kok = path.join(KOK, DOSYA, 'sw_kopya');
    fs.rmSync(kok, { recursive: true, force: true });
    const sw = fs.readFileSync(path.join(KOK, 'sw.js'), 'utf8');
    const assets = /const ASSETS = (\[[^\]]*\])/.exec(sw)[1].match(/'[^']+'/g).map(x => x.slice(1, -1));
    for (const a of assets.concat(['./sw.js'])) {
      const h = path.join(kok, a);
      fs.mkdirSync(path.dirname(h), { recursive: true });
      fs.copyFileSync(path.join(KOK, a), h);
    }
    let yavas = false;
    const sunucu = http.createServer((i, y) => {
      let yol = decodeURIComponent(new URL(i.url, 'http://x').pathname);
      if (yol === '/') yol = '/index.html';
      const d = path.join(kok, yol);
      if (!fs.existsSync(d)) { y.writeHead(404); y.end(); return; }
      const tur = /\.js$/.test(d) ? 'text/javascript' : /\.html$/.test(d) ? 'text/html; charset=utf-8' : 'application/octet-stream';
      const gonder = () => { y.writeHead(200, { 'Content-Type': tur, 'Cache-Control': 'no-store' }); fs.createReadStream(d).pipe(y); };
      if (yavas && yol === '/index.html') setTimeout(gonder, 6000); else gonder();
    });
    await new Promise(c => sunucu.listen(0, '127.0.0.1', c));
    const taban = 'http://127.0.0.1:' + sunucu.address().port + '/';
    const ctx = await browser.newContext({ serviceWorkers: 'allow' });
    await ctx.route(u => !u.href.startsWith(taban), r => r.abort());
    try {
      const page = await ctx.newPage();
      await page.goto(taban);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload();
      expect(await page.evaluate(() => caches.keys())).toEqual(['kitaplik-' + SURUM]);
      fs.writeFileSync(path.join(kok, 'sw.js'), sw.replace("'-" + SURUM + "'", "'-v999'"));
      /* v139: kurulum index.html sürümünü SW sürümüyle karşılaştırır — yayın ikisini birlikte değiştirir */
      const ih = path.join(kok, 'index.html');
      fs.writeFileSync(ih, fs.readFileSync(ih, 'utf8').replace("window.__SURUM = '" + SURUM + "'", "window.__SURUM = 'v999'"));
      yavas = true;   // yeni sürüm yavaş ağda gelir: sayfa önbellekten açılırken yeni sw kurulur
      const t0 = Date.now();
      await page.reload({ waitUntil: 'domcontentloaded' });
      expect(Date.now() - t0, 'yavaş ağda kayıtlı kopyadan açıldı').toBeLessThan(5000);
      await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
      /* yeni SW kurulumu BİTSİN (kova kurulum başında oluşur — anahtara bakmak yetmez) */
      await expect.poll(() => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration();
        return !r.installing && !r.waiting && !!r.active && r.active.state === 'activated'; }), { timeout: 30000 }).toBe(true);
      /* v139: eski kova, onu kullanan sayfa AÇIKKEN silinmez (sürüm tutarlılığı) */
      expect((await page.evaluate(() => caches.keys())).sort()).toEqual(['kitaplik-' + SURUM, 'kitaplik-v999'].sort());
      yavas = false;
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('.app-title')).toHaveText('Pinakes');
      /* eski sürümle açık sayfa kalmadı → eski kova silinir */
      await expect.poll(() => page.evaluate(() => caches.keys()), { timeout: 15000 }).toEqual(['kitaplik-v999']);
      expect(await page.evaluate(() => navigator.serviceWorker.controller && navigator.serviceWorker.controller.state)).toBe('activated');
    } finally { await ctx.close(); sunucu.close(); }
  });
});

/* ---------------- D: sıralama + content-visibility ---------------- */
test.describe('G138-D ad sıralaması ve uzun liste', () => {
  test('D1) rakamlı adlar sayı sırasıyla; Türkçe harf sırası bozulmaz', async ({ page }) => {
    const adlar = ['1984', '1200', '39', '80', '50', 'Üzüm', 'Şiir', 'Su', 'Öykü', 'Ozan', 'İnce', 'Irmak', 'Çiçek', 'Cennet', 'Uzay'];
    await tohumla(page, adlar.map(a => sahteKitap({ ad: a })), { kk_sirala_v1: 'baslik' });
    await rafAc(page);
    const sira = await page.locator('#liste .kart .kart-baslik').allTextContents();
    expect(sira).toEqual(['39', '50', '80', '1200', '1984', 'Cennet', 'Çiçek', 'Irmak', 'İnce', 'Ozan', 'Öykü', 'Su', 'Şiir', 'Uzay', 'Üzüm']);
  });

  test('D2) content-visibility: 450 kart; yeniden çizimde kaydırma yerinde; başa dön ve sona kaydırma çalışır', async ({ page }) => {
    const ks = [];
    for (let i = 0; i < 450; i++) ks.push(sahteKitap({ id: 'cv' + i, ad: 'Kitap ' + String(i).padStart(3, '0'), etiketler: i % 3 ? [] : ['tarih', 'deneme'] }));
    await tohumla(page, ks, { kk_sirala_v1: 'baslik' });
    await rafAc(page);
    await expect(page.locator('#liste > .kart')).toHaveCount(450);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#liste > .kart')).contentVisibility)).toBe('auto');
    const ust = () => page.evaluate(() => { const h = document.querySelector('header').offsetHeight; for (const el of document.querySelectorAll('#liste > .kart')) { const r = el.getBoundingClientRect(); if (r.bottom > h) return { id: el.dataset.id, y: Math.round(r.top) }; } });
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 1500);   // elle kaydırma: kartlar gerçek boylarıyla çizilir
    await page.waitForTimeout(150);
    const once = await ust();
    await page.evaluate(() => { veri.kitaplar[5].puan = 7; depoKaydet(); hepsiniCiz(); });
    await page.waitForTimeout(250);
    const sonra = await ust();
    expect(sonra.id, 'yeniden çizimde tepe kart aynı').toBe(once.id);
    expect(Math.abs(sonra.y - once.y), 'alt piksel payı').toBeLessThanOrEqual(2);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(200);
    await expect(page.locator('#liste > .kart[data-id="cv449"]')).toBeInViewport();
    await page.click('#liste > .kart[data-id="cv449"]');
    await expect(page.locator('#ortuDetay')).toHaveClass(/acik/);
    await page.click('#ortuDetay .d-geri');
    await page.click('nav [data-act="sekme"][data-v="ana"]');
    await rafaGec(page);
    expect(await page.evaluate(() => window.scrollY), 'sekme geçişi başa döner').toBe(0);
    await expect(page.locator('#liste > .kart[data-id="cv0"]')).toBeInViewport();
  });
});

/* ---------------- E: sözleşmeler ---------------- */
test.describe('G138-E sözleşmeler', () => {
  test('E1) tani.js sürümü = sw.js CACHE sürümü; yeni dosyalar önbellek listesinde; MiniSearch lisansı depoda', async () => {
    const sw = fs.readFileSync(path.join(KOK, 'sw.js'), 'utf8');
    const tani = fs.readFileSync(path.join(KOK, 'tani.js'), 'utf8');
    const swSurum = /const CACHE = ONEK \+ '-(v\d+)'/.exec(sw)[1];
    /* v139: sayfa sürümü index.html <head>'inde; tani.js oradan okur */
    const html = fs.readFileSync(path.join(KOK, 'index.html'), 'utf8');
    expect(/window\.__SURUM = '(v\d+)'/.exec(html)[1]).toBe(swSurum);
    expect(tani).toContain('window.__SURUM');
    for (const d of ['./tani.js', './metinara.js', './minisearch.js']) expect(sw).toContain("'" + d + "'");
    const ms = fs.readFileSync(path.join(KOK, 'minisearch.js'), 'utf8');
    expect(ms.slice(0, 400)).toContain('MiniSearch 7.2.0 | MIT');
    expect(fs.readFileSync(path.join(KOK, 'minisearch.LICENSE.txt'), 'utf8')).toContain('Permission is hereby granted');
  });
  test('E2) senkron şeması DEĞİŞMEDİ: kitapNormalize alanları ve ANLIK_SURUM v137 ile aynı', async ({ page }) => {
    await tohumla(page, [sahteKitap({ id: 'z1' })]);
    await page.goto('/');
    const d = await page.evaluate(() => ({ surum: window.__senkron.ANLIK_SURUM, alanlar: Object.keys(kitapNormalize({ id: 'x', ad: 'y' })).sort() }));
    expect({ surum: d.surum, alanlar: d.alanlar }).toEqual({ surum: ANLIK_V137, alanlar: ALANLAR_V137 });
  });
});

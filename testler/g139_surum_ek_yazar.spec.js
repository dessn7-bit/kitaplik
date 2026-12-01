'use strict';
/* G139 (v139) — sürüm karışması (gerçek service worker + vm), arama işçisi ve
   ek ayıklama, dizin kapalıyken silme, hata kaydı kalıntıları, yazar
   zorunluluğu tutarlılığı. Ağ YOK; kurgu veri. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const http = require('http');
const { test, expect, tohumla, sahteKitap, rafAc, rafaGec, ayarlarAc, dosyadanYukle, jsonDosya } = require('./yardim');

const KOK = path.join(__dirname, '..');
const DOSYA = 'test-results/g139';
const SURUM = /const CACHE = ONEK \+ '-(v\d+)'/.exec(fs.readFileSync(path.join(KOK, 'sw.js'), 'utf8'))[1];

/* ---------------- yardımcı: uygulamanın kopyasını ayrı sunucudan servis et ---------------- */
async function kopyaSunucu(ad) {
  const kok = path.join(KOK, DOSYA, ad);
  fs.rmSync(kok, { recursive: true, force: true });
  const sw = fs.readFileSync(path.join(KOK, 'sw.js'), 'utf8');
  const assets = /const ASSETS = (\[[^\]]*\])/.exec(sw)[1].match(/'[^']+'/g).map(x => x.slice(1, -1));
  for (const a of assets.concat(['./sw.js'])) {
    const h = path.join(kok, a);
    fs.mkdirSync(path.dirname(h), { recursive: true });
    fs.copyFileSync(path.join(KOK, a), h);
  }
  const d = { yavas: false, onbellekBaslik: 'no-store' };
  const sunucu = http.createServer((i, y) => {
    let yol = decodeURIComponent(new URL(i.url, 'http://x').pathname);
    if (yol === '/') yol = '/index.html';
    const f = path.join(kok, yol);
    if (!fs.existsSync(f)) { y.writeHead(404); y.end(); return; }
    const tur = /\.js$/.test(f) ? 'text/javascript' : /\.html$/.test(f) ? 'text/html; charset=utf-8' : /\.json$/.test(f) ? 'application/json' : 'application/octet-stream';
    /* sw.js her zaman no-store (tarayıcı SW betiğini zaten 24 sa üstü önbelleklemez; vaka güncellemeyi hemen görsün) */
    const baslik = /sw\.js$/.test(f) ? 'no-store' : d.onbellekBaslik;
    const gonder = () => { y.writeHead(200, { 'Content-Type': tur, 'Cache-Control': baslik }); fs.createReadStream(f).pipe(y); };
    if (d.yavas && yol === '/index.html') setTimeout(gonder, 6000); else gonder();
  });
  await new Promise(c => sunucu.listen(0, '127.0.0.1', c));
  d.taban = 'http://127.0.0.1:' + sunucu.address().port + '/';
  d.kok = kok; d.sunucu = sunucu;
  d.yaz = (dosya, fn) => { const f = path.join(kok, dosya); fs.writeFileSync(f, fn(fs.readFileSync(f, 'utf8'))); };
  return d;
}

test.describe('G139-V sürüm karışması (gerçek service worker)', () => {
  test('V1) eski sürümle açık sayfa + yeni sürüm kurulumu → sonradan yüklenen modül ESKİ sürümden; yenileyince yeni; eski kova sonra silinir; çevrimdışı açılış', async ({ browser }) => {
    const d = await kopyaSunucu('surum_kopya');
    /* her sürümün tembel modüllerine okunabilir sürüm işareti */
    d.yaz('minisearch.js', s => s + '\n/*SURUM_ISARETI:' + SURUM + '*/\n');
    d.yaz('zxing.min.js', s => s + '\n;window.__ZX_SURUM = ' + JSON.stringify(SURUM) + ';\n');
    const ctx = await browser.newContext({ serviceWorkers: 'allow' });
    await ctx.route(u => !u.href.startsWith(d.taban), r => r.abort());
    try {
      const page = await ctx.newPage();
      await page.goto(d.taban);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload();
      expect(await page.evaluate(() => window.__SURUM)).toBe(SURUM);
      /* YENİ SÜRÜM v999 diske iner (Pages yayını gibi) */
      d.yaz('sw.js', s => s.replace("'-" + SURUM + "'", "'-v999'"));
      d.yaz('index.html', s => s.replace("window.__SURUM = '" + SURUM + "'", "window.__SURUM = 'v999'"));
      d.yaz('minisearch.js', s => s.replace('SURUM_ISARETI:' + SURUM, 'SURUM_ISARETI:v999'));
      d.yaz('zxing.min.js', s => s.replace(JSON.stringify(SURUM), '"v999"'));
      /* ağ yavaş: sayfa önbellekten ESKİ sürümle açılır */
      d.yavas = true;
      const t0 = Date.now();
      await page.reload({ waitUntil: 'domcontentloaded' });
      expect(Date.now() - t0, '2,5 sn sınırı: kayıtlı kopyadan açıldı').toBeLessThan(5000);
      expect(await page.evaluate(() => window.__SURUM)).toBe(SURUM);
      /* aynı oturumda yeni SW kurulup etkinleşir ve sayfanın DENETİMİNİ alır
         (controllerchange). "etkinleşiyor" anında beklemeyi bırakmak yetmez:
         o arada istekleri hâlâ eski SW karşılar (mutasyon denetimi yakaladı). */
      await page.evaluate(() => { window.__denetimDegisti = false; navigator.serviceWorker.addEventListener('controllerchange', () => { window.__denetimDegisti = true; }); });
      await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
      await expect.poll(() => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration();
        return window.__denetimDegisti && !!r.active && r.active.state === 'activated' && (await caches.keys()).includes('kitaplik-v999'); }), { timeout: 40000 }).toBe(true);
      /* SONRADAN yüklenen modüller ESKİ sayfanın sürümünden */
      const eski = await page.evaluate(async () => {
        const ms = await (await fetch(window.__surumluYol('./minisearch.js'))).text();
        const surumsuz = await (await fetch('./minisearch.js')).text();
        await new Promise((c, k) => { const s = document.createElement('script'); s.src = window.__surumluYol('./zxing.min.js'); s.onload = c; s.onerror = k; document.head.appendChild(s); });
        const veri = await (await fetch(window.__surumluYol('./veri/isbn-aralik.json'))).ok;
        return { ms: /SURUM_ISARETI:(v\d+)/.exec(ms)[1], surumsuz: /SURUM_ISARETI:(v\d+)/.exec(surumsuz)[1], zx: window.__ZX_SURUM, veri,
          kovalar: (await caches.keys()).sort() };
      });
      expect(eski.ms, 'minisearch.js eski sayfanın sürümünden').toBe(SURUM);
      expect(eski.zx, 'zxing.min.js eski sayfanın sürümünden').toBe(SURUM);
      expect(eski.veri).toBe(true);
      expect(eski.surumsuz, 'denetim: sürümsüz istek yeni sürüme gider (koruma sürüm parametresinde)').toBe('v999');
      expect(eski.kovalar, 'eski kova açık sayfa varken korunur').toEqual(['kitaplik-' + SURUM, 'kitaplik-v999'].sort());
      /* yenile → yeni sürüm; eski kova silinir */
      d.yavas = false;
      await page.reload({ waitUntil: 'domcontentloaded' });
      expect(await page.evaluate(() => window.__SURUM)).toBe('v999');
      expect(await page.evaluate(async () => /SURUM_ISARETI:(v\d+)/.exec(await (await fetch(window.__surumluYol('./minisearch.js'))).text())[1])).toBe('v999');
      await expect.poll(() => page.evaluate(() => caches.keys()), { timeout: 15000 }).toEqual(['kitaplik-v999']);
      /* çevrimdışı açılış yeni sürümle */
      await ctx.setOffline(true);
      const t1 = Date.now();
      await page.reload({ waitUntil: 'domcontentloaded' });
      expect(Date.now() - t1).toBeLessThan(2000);
      expect(await page.evaluate(() => window.__SURUM)).toBe('v999');
      await ctx.setOffline(false);
    } finally { await ctx.close(); d.sunucu.close(); }
  });
});

test.describe('G139-V2 kurulum HTTP önbelleğinden bayat dosya almaz', () => {
  test('V2) sunucu max-age=600 gönderirken (GitHub Pages gibi) yeni sürümün kovasına ESKİ dosya girmez; sayfa ve sürümlü modül aynı sürüm', async ({ browser }) => {
    /* v139 doğrulayıcı saldırısı: addAll tarayıcı önbelleğinden okuyordu */
    const d = await kopyaSunucu('surum_maxage');
    d.onbellekBaslik = 'max-age=600';
    d.yaz('minisearch.js', s => s + '\n/*SURUM_ISARETI:' + SURUM + '*/\n');
    const ctx = await browser.newContext({ serviceWorkers: 'allow' });
    try {
      const page = await ctx.newPage();
      await page.goto(d.taban);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload();
      /* eski dosyalar HTTP önbelleğine de girsin */
      await page.evaluate(async () => { await fetch('./minisearch.js'); await fetch('./index.html'); await fetch('./'); });
      d.yaz('sw.js', s => s.replace("'-" + SURUM + "'", "'-v999'"));
      d.yaz('index.html', s => s.replace("window.__SURUM = '" + SURUM + "'", "window.__SURUM = 'v999'"));
      d.yaz('minisearch.js', s => s.replace('SURUM_ISARETI:' + SURUM, 'SURUM_ISARETI:v999'));
      await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
      /* v140: kurulum dosyaları kovaya TEK TEK kopyalar (sw.js install); yalnız
         index.html'i beklemek minisearch.js henüz yokken okumaya yol açıyordu
         (yük altında kararsızdı, v139 koduyla da). İkisi de gelene kadar beklenir. */
      await expect.poll(() => page.evaluate(async () => {
        if (!(await caches.keys()).includes('kitaplik-v999')) return false;
        const c = await caches.open('kitaplik-v999');
        return !!(await c.match('./index.html')) && !!(await c.match('./minisearch.js'));
      }), { timeout: 30000 }).toBe(true);
      const kova = await page.evaluate(async () => {
        const c = await caches.open('kitaplik-v999');
        const html = await (await c.match('./index.html')).text();
        const ms = await (await c.match('./minisearch.js')).text();
        return { html: /window\.__SURUM = '(v\d+)'/.exec(html)[1], ms: /SURUM_ISARETI:(v\d+)/.exec(ms)[1] };
      });
      expect(kova, 'yeni kovada yalnız yeni sürüm').toEqual({ html: 'v999', ms: 'v999' });
      /* v139 doğrulayıcı bulgusu Y1: eski sayfa kapanır, eski kova silinir, sonra
         NORMAL açılış (ana ekran simgesi gibi: goto, yenileme değil). HTTP önbelleğinde
         eski HTML (max-age=600) dururken sayfa yine YENİ sürümle açılmalı. */
      await expect.poll(async () => { const w = ctx.serviceWorkers().find(x => /sw\.js/.test(x.url()));
        return w ? w.evaluate(() => caches.keys()).catch(() => []) : []; }, { timeout: 15000 }).toContain('kitaplik-v999');
      await page.close();
      await expect.poll(async () => { const w = ctx.serviceWorkers().find(x => /sw\.js/.test(x.url()));
        if (!w) return 'sw yok';
        return w.evaluate(async () => { await eskiKovaTemizle(); return (await caches.keys()).sort().join(','); }).catch(e => String(e)); },
        { timeout: 15000 }).toBe('kitaplik-v999');
      const yeni = await ctx.newPage();
      await yeni.goto(d.taban, { waitUntil: 'domcontentloaded' });
      const s = await yeni.evaluate(async () => {
        const y = await fetch(window.__surumluYol('./minisearch.js'));
        return { sayfa: window.__SURUM, durum: y.status, ms: (/SURUM_ISARETI:(v\d+)/.exec(await y.text()) || [])[1] };
      });
      expect(s, 'normal açılışta sayfa ve sürümlü modül YENİ sürüm').toEqual({ sayfa: 'v999', durum: 200, ms: 'v999' });
    } finally { await ctx.close(); d.sunucu.close(); }
  });
});

test.describe('G139-V3 yayın ortası tutarsızlık', () => {
  test('V3) sw.js yeni ama index.html eski (yayın yarıda) → yeni sürüm KURULMAZ, eski kova ve denetim yerinde kalır', async ({ browser }) => {
    const d = await kopyaSunucu('surum_yarim');
    const ctx = await browser.newContext({ serviceWorkers: 'allow' });
    try {
      const page = await ctx.newPage();
      await page.goto(d.taban);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload();
      d.yaz('sw.js', s => s.replace("'-" + SURUM + "'", "'-v999'"));   // index.html DEĞİŞMEDİ
      const sonuc = await page.evaluate(async () => {
        const r = await navigator.serviceWorker.getRegistration();
        await r.update().catch(() => {});
        const yeni = r.installing;
        if (!yeni) return 'kurulum başlamadı';
        return await new Promise(c => { yeni.addEventListener('statechange', () => { if (yeni.state === 'redundant' || yeni.state === 'activated') c(yeni.state); }); setTimeout(() => c('zaman aşımı:' + yeni.state), 20000); });
      });
      expect(sonuc).toBe('redundant');
      expect(await page.evaluate(() => caches.keys())).toEqual(['kitaplik-' + SURUM]);
    } finally { await ctx.close(); d.sunucu.close(); }
  });
  test('V4) sw.js sürüm ARTIRILMADAN değişir ve kurulum düşer (dosya 404) → etkin kova SİLİNMEZ, çevrimdışı açılış sürer', async ({ browser }) => {
    /* v139 doğrulayıcı bulgusu Y2: eski hâl düşen kurulumda CACHE'i siliyordu */
    const d = await kopyaSunucu('surum_ayni_dusen');
    const ctx = await browser.newContext({ serviceWorkers: 'allow' });
    try {
      const page = await ctx.newPage();
      await page.goto(d.taban);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload();
      d.yaz('sw.js', s => s + '\n/* aynı sürüm, küçük değişiklik */\n');
      fs.rmSync(path.join(d.kok, 'minisearch.js'));
      const sonuc = await page.evaluate(async () => {
        const r = await navigator.serviceWorker.getRegistration();
        await r.update().catch(() => {});
        const yeni = r.installing;
        if (!yeni) return 'kurulum başlamadı';
        return await new Promise(c => { yeni.addEventListener('statechange', () => { if (yeni.state === 'redundant' || yeni.state === 'activated') c(yeni.state); }); setTimeout(() => c('zaman aşımı:' + yeni.state), 20000); });
      });
      expect(sonuc).toBe('redundant');
      const k = await page.evaluate(async () => ({ kovalar: (await caches.keys()).sort(),
        sayfa: !!(await (await caches.open('kitaplik-' + window.__SURUM)).match('./index.html')),
        ms: !!(await (await caches.open('kitaplik-' + window.__SURUM)).match('./minisearch.js')) }));
      expect(k, 'etkin kova ve içeriği yerinde; geçici kurulum kovası temizlendi').toEqual({ kovalar: ['kitaplik-' + SURUM], sayfa: true, ms: true });
      await ctx.setOffline(true);
      await page.reload({ waitUntil: 'domcontentloaded' });
      expect(await page.evaluate(() => window.__SURUM)).toBe(SURUM);
      await ctx.setOffline(false);
    } finally { await ctx.close(); d.sunucu.close(); }
  });
});

/* ---------------- vm: sürümlü istek + kova saflığı ---------------- */
function swKur(ayar) {
  const a = ayar || {};
  const kod = fs.readFileSync(path.join(KOK, 'sw.js'), 'utf8');
  const dinleyici = {};
  const kovalar = new Map();
  const anahtar = i => String((i && i.url) || i).replace(/^\.\//, 'https://dessn7-bit.github.io/pinakes/');
  const kova = ad => { if (!kovalar.has(ad)) kovalar.set(ad, new Map()); const m = kovalar.get(ad);
    return { put: async (i, y) => { m.set(anahtar(i), y); }, match: async i => m.get(anahtar(i)), delete: async i => m.delete(anahtar(i)), addAll: async () => {} }; };
  const sayac = { fetch: 0 };
  const ctx = {
    self: { location: { origin: 'https://dessn7-bit.github.io', pathname: '/pinakes/sw.js' }, registration: { update: async () => { sayac.update = (sayac.update || 0) + 1; } },
      addEventListener: (t, f) => { dinleyici[t] = f; }, skipWaiting: () => {}, clients: { claim: () => {}, matchAll: async () => [] } },
    caches: { open: async ad => kova(ad), keys: async () => [...kovalar.keys()], has: async ad => kovalar.has(ad), delete: async ad => kovalar.delete(ad) },
    fetch: async istek => { sayac.fetch++; sayac.sonIstek = istek; if (a.cevrimdisi) throw new TypeError('Failed to fetch'); const html = a.html || ''; return { ok: true, govde: 'AG', text: async () => html, clone() { return this; } }; },
    Response: class { constructor(g, o) { this.govde = g; Object.assign(this, o || {}); } },
    /* tarayıcı Request'i gibi: istekten kopya + seçenekler (gezinme mode'u kopyalanmaz) */
    Request: class { constructor(i, o) { this.url = (i && i.url) || i; this.mode = i && i.mode === 'navigate' ? 'same-origin' : (i && i.mode); this.cache = (i && i.cache) || 'default'; Object.assign(this, o || {}); } },
    URL, console, setTimeout, clearTimeout, Set, Map, Promise
  };
  vm.createContext(ctx);
  vm.runInContext(kod, ctx);
  for (const [ad, icerik] of Object.entries(a.kovalar || {})) { const k = kova(ad); for (const [u, v] of Object.entries(icerik)) k.put(u, v); }
  return { dinleyici, kovalar, sayac };
}
async function iste(k, url, mod, ek) {
  let soz = null; const bekle = [];
  k.dinleyici.fetch(Object.assign({ request: { url, method: 'GET', mode: mod || 'no-cors' }, respondWith: p => { soz = p; }, waitUntil: p => bekle.push(p) }, ek || {}));
  const y = soz ? await soz : null; await Promise.all(bekle); return y;
}
const U = 'https://dessn7-bit.github.io/pinakes/';
test.describe('G139-S sw.js sürümlü istek ve kova saflığı (vm)', () => {
  test('S1) ?surum=vX → o sürümün kovası; kova yoksa ağ; sürümsüz istek ağ-önce', async () => {
    const k = swKur({ kovalar: { ['pinakes-v100']: { [U + 'minisearch.js']: { govde: 'ESKI-100' } }, ['pinakes-' + SURUM]: { [U + 'minisearch.js']: { govde: 'GUNCEL' } } } });
    expect((await iste(k, U + 'minisearch.js?surum=v100')).govde).toBe('ESKI-100');
    expect((await iste(k, U + 'minisearch.js?surum=' + SURUM)).govde).toBe('GUNCEL');
    expect(k.sayac.fetch, 'kovadan verildi, ağa gidilmedi').toBe(0);
    expect((await iste(k, U + 'minisearch.js?surum=v9999')).govde, 'kovası olmayan sürüm (sayfa SW\'den yeni) → ağ').toBe('AG');
    expect((await iste(k, U + 'minisearch.js')).govde).toBe('AG');
    /* v139 doğrulayıcı bulgusu Y1: SW'den ESKİ sürüm, kovası yok → ağa gidilmez (ağdaki dosya yeni sürüm) */
    const once = k.sayac.fetch;
    const eski = await iste(k, U + 'minisearch.js?surum=v50');
    expect(eski.status, 'kovası silinmiş eski sürüm → 504').toBe(504);
    expect(k.sayac.fetch, 'eski sürüm için ağa gidilmedi').toBe(once);
  });
  test('S5) eski kova temizliği yalnız KÜÇÜK sürümleri siler: kurulmakta olan yeni sürümün kovası ve geçici kovası kalır; artık geçici kova (eski sürüm) silinir; OCR ve öbür adres dokunulmaz', async () => {
    /* v139 doğrulayıcı bulguları Y4 + Y5 */
    const n = +SURUM.slice(1);
    const kovalar = {};
    for (const ad of ['pinakes-' + SURUM, 'pinakes-v' + (n + 1), 'pinakes-v' + (n + 1) + '-kurulum', 'pinakes-v' + (n - 1), 'pinakes-v' + (n - 1) + '-kurulum', 'kitaplik-v' + (n - 1), 'kk_ocr_paket_v1'])
      kovalar[ad] = { [U + 'x.js']: { govde: ad } };
    const k = swKur({ kovalar });
    const bekle = [];
    k.dinleyici.message({ data: { tur: 'surum-temizlik' }, waitUntil: p => bekle.push(p) });
    await Promise.all(bekle);
    expect([...k.kovalar.keys()].sort()).toEqual(['pinakes-' + SURUM, 'pinakes-v' + (n + 1), 'pinakes-v' + (n + 1) + '-kurulum', 'kitaplik-v' + (n - 1), 'kk_ocr_paket_v1'].sort());
  });
  test('S4) gezinme HTML\'i HTTP önbelleğine güvenmez (cache: no-cache); alt kaynak isteği olduğu gibi gider', async () => {
    const k = swKur({ html: "<script>window.__SURUM = '" + SURUM + "';</script>" });
    await iste(k, U, 'navigate');
    expect(k.sayac.sonIstek.cache, 'gezinme sunucuya doğrulatılır').toBe('no-cache');
    expect(k.sayac.sonIstek.url).toBe(U);
    await iste(k, U + 'zengin.js');
    expect(k.sayac.sonIstek.cache, 'alt kaynakta değişiklik yok').toBeUndefined();
  });
  test('S3) çevrimdışı + sayfanın sürüm kovası yok → BAŞKA sürümün dosyası verilmez (504)', async () => {
    const k = swKur({ cevrimdisi: true, kovalar: { ['pinakes-' + SURUM]: { [U + 'minisearch.js']: { govde: 'GUNCEL' } } } });
    const y = await iste(k, U + 'minisearch.js?surum=v100');
    expect(y.status).toBe(504);
  });
  test('S2) kova saflığı: gezinme HTML\'i yalnız AYNI sürümse yazılır; farklı sürüm yazılmaz ve SW güncellemesi istenir; alt kaynak hiç yazılmaz', async () => {
    const ayni = swKur({ html: "<script>window.__SURUM = '" + SURUM + "';</script>" });
    await iste(ayni, U + 'index.html', 'navigate');
    expect(ayni.kovalar.get('pinakes-' + SURUM).get(U + 'index.html').govde).toContain(SURUM);
    const farkli = swKur({ html: "<script>window.__SURUM = 'v9999';</script>" });
    await iste(farkli, U + 'index.html', 'navigate');
    expect(((farkli.kovalar.get('pinakes-' + SURUM) || new Map()).get(U + 'index.html'))).toBeUndefined();
    expect(farkli.sayac.update).toBe(1);
    const alt = swKur({ html: '' });
    await iste(alt, U + 'zengin.js');
    expect(((alt.kovalar.get('pinakes-' + SURUM) || new Map()).size)).toBe(0);
  });
});

/* ---------------- arama işçisi + ek ayıklama ---------------- */
function kutuphane() {
  return [
    sahteKitap({ id: 'odys', ad: 'Odysseia', yazar: 'Homeros', durum: 'bitti' }),
    sahteKitap({ id: 'olu', ad: 'Ölü Canlar', yazar: 'Gogol', durum: 'bitti' }),
    sahteKitap({ id: 'kar', ad: 'Kar Kitabı', yazar: 'Yazar K', durum: 'bitti' }),
    sahteKitap({ id: 'sil', ad: 'Silinecek Kitap', yazar: 'Yazar S', durum: 'bitti' })
  ];
}
const OZETLER = {
  odys: { m: 'Bütün kahramanları evlerine döndü; kitap Odysseus\'un yıllar süren eve dönüşünü anlatır. Bir dönüş destanıdır.' },
  olu: { m: 'Romanda ölü ruhlar satın alınır ve kahraman zengin olur.' },
  kar: { m: 'Köyü kar kaplar; karşı kıyıya kimse geçemez.' },
  sil: { m: 'Bu özet zümrüt ejderhanın masalını anlatır.' }
};
async function hazirla(page) {
  await tohumla(page, kutuphane());
  await page.goto('/');
  await page.waitForFunction(() => window.__ozet && window.__ozet.hazir);
  await page.evaluate(async oz => { for (const [id, v] of Object.entries(oz)) await window.__ozet.kaydetHam(id, v.m, 1000, ''); }, OZETLER);
  await rafaGec(page);
}
const ara = (page, q) => page.evaluate(q => window.__mt._satirlar(q, 10), q);
test.describe('G139-A arama işçisi ve ek ayıklama', () => {
  test('A1) dizin İŞÇİDE: sayfada MiniSearch yok; kayıt işçide yapılır', async ({ page }) => {
    await hazirla(page);
    await page.evaluate(() => window.__mt.hazirla());
    expect(await page.evaluate(() => ({ ms: !!window.MiniSearch, isci: window.__mt.isciAcik }))).toEqual({ ms: false, isci: true });
    const r = await page.evaluate(() => window.__mt.kaydetSimdi());
    expect(r.boyut).toBeGreaterThan(100);
    expect(r.kidler.sort()).toEqual(['kar', 'odys', 'olu', 'sil']);
  });
  test('A2) ek ayıklama: "kahramanın dönüşü" Odysseia\'yı DOĞRUDAN bulur (kahraman, dönüş); kapalıyken bulmaz', async ({ page }) => {
    await hazirla(page);
    await page.evaluate(() => window.__mt.ayarla({ ekAyiklama: false }));
    let r = await ara(page, 'kahramanın dönüşü');
    expect(r.satirlar.map(x => x.id)).not.toContain('odys');
    await page.evaluate(() => window.__mt.ayarla({ ekAyiklama: true }));
    r = await ara(page, 'kahramanın dönüşü');
    expect(r.kokler).toEqual({ kahramanin: 'kahraman', donusu: 'donus' });
    expect(r.satirlar[0].id).toBe('odys');
    expect(r.dogrudan).toBeGreaterThanOrEqual(1);
  });
  test('A3) ek ayıklama sınırları: "ölüm" ayrılmaz (1./2. kişi iyelik yok); "karşı" "kar" olmaz (-sı yalnız ünlüden sonra); kök metinde yoksa kullanılmaz', async ({ page }) => {
    await hazirla(page);
    await page.evaluate(() => window.__mt.ayarla({ ekAyiklama: true }));   // varsayılan KAPALI (kapı) — kuralı sınamak için aç
    const d = await page.evaluate(() => { const D = window.__mtDil; return { olum: D.ekAdaylari('olum'), karsi: D.ekAdaylari('karsi'), kitabi: D.ekAdaylari('kitabi') }; });
    expect(d.olum).toEqual([]);
    expect(d.karsi).not.toContain('kar');
    expect(d.kitabi).toContain('kitap');
    expect((await ara(page, 'ölüm')).satirlar.map(x => x.id), '"ölüm" "ölü"yü bulmaz').not.toContain('olu');
    expect((await ara(page, 'karşı')).kokler, 'karşı → kök yok').toEqual({});
    expect((await ara(page, 'ejderhaları')).kokler, 'kök metinde bağımsız kelime: ejderha yok, ejderhanın var').toEqual({});
  });
  test('A4) dizin KAPALIYKEN kitap silinince dizinden ve IDB kaydından hemen düşer', async ({ page }) => {
    await hazirla(page);
    await page.evaluate(() => window.__mt.hazirla().then(() => window.__mt.kaydetSimdi()));
    await page.reload();
    await page.waitForFunction(() => window.__ozet && window.__ozet.hazir);
    expect(await page.evaluate(() => window.__mt.isciAcik)).toBe(false);
    await page.evaluate(() => { veri.kitaplar = veri.kitaplar.filter(k => k.id !== 'sil'); depoKaydet(); });
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kk_metinara_kitaplar_v1') || '[]').includes('sil'))).toBe(false);
    const d = await page.evaluate(async () => {
      const db = await new Promise(c => { const r = indexedDB.open('kk_metinara_v1', 1); r.onsuccess = () => c(r.result); });
      const get = k => new Promise(c => { const g = db.transaction('dizin').objectStore('dizin').get(k); g.onsuccess = () => c(g.result); });
      const ms = await get('ms'), meta = await get('meta'); db.close();
      return { ms: ms.indexOf('sil|') !== -1 || ms.indexOf('zumrut') !== -1, meta: !!meta.imza.sil, isci: window.__mt.isciAcik };
    });
    expect(d).toEqual({ ms: false, meta: false, isci: false });
  });
});

/* ---------------- hata kaydı kalıntıları ---------------- */
test.describe('G139-B hata kaydı', () => {
  test('B1) yeni kaydedilen not hata kaydında HEMEN maskelenir (60 sn beklemeden); 2 kelimelik parça da; sıradan mesaj bozulmaz', async ({ page }) => {
    await tohumla(page, [sahteKitap({ id: 'k1', ad: 'Bir Kitap', yazar: 'Bir Yazar' })]);
    await rafAc(page);
    await page.evaluate(() => window.__tani.temizle('ısınma: önbellek dolsun'));
    await page.evaluate(() => { veri.kitaplar[0].notlar.push({ id: 'n9', tip: 'not', metin: 'Gizemli fenerci kuzey kıyısında bekler.', tarih: '2026-11-13' }); depoKaydet(); });
    const r = await page.evaluate(() => [window.__tani.temizle('Error: kayıt düştü: Gizemli fenerci kuzey kıyısında'),
      window.__tani.temizle('Error: kayıt düştü: fenerci kuzey'),
      window.__tani.temizle("TypeError: Cannot read properties of null (reading 'alan')")]);
    expect(r[0]).toBe('Error: kayıt düştü: ‹metin›');
    expect(r[1]).toBe('Error: kayıt düştü: ‹metin›');
    expect(r[2]).toBe("TypeError: Cannot read properties of null (reading 'alan')");
  });
});

/* ---------------- yazar zorunluluğu ---------------- */
test.describe('G139-Y yazar zorunluluğu — her giriş yolu aynı kural', () => {
  test('Y1) elle ekleme formu: yazarsız kayıt reddedilir; yazarla kaydedilir', async ({ page }) => {
    await rafAc(page);
    await page.click('.fab[data-act="yeni"]');
    await page.fill('#f-ad', 'Yazarsız Deneme');
    await page.click('[data-act="form-kaydet"]');
    await expect(page.locator('#toast')).toContainText('Yazar boş olamaz');
    expect(await page.evaluate(() => veri.kitaplar.length)).toBe(0);
    await expect(page.locator('#f-yazar'), 'katlı Ayrıntılar açıldı, yazar alanı görünür ve odakta').toBeFocused();
    await page.fill('#f-yazar', 'Anonim');
    await page.click('[data-act="form-kaydet"]');
    expect(await page.evaluate(() => veri.kitaplar.length)).toBe(1);
  });
  test('Y2) Birleştir: yazarsız kayıt EKLENMEZ, önizlemede ve sonuçta ADIYLA söylenir', async ({ page }) => {
    await tohumla(page, [sahteKitap({ ad: 'Mevcut', yazar: 'Y' })]);
    await rafAc(page);
    await ayarlarAc(page);
    const govde = { surum: 2, kitaplar: [{ id: 'a1', ad: 'Yazarlı Gelen', yazar: 'Z' }, { id: 'a2', ad: 'Yazarsız Gelen', yazar: '' },
      { id: 'a3', ad: '   ', yazar: 'Adsız Yazar' }] };
    await dosyadanYukle(page, jsonDosya(govde), false);
    await expect(page.locator('#dyKarar .dy-yazarsiz').first()).toContainText('Yazarsız Gelen');
    await expect(page.locator('#dyKarar .dy-yazarsiz').nth(1), 'Tam değiştir satırı reddi önceden söyler').toContainText('kabul etmez');
    await page.click('#dyKarar [data-act="dy-calistir"][data-v="birlestir"]');
    await expect(page.locator('#toast')).toContainText('1 kayıt yazarsız olduğu için eklenmedi: Yazarsız Gelen');
    expect(await page.evaluate(() => veri.kitaplar.map(k => k.ad).sort())).toEqual(['Mevcut', 'Yazarlı Gelen']);
  });
  test('Y3) Goodreads: yazarsız satır eklenmez', async ({ page }) => {
    await rafAc(page);
    await ayarlarAc(page);
    const csv = ['Book Id,Title,Author,My Rating,Exclusive Shelf', '1,Yazarlı GR,Ali Veli,0,to-read', '2,Yazarsız GR,,0,to-read'].join('\n');
    await dosyadanYukle(page, { name: 'goodreads.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
    await expect(page.locator('#toast')).toContainText('yazarsız olduğu için eklenmedi: Yazarsız GR');
    expect(await page.evaluate(() => veri.kitaplar.map(k => k.ad))).toEqual(['Yazarlı GR']);
  });
  test('Y4) dışa aktarma: doğrulamadan geçmeyen veri indirmeden ÖNCE adıyla uyarılır; Vazgeç indirmez; Yine de indir indirir', async ({ page }) => {
    await tohumla(page, [sahteKitap({ ad: 'Eski Yazarsız Kayıt', yazar: '' }), sahteKitap({ ad: 'Sağlam', yazar: 'Y' })]);
    await rafAc(page);
    await ayarlarAc(page);
    let indi = 0; page.on('download', () => indi++);
    await page.click('#ortuAyar [data-act="disa-aktar"]');
    await expect(page.locator('#kyDisaOrtu')).toHaveClass(/acik/);
    await expect(page.locator('#kyDisaOrtu .ky-hata')).toContainText('yazar alanı boş (ad: Eski Yazarsız Kayıt)');
    await page.click('#kyDisaOrtu [data-act="ky-disa-vazgec"]');
    await page.waitForTimeout(300);
    expect(indi).toBe(0);
    await page.click('#ortuAyar [data-act="disa-aktar"]');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#kyDisaOrtu [data-act="ky-disa-indir"]')]);
    expect(dl.suggestedFilename()).toMatch(/^pinakes-yedek-/);
  });
  test('Y5) kendi çıktısı kendi içe aktarmasından geçer: JSON indir → Tam değiştir doğrulaması temiz, uyarısız indirilir', async ({ page }) => {
    await tohumla(page, [sahteKitap({ ad: 'A Kitabı', yazar: 'A' }), sahteKitap({ ad: 'B Kitabı', yazar: 'B' })]);
    await rafAc(page);
    await ayarlarAc(page);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ortuAyar [data-act="disa-aktar"]')]);
    const govde = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    expect(await page.evaluate(g => window.__ky.dogrula(g, false), govde)).toEqual([]);
    await dosyadanYukle(page, jsonDosya(govde, 'kendi.json'), 'degistir');
    await expect(page.locator('#kyOrtu [data-act="ky-uygula"]')).toBeVisible();
  });
  test('Y6) seri tarama: kaynak yazar vermezse kayıt eklenmez', async ({ page }) => {
    const { kameraTaklit } = require('./yardim');
    await kameraTaklit(page);
    await rafAc(page);
    page.__agAyar.google = { totalItems: 1, items: [{ volumeInfo: { title: 'Yazarsız Kaynak', authors: [], pageCount: 100 } }] };
    page.__agAyar.worker = { sonuclar: [] };
    page.__agAyar.isbn = { sonuclar: [] };
    await ayarlarAc(page);
    await page.click('#ortuAyar [data-act="seri-ac"]');
    await expect(page.locator('#seriOrtu')).toHaveClass(/acik/);
    await expect.poll(() => page.evaluate(() => window.__akisIstendi)).toBe(true);
    await page.evaluate(() => { window.__sahteKod = '9780132350884'; });
    await expect(page.locator('#seriNot')).toContainText('yazarı kaynakta yok', { timeout: 10000 });
    await page.evaluate(() => { window.__sahteKod = null; });
    expect(await page.evaluate(() => veri.kitaplar.length)).toBe(0);
  });
});

test.describe('G139-Y2 yazar zorunluluğu — Keşfet ve hata kaydı', () => {
  test('Y7) Keşfet: yazarı bilinmeyen öneri istek listesine eklenmez', async ({ page }) => {
    await tohumla(page, []);
    await page.goto('/');
    await page.evaluate(() => { window.__kesfet.B.gorunen = [{ ad: 'Yazarsız Öneri', yazar: '' }, { ad: 'Yazarlı Öneri', yazar: 'Bir Yazar' }]; });
    await page.evaluate(() => window.__kesfet.bEkle(0));
    await expect(page.locator('#toast')).toContainText('Yazarı bilinmiyor');
    expect(await page.evaluate(() => veri.kitaplar.length)).toBe(0);
    await page.evaluate(() => window.__kesfet.bEkle(1));
    expect(await page.evaluate(() => veri.kitaplar.map(k => k.ad))).toEqual(['Yazarlı Öneri']);
  });
  test('B2) sahipsiz özetin (kitabı silinmiş) metni de hata kaydında maskelenir', async ({ page }) => {
    await tohumla(page, [sahteKitap({ id: 'k1', ad: 'Bir Kitap', yazar: 'Bir Yazar' })]);
    await page.goto('/');
    await page.waitForFunction(() => window.__ozet && window.__ozet.hazir);
    await page.evaluate(() => window.__ozet.kaydetHam('yetim1', 'Kayıp kitabın zümrüt kubbeli sarayı anlatılır.', 1000, ''));
    const r = await page.evaluate(() => window.__tani.temizle('Error: düştü: zümrüt kubbeli sarayı'));
    expect(r).toBe('Error: düştü: ‹metin›');
  });
});

/* ---------------- sözleşmeler ---------------- */
test.describe('G139-E sözleşmeler', () => {
  test('E1) sayfa sürümü = sw sürümü; işçi ve dil dosyaları önbellek listesinde; katla iki tarafta aynı', async ({ page }) => {
    const sw = fs.readFileSync(path.join(KOK, 'sw.js'), 'utf8');
    for (const d of ['./metinara-dil.js', './metinara-isci.js', './minisearch.js']) expect(sw).toContain("'" + d + "'");
    await tohumla(page, []);
    await page.goto('/');
    const d = await page.evaluate(() => {
      const ornek = ['İSTANBUL Işık ÇAĞ', 'Gulliver’s Travels', 'âşık ÛMİT Îmam', 'öğüt Şahap'];
      return { surum: window.__SURUM, ayni: ornek.every(s => katla(s) === window.__mtDil.katla(s)) };
    });
    expect(d).toEqual({ surum: SURUM, ayni: true });
  });
});

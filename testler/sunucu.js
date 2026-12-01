/* Kitaplik testleri icin yerel statik sunucu — repo kokunu 8124'te servis eder. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const KOK = path.join(__dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png'
};

http.createServer((istek, yanit) => {
  let yol;
  try { yol = decodeURIComponent(new URL(istek.url, 'http://x').pathname); }
  catch (e) { yanit.writeHead(400); return yanit.end('bozuk istek'); }
  /* v94 adres-taşıma testleri: /kitaplik/... ve /pinakes/... önekleri köke
     düşer — üretimdeki iki Pages yolunun yerel taklidi. */
  yol = yol.replace(/^\/(kitaplik|pinakes)(?=\/)/, '');
  if (yol === '/') yol = '/index.html';
  const dosya = path.normalize(path.join(KOK, yol));
  if (!dosya.startsWith(KOK) || !fs.existsSync(dosya) || fs.statSync(dosya).isDirectory()) {
    yanit.writeHead(404); return yanit.end('yok');
  }
  yanit.writeHead(200, {
    'Content-Type': MIME[path.extname(dosya).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  fs.createReadStream(dosya).pipe(yanit);
}).listen(8124, '127.0.0.1', () => console.log('sunucu 127.0.0.1:8124 hazir'));

/* v140 SAHTE CDN (ayrı köken: 8125 — sayfa 8124'te, istek KÖKENLER ARASI olur,
   tarayıcı varsayılan politikayla Referer gönderir). BKM'nin ölçülen davranışının
   taklidi: Referer GELİRSE 512×512 "hotlink" görseli, gelmezse 320×525 gerçek
   kapak. Her istek /gunluk'a yazılır (yol + referer) — vakalar kendi benzersiz
   yollarıyla süzer (paralel işçiler aynı sunucuyu paylaşır). */
const { pngUret } = require('./sahte_gorsel');
const CDN_GERCEK = pngUret(320, 525, [150, 40, 30]);
const CDN_HOTLINK = pngUret(512, 512, [200, 200, 200]);
const cdnGunluk = [];
http.createServer((istek, yanit) => {
  let u;
  try { u = new URL(istek.url, 'http://x'); } catch (e) { yanit.writeHead(400); return yanit.end(); }
  if (u.pathname === '/gunluk') {
    yanit.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return yanit.end(JSON.stringify(cdnGunluk));
  }
  if (u.pathname.startsWith('/sahte-cdn/')) {
    const referer = istek.headers.referer || '';
    cdnGunluk.push({ yol: u.pathname + u.search, referer });
    if (cdnGunluk.length > 5000) cdnGunluk.shift();
    yanit.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' });
    return yanit.end(referer ? CDN_HOTLINK : CDN_GERCEK);
  }
  yanit.writeHead(404); yanit.end('yok');
}).listen(8125, '127.0.0.1', () => console.log('sahte CDN 127.0.0.1:8125 hazir'));

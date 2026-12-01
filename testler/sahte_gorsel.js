/* v140 — testler için AĞSIZ görsel üretici (gerçek bir kapağın baytları depoya
   girmez; yer tutucu ölçütü yalnız BOYUTA bakar, renk/içerik önemsiz).
   pngUret(w, h): düz renkli RGB PNG. gif1x1(): Open Library boş görseli
   biçiminde 1×1 GIF (gerçek örnek 43 bayt; bu da 43 bayt). */
'use strict';
const zlib = require('zlib');

const CRC_TABLO = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (const b of buf) c = CRC_TABLO[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function parca(tur, veri) {
  const uz = Buffer.alloc(4); uz.writeUInt32BE(veri.length);
  const tv = Buffer.concat([Buffer.from(tur, 'ascii'), veri]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc32(tv));
  return Buffer.concat([uz, tv, c]);
}
function pngUret(w, h, renk) {
  const [r, g, b] = renk || [120, 60, 40];
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;   // 8 bit, RGB
  const satir = Buffer.alloc(1 + w * 3);
  for (let x = 0; x < w; x++) { satir[1 + x * 3] = r; satir[2 + x * 3] = g; satir[3 + x * 3] = b; }
  const ham = Buffer.concat(Array.from({ length: h }, () => satir));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    parca('IHDR', ihdr), parca('IDAT', zlib.deflateSync(ham)), parca('IEND', Buffer.alloc(0))]);
}
function gif1x1() {
  return Buffer.from('R0lGODlhAQABAPAAAAAAAAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64');
}
module.exports = { pngUret, gif1x1 };

/* ISBN aralık tablosu üreticisi (v137, baskı denetimi).
   KAYNAK: International ISBN Agency — "Range Message"
     https://www.isbn-international.org/range_file_generation
     (dosya: https://www.isbn-international.org/export_rangemessage.xml)
   Bir ISBN'in yayıncı (registrant) önekinin KAÇ HANE olduğu ezberden bilinmez;
   ajansın yayımladığı aralık kurallarından okunur. Bu betik XML'i uygulamanın
   ağsız okuyacağı küçük bir JSON'a çevirir.
   Kullanım: node veri/_isbn_aralik_uret.js <RangeMessage.xml>
   Çıktı: veri/isbn-aralik.json
     { kaynak, tarih, seri, ean: { "978": [[bas, son, uzunluk], ...] },
       grup: { "978-975": [[bas, son, uzunluk], ...] } }
   Aralıklar öneki izleyen 7 hanenin sayı değeridir; uzunluk 0 = tanımsız aralık. */
'use strict';
const fs = require('fs');
const path = require('path');
const yol = process.argv[2];
if(!yol){ console.error('RangeMessage.xml yolu ver'); process.exit(2); }
const x = fs.readFileSync(yol, 'utf8');
const al = (s, etiket) => { const m = s.match(new RegExp('<' + etiket + '>([^<]*)</' + etiket + '>')); return m ? m[1] : ''; };
function kurallar(blok){
  const c = [];
  const re = /<Rule>\s*<Range>(\d{7})-(\d{7})<\/Range>\s*<Length>(\d)<\/Length>\s*<\/Rule>/g;
  let m;
  while((m = re.exec(blok))) c.push([+m[1], +m[2], +m[3]]);
  return c;
}
function bloklar(etiket){
  const c = {};
  const re = new RegExp('<' + etiket + '>([\\s\\S]*?)</' + etiket + '>', 'g');
  let m;
  while((m = re.exec(x))){ const onek = al(m[1], 'Prefix'); if(onek) c[onek] = kurallar(m[1]); }
  return c;
}
const cikti = { kaynak: 'International ISBN Agency — Range Message (https://www.isbn-international.org/range_file_generation)',
  tarih: al(x, 'MessageDate'), seri: al(x, 'MessageSerialNumber'),
  ean: bloklar('EAN.UCC'), grup: bloklar('Group') };
const hedef = path.join(__dirname, 'isbn-aralik.json');
fs.writeFileSync(hedef, JSON.stringify(cikti));
console.log(hedef, fs.statSync(hedef).size + ' bayt', Object.keys(cikti.ean).length + ' EAN', Object.keys(cikti.grup).length + ' grup', cikti.tarih);

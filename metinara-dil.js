/* ===================== metinara-dil.js — v139 =====================
   METİN ARAMASININ DİL KURALLARI — tek kaynak. Hem sayfa (metinara.js,
   vurgulama) hem dizin işçisi (metinara-isci.js, dizinleme + sorgu) bunu
   yükler; iki tarafın sözcük ayırma ve katlama kuralı ASLA ayrışmaz.
   Global: self.__mtDil (sayfada window.__mtDil).

   KÖK BULUCU YOK (Kaan kararı, v138). Kurallar ve kaynakları:

   (1) ÖNEK EŞLEŞMESİ: sorgudaki "kitap" metindeki "kitaplar, kitapta"yı bulur.

   (2) ÜNSÜZ YUMUŞAMASI (p, t, k → b, d, g; ç→c katlamada zaten aynı):
       S. Efendioğlu & A. İşcan, "Türkçe ses bilgisi öğretiminde ses
       olaylarının sınıflandırılması", Çukurova Üniv. Türkoloji — "kap>kabı,
       sarkaç>sarkacı, öğüt>öğüdü ... ağaç>ağacı ... dört>dördünüz";
       "(n) ünsüzünden sonra gelen ç, k ... denk>dengi, renk>rengi".
       https://turkoloji.cu.edu.tr/YENI%20TURK%20DILI/suleyman_efendioglu_adem_iscan_ses_olaylari_siniflandirma.pdf
       İki ve daha çok heceli sözcükte uygulanır. TEK HECELİ: yalnız -nk
       (kaynakta ayrıca adı konan kural). v139 korpus ölçümü (g139 raporu):
       iki ünsüzle biten tek hecelileri korpusla güvenle ayırmak mümkün
       değil — "kurt"→"kurdu" ile kurmak fiilinin "kurdu"su, "kırk"→
       "kırgın" aynı biçim; bu yüzden kapsam DIŞI kaldı (ASKIDA.md).

   (3) ÜNLÜ DÜŞMESİ: kaynakta örneklenen KAPALI LİSTE (burun, akıl, gönül,
       oğul, boyun, zihin, fikir, ağız, alın, beyin) — kural sözcüğe bağlı.

   (4) ÖZEL AD: TDK Yazım Kılavuzu, Kesme İşareti, madde 1 UYARI (özel adda
       yumuşama yazıda gösterilmez: Tokat'a). Özel adlar ayrı alanda; yumuşama/
       düşme varyantları o alana bakmaz. Kitap içi özel ad sözlüğü: aynı
       kitapta özel ad olarak görülen sözcük cümle başında da özel sayılır.
       https://tdk.gov.tr/icerik/yazim-kurallari/kesme-isareti/

   (5) v139 SORGUDA EK AYIKLAMA — ÖLÇÜM KAPISINDAN GEÇMEDİ, VARSAYILAN
       KAPALI (metinara.js EK_AYIKLAMA_VARSAYILAN; gerekçe orada ve ASKIDA.md).
       Genel kök bulucu DEĞİL:
       sorgu kelimesinin sonundan İSİM ÇEKİM EKLERİ ayıklanır ve geriye kalan
       biçim YALNIZ kullanıcının kendi özet/ontoloji/not metninde BAĞIMSIZ
       KELİME olarak geçiyorsa kullanılır (denetimi işçi yapar: dizinde tam
       terim). En kısa kök 3 harf. Ayıklanan biçim asıl kelimeden DÜŞÜK
       ağırlık alır (boostTerm). Ek listesi kaynağı:
       Doç. Dr. Ahmet Kayasandık, "Çekim Ekleri", Türk Dili
       (https://turkdili.gen.tr/cekim-ekleri.html): çokluk -lar/-ler;
       iyelik -(ı)m, -(ı)n, -(s)ı, -(ı)mız, -(ı)nız, -ları; hâl: belirtme
       -(y)ı, yönelme -(y)a, bulunma -da/-ta, ayrılma -dan/-tan, ilgi
       -(n)ın, vasıta -la; 3. kişi iyelikten sonra koruyucu "n" (arabasını
       → araba-sı-n-ı). Koruyucu n için ayrıca Efendioğlu & İşcan: "(n)
       ünsüzü ise üçüncü kişi iyelik eki ile ad durum ekleri arasında".
       Fiilimsiler (-an/-en, -ış) kaynağın İSİM çekimi listesinde YOK →
       ayıklanmaz ("öldüren" → "öldür" yapılmaz). Ekler katlanmış biçimde
       (ı→i, ü→u, ö→o) yazılır; dizin de katlanmıştır. */
(function (kok) {
  'use strict';
  const KATLAMA = { 'ı': 'i', 'İ': 'i', 'ş': 's', 'ğ': 'g', 'ü': 'u', 'ö': 'o', 'ç': 'c',
    'â': 'a', 'î': 'i', 'û': 'u', 'Â': 'a', 'Î': 'i', 'Û': 'u' };
  /* index.html katla() ile BİREBİR (g139 vakası iki işlevi örneklerle karşılaştırır) */
  function katla(s) {
    return String(s == null ? '' : s).replace(/[‘’ʼ]/g, "'")
      .toLocaleLowerCase('tr')
      .replace(/[ıİşğüöçâîûÂÎÛ]/g, c => KATLAMA[c] || c);
  }
  const KELIME = /[\p{L}\p{N}]+(?:['’ʼ][\p{L}]+)?/gu;
  const CUMLE_BASI = /[.!?…:;\n—–"“”«»(\[]/;
  /* Metni sözcüklere ayırır. Her sözcük: t (katlanmış), ozel, buyuk, bas/son. */
  function simgele(metin) {
    const s = String(metin || '');
    const ks = katla(s), ayni = ks.length === s.length;   // paragraf başına bir katlama (ölçüldü: 1262 → 69 ms)
    const cikti = [];
    let son = 0, cumleBasi = true, m;
    const re = new RegExp(KELIME.source, 'gu');
    while ((m = re.exec(s))) {
      const ara = s.slice(son, m.index);
      if (CUMLE_BASI.test(ara)) cumleBasi = true;
      son = m.index + m[0].length;
      const w = m[0];
      const kesme = /['’ʼ]/.test(w);
      const kokS = kesme ? w.split(/['’ʼ]/)[0] : w;
      const buyuk = /^\p{Lu}/u.test(kokS);
      const hepsiBuyuk = buyuk && kokS.length > 1 && kokS === kokS.toLocaleUpperCase('tr') && /\p{Lu}/u.test(kokS.slice(1));
      const ozel = !hepsiBuyuk && buyuk && (kesme || !cumleBasi);
      const t = ayni ? ks.slice(m.index, m.index + kokS.length) : katla(kokS);
      if (t) cikti.push({ t, ozel, buyuk: buyuk && !hepsiBuyuk, bas: m.index, son: m.index + kokS.length });
      cumleBasi = false;
    }
    return cikti;
  }
  const heceSay = t => (t.match(/[aeiou]/g) || []).length;
  const YUMUSAMA = { p: 'b', t: 'd', k: 'g' };
  const UNLU_DUSEN = ['burun', 'akil', 'gonul', 'ogul', 'boyun', 'zihin', 'fikir', 'agiz', 'alin', 'beyin'];
  function varyantlar(t) {
    const v = [];
    const y = YUMUSAMA[t.slice(-1)];
    const hece = heceSay(t);
    if (y && (hece >= 2 || (hece === 1 && /nk$/.test(t)))) v.push(t.slice(0, -1) + y);
    if (UNLU_DUSEN.indexOf(t) !== -1) v.push(t.slice(0, -2) + t.slice(-1));
    return v;
  }
  /* (5) İSİM ÇEKİM EKLERİ — katlanmış biçimler, kaynak yukarıda. Her ek
     [biçim, gövde koşulu]: 'u' = gövde ÜNLÜYLE biter, 's' = ÜNSÜZLE biter,
     '' = fark etmez. Koşullar kaynağın tablosundan (Kayasandık: "ünsüzle
     biten isim / ünlüyle biten isim" sütunları; belirtme ve yönelmede
     ünlüden sonra y, 3. kişi iyelikten sonra n). Koşul olmadan katlama
     yanlış gövde üretiyordu (v139 ilk ölçüm: "karşı" → "kar"+"sı" — oysa
     -sı yalnız ünlüyle biten gövdeye gelir).
     1. ve 2. kişi iyelikleri (-m, -n, -(ı)m, -(ı)mız, -(ı)nız) BİLEREK
     yok: özet ve ontoloji üçüncü kişi anlatımdır, kullanıcı içerik arar
     ("kahramanın", "babasını"); bu ekler ise "ölüm"ü "ölü+m", "zaman"ı
     "zama+n" diye bölüyordu (v139 ilk ölçüm). Sıra: hâl (en dışta) →
     iyelik → çokluk. */
  const EK_HAL = [['ndan', 'u'], ['nden', 'u'], ['dan', ''], ['den', ''], ['tan', ''], ['ten', ''],
    ['nda', 'u'], ['nde', 'u'], ['da', ''], ['de', ''], ['ta', ''], ['te', ''],
    ['nin', 'u'], ['nun', 'u'], ['yin', 'u'], ['yun', 'u'], ['in', 's'], ['un', 's'],
    ['yla', 'u'], ['yle', 'u'], ['la', ''], ['le', ''],
    ['na', 'u'], ['ne', 'u'], ['ya', 'u'], ['ye', 'u'], ['a', 's'], ['e', 's'],
    ['ni', 'u'], ['nu', 'u'], ['yi', 'u'], ['yu', 'u'], ['i', 's'], ['u', 's']];
  const EK_IYELIK = [['lari', ''], ['leri', ''], ['si', 'u'], ['su', 'u'], ['i', 's'], ['u', 's']];
  const EK_COKLUK = [['lar', ''], ['ler', '']];
  const EN_KISA_KOK = 3;
  const SESLI = /[aeiou]$/;
  /* Ünlüyle başlayan ek gidince gövde yumuşamış olabilir (kitab+ı → kitap,
     yalnızlığ+ın → yalnızlık): kural (2)'nin tersi — sert biçim de aday. */
  const SERTLES = { b: 'p', d: 't', g: 'k' };
  /* Sorgu kelimesinden ek ayıklanmış ADAY gövdeler. Geçerlilik (kullanıcının
     metninde bağımsız kelime mi) dizinde denetlenir; işçi geçerli adaylardan
     EN UZUNUNU alır. v139 ölçümü: en kısa seçilince ayıklama başka sözcüğe
     iniyordu ("kadının" → kadı+n+ın → "kad" → yumuşama geri → "kat";
     "yemini" → "yem"); en uzun geçerli gövde: kadın, yemin, kahraman, dönüş. */
  function ekAdaylari(t) {
    const adaylar = new Set();
    const katmanlar = [EK_HAL, EK_IYELIK, EK_COKLUK];
    (function ayikla(s, k) {
      for (let i = k; i < katmanlar.length; i++) {
        for (const [ek, kosul] of katmanlar[i]) {
          if (s.length - ek.length < EN_KISA_KOK || !s.endsWith(ek)) continue;
          const kalan = s.slice(0, -ek.length);
          if (kosul === 'u' && !SESLI.test(kalan)) continue;
          if (kosul === 's' && SESLI.test(kalan)) continue;
          const gövdeler = [kalan];
          if (/^[aeiou]/.test(ek) && SERTLES[kalan.slice(-1)]) gövdeler.push(kalan.slice(0, -1) + SERTLES[kalan.slice(-1)]);
          for (const g of gövdeler) { if (g !== t) adaylar.add(g); ayikla(g, i + 1); }
        }
      }
    })(t, 0);
    return [...adaylar].sort((a, b) => b.length - a.length);
  }
  function sorguTerimleri(q) {
    const g = new Set();
    return simgele(q).map(x => x.t).filter(t => t.length >= 2 && !g.has(t) && g.add(t));
  }
  function paragraflar(metin) {
    return String(metin || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  }
  /* MiniSearch ayarı — işçi kurar, iki taraf aynı biçimi bilir */
  function msAyar() {
    return {
      idField: 'id', fields: ['metin', 'ozel'], storeFields: ['k', 'kay', 'i'],
      extractField: (d, f) => {
        if (f !== 'metin' && f !== 'ozel') return d[f];
        const s = d._s || (d._s = simgele(d.metin));
        return s.filter(x => (f === 'ozel') === x.ozel).map(x => x.t).join(' ');
      },
      tokenize: s => String(s).split(' ').filter(Boolean),
      processTerm: t => t,
      searchOptions: { tokenize: s => [String(s)], processTerm: t => t }
    };
  }
  kok.__mtDil = { katla, simgele, varyantlar, ekAdaylari, sorguTerimleri, paragraflar, msAyar,
    EK_HAL, EK_IYELIK, EK_COKLUK, EN_KISA_KOK, UNLU_DUSEN };
})(typeof self !== 'undefined' ? self : this);

/* Kütüphane zenginleştirme — üç iş tek modülde (v63):
   M1 toplu zenginleştirme (eksik tür/ISBN/sayfa/yayınevi/yıl/kapak),
   M2 hızlı puanlama (puansız bitmişler), M3 bitiş yılı atama (tarihsiz bitmişler).
   Kendi kendine yeten modül: index.html'de tek satırlık script etiketiyle yüklenir.
   AD ALANI: sınıflar ve data-act değerleri 'zg-' önekli, id'ler 'zg' önekli.

   KARARLAR:
   - KAYNAK (ölçüldü, 20 kitaplık örneklem): kitaplik-ara /ara sonuçları TÜR
     TAŞIMIYOR (alanlar: ad,yazar,yayinevi,yil,sayfa,kapak,kaynak) ve /tur ucu
     ters yön (tür→kitap listesi) — 242 kitaba tür bulmak için kullanılamaz.
     Tek pratik tür kaynağı GOOGLE BOOKS categories. İki aşamalı sorgu:
     dar (intitle+inauthor) → boşsa gevşek ("ad" yazar). Ölçüm: dar 11/20,
     +gevşek ISBN 20/20, kategori 19/20 (taksonomiye güvenle eşlenen ~%60).
   - TÜR EŞLEME (v64'te ÖLÇÜMLE yeniden kuruldu — gerçek yedeğin ilk 30
     kitabında v63 4/30 buluyordu, canlı kullanımda 0/12 çıkmıştı):
     GÜVENLİ-GENİŞ sözlük + canlı taksonomi (worker /turler, 78 tür)
     doğrulaması: eşlenen ad taksonomide yoksa BOŞ, uydurma tür imkânsız.
     Eşleşme KELİME SINIRI ister ('art' "Performing Arts"i yakalayamaz) ve
     kategori BAŞINA denenir: taksonomiye eşlenen İLK güvenli kategori
     kazanır, kapıdan geçemeyen eşleşme aramayı KESMEZ (v63 kesiyordu —
     "Biography"→'Biyografi-Otobiyografi' gibi taksonomide olmayan hedefler
     kitabı boş bırakıyordu). Konu etiketleri (Reference, Education, Art,
     Performing Arts, Turkey, Nature, kişi kategorileri: Novelists/Poets/
     Dramatists/Scientists...) bilerek YOK. TR kategoriler ("Fransız
     romanı", "Dünya klasikleri") katla üzerinden eşlenir. Tür artık tek
     adayın değil BAŞLIĞI UYAN TÜM adayların kategorilerinden aranır;
     bulunamazsa ve 2. istek hakkı duruyorsa tür için gevşek sorgu atılır
     (kitap başına ≤2 istek bütçesi KORUNUR). Ölçüm v64: 14/30 — kalan
     boşların tamamı kategorisiz kaynak ya da bilinçli eleme.
   - KOTA: istekler arası en az ARALIK_MS bekleme; kitap başına en çok 2 istek
     (242×2=484 < günlük 1000). Kuyruk DURDURULABİLİR; durum kk_zengin_v1'de,
     yarım kalırsa kaldığı yerden sürer.
   - ÖNİZLEME ZORUNLU: tarama hiçbir şey YAZMAZ; bulunanlar önce özetle
     (alan başına sayı) gösterilir, "Uygula"ya basılmadan tek bayt yazılmaz.
     242 kitabı tek tek onaylatmak işkence → ORTA YOL: alan-düzeyi toplu onay
     + isteğe bağlı "tek tek gör" listesi ve satır başına çıkarma (✕).
   - DOLU ALANA DOKUNULMAZ: uygulama yalnız boş alanı doldurur; gelen değer
     mevcutla çelişiyorsa mevcut korunur (yazılmaz bile).
   - YAZIM DAMGA BASAR: tur/isbn/sayfa/yayınevi/yıl/kapak senkron parmak
     izinde → depoKaydet sarmalaması k.g'yi tazeler (kullanıcı eylemi).
   - M3 OTOMATİK TARİH YOK: uydurma tarih veri kirliliği. Kullanıcı kitap
     kitap YIL seçer; gün/ay bilinmediği için YYYY-01-01 yazılır (yıl
     istatistiği/raporu doğru olur; aylık şeritte Ocak'a yığılma bilinen
     dürüstlük maliyeti — raporda ŞÜPHE olarak kayıtlı). */
'use strict';
(function(){
  const KUYRUK_ANAHTAR = 'kk_zengin_v1';
  const ARALIK_MS = 650;          // istekler arası en az bekleme (kota nezaketi)
  const HATA_TAVAN = 3;           // v128 M2: bir kitap en çok bu kadar kez yeniden denenir
  const ALANLAR = ['tur', 'isbn', 'sayfa', 'yayinevi', 'yil', 'kapak'];
  const ALAN_AD = { tur: 'Tür', isbn: 'ISBN', sayfa: 'Sayfa', yayinevi: 'Yayınevi', yil: 'Yıl', kapak: 'Kapak' };
  const YIL_SAYISI = 15;          // M3 yıl ızgarası: bu yıldan geriye

  /* Google kategori → 1000Kitap taksonomi adı. Kurallar:
     (1) anahtarlar katla-katlanmış küçük harf yazılır;
     (2) eşleşme KELİME SINIRI ister ('art' "Performing Arts"i yakalayamaz);
     (3) 3. eleman 'tam' ise anahtar kategorinin TAMAMI olmalı
         ('roman' ↔ "Roman Empire" karışmasın);
     (4) SIRA ÖNEMLİ: spesifik önce, jenerikler (literature/novel/fiction)
         EN SONDA; sıra yalnız AYNI kategori metni içinde hüküm sürer,
         kategoriler arasında geliş sırası kazanır;
     (5) konu etiketleri (Reference, Education, Art, Turkey, Nature, Beer,
         Human anatomy, kişi kategorileri) BİLEREK YOK — tür değildir;
     (6) her satır "bu kategori GERÇEKTEN bu türü mü işaret ediyor"
         süzgecinden geçti; şüphelide eleme tarafında kalındı
         (ör. Atheism→Felsefe reddedildi: 1000Kitap rafı doğrulamadı).
     Eşlenen ad canlı taksonomide yoksa yine boş (ikinci kapı). */
  const TUR_ESLEME = [
    /* kurgu alt-türleri (spesifik) */
    ['science fiction', 'Bilim-Kurgu'],
    ['juvenile fiction', 'Çocuk'],
    ['juvenile nonfiction', 'Çocuk'],
    ['juvenile', 'Çocuk'],
    ['young adult', 'Gençlik'],
    ['fantasy', 'Fantastik'],
    ['horror', 'Korku-Gerilim'],
    ['ghost stories', 'Korku-Gerilim'],
    ['thrillers', 'Polisiye'],
    ['thriller', 'Polisiye'],
    ['mystery', 'Polisiye'],
    ['detective', 'Polisiye'],
    ['crime fiction', 'Polisiye'],
    ['adventure stories', 'Macera-Aksiyon'],
    ['adventure fiction', 'Macera-Aksiyon'],
    ['romance', 'Aşk'],
    ['love stories', 'Aşk'],
    ['graphic novels', 'Çizgi-Roman'],
    ['graphic novel', 'Çizgi-Roman'],
    ['comics', 'Çizgi-Roman'],
    ['manga', 'Manga'],
    ['fairy tales', 'Masal'],
    ['short stories', 'Hikaye (Öykü)'],
    /* sahne / şiir */
    ['poetry', 'Şiir'],
    ['drama', 'Tiyatro'],
    ['tragedies', 'Tiyatro'],
    ['tragedy', 'Tiyatro'],
    ['theater', 'Tiyatro'],
    ['theatre', 'Tiyatro'],
    ['plays', 'Tiyatro'],
    /* v130 — ÖLÇÜLMÜŞ üç ekleme (21 Eylül, türü boş 45 gerçek kayıt).
       Taksonomi dışında kalan 7 kategoriden bunlar 1000Kitap'ın kendi tür
       listesiyle ÇAPRAZ DOĞRULANDI: "Acting"→Oyuncuya (1k: Tiyatro+Kültür),
       "Turks"→1200 Yıllık Sürgün (1k: Araştırma-İnceleme+Tarih),
       "Cressida (Fictitious character)"→Troilos ve Cressida (1k: …+Tiyatro+…).
       ALINMAYAN ikisi ve gerekçeleri (bir daha önerilmesin diye yazılı):
       · "Human beings"→Antropoloji-Etnoloji: çapraz denetim ÇÜRÜTTÜ — İlk
         şempanze'ye 1000Kitap Bilim-Teknoloji-Mühendislik diyor.
       · "Physicists"→Biyografi: yukarıdaki 5. kural kişi kategorilerini
         (Novelists/Poets/Dramatists/Scientists) bilerek dışarıda bırakıyor;
         tek kitap için ilke delinmedi — o kitap 1000Kitap listesinden seçilir.
       · "Antiques & Collectibles" (Kamelyalı Kadın) ve "Knights and knighthood"
         (İki Soylu Akraba): 1000Kitap Roman/Aşk ve Tiyatro diyor — eşleme
         yanlış olurdu, Kaan'ın yargısı ölçümle doğrulandı. */
    ['acting', 'Tiyatro'],
    ['cressida (fictitious character)', 'Tiyatro', 'tam'],
    /* kurgu-dışı — spesifik bileşikler jeneriklerden ÖNCE */
    ['literary criticism', 'Eleştiri-Kuram'],
    ['history and criticism', 'Eleştiri-Kuram'],
    ['natural history', 'Bilim-Teknoloji-Mühendislik'],
    ['political science', 'Siyaset-Politika'],
    ['social sciences', 'Sosyoloji'],
    ['social science', 'Sosyoloji'],
    ['self-help', 'Kişisel Gelişim'],
    ['self-improvement', 'Kişisel Gelişim'],
    ['philosophy', 'Felsefe-Düşünce'],
    ['psychology', 'Psikoloji'],
    ['psychoanalysis', 'Psikoloji'],
    ['sociology', 'Sosyoloji'],
    ['politics', 'Siyaset-Politika'],
    ['turks', 'Tarih'],            // v130 (ölçüldü); 'turkey' BİLEREK yok — ülke konu etiketi
    ['history', 'Tarih'],
    ['biography', 'Biyografi'],
    ['autobiography', 'Biyografi'],
    ['memoirs', 'Anı-Mektup-Günlük'],
    ['memoir', 'Anı-Mektup-Günlük'],
    ['diaries', 'Anı-Mektup-Günlük'],
    ['correspondence', 'Anı-Mektup-Günlük'],
    ['essays', 'Deneme-İnceleme'],
    ['travel', 'Gezi'],
    ['music', 'Müzik'],
    ['mythology', 'Mitolojiler'],
    ['legends', 'Efsaneler-Destanlar'],
    ['folklore', 'Halk Edebiyatı'],
    ['islam', 'Din (İslam)'],
    ['sufism', 'Tasavvuf-Mezhepler-Tarikatlar'],
    ['christianity', 'Diğer İnançlar'],
    ['judaism', 'Diğer İnançlar'],
    ['buddhism', 'Diğer İnançlar'],
    ['economics', 'Ekonomi-Emek-İş Dünyası'],
    ['business', 'Ekonomi-Emek-İş Dünyası'],
    ['law', 'Hukuk'],
    ['medical', 'Sağlık-Tıp'],
    ['medicine', 'Sağlık-Tıp'],
    ['health', 'Sağlık-Tıp'],
    ['humor', 'Eğlence-Mizah'],
    ['humour', 'Eğlence-Mizah'],
    ['anthropology', 'Antropoloji-Etnoloji'],
    ['ethnology', 'Antropoloji-Etnoloji'],
    ['archaeology', 'Arkeoloji'],
    ['archeology', 'Arkeoloji'],
    ['astronomy', 'Astronomi'],
    ['astrophysics', 'Astronomi'],
    ['geography', 'Coğrafya'],
    ['linguistics', 'Dilbilimi-Etimoloji'],
    ['etymology', 'Dilbilimi-Etimoloji'],
    ['cooking', 'Yemek'],
    ['cookery', 'Yemek'],
    ['sports', 'Spor'],
    ['computers', 'Bilgisayar-İnternet'],
    ['ecology', 'Ekoloji'],
    ['interviews', 'Söyleşi-Röportaj'],
    ['aphorisms', 'Özlü Sözler-Duvar Yazıları'],
    ['encyclopedias', 'Sözlük-Kılavuz Kitap-Ansiklopedi'],
    ['dictionaries', 'Sözlük-Kılavuz Kitap-Ansiklopedi'],
    ['evolution', 'Bilim-Teknoloji-Mühendislik'],
    ['physics', 'Bilim-Teknoloji-Mühendislik'],
    ['biology', 'Bilim-Teknoloji-Mühendislik'],
    ['chemistry', 'Bilim-Teknoloji-Mühendislik'],
    ['technology', 'Bilim-Teknoloji-Mühendislik'],
    ['engineering', 'Bilim-Teknoloji-Mühendislik'],
    ['sciences', 'Bilim-Teknoloji-Mühendislik'],
    ['science', 'Bilim-Teknoloji-Mühendislik'],
    /* Türkçe kategoriler (Google TR kayıtları; katla katlanmış gelir) */
    ['dunya klasikleri', 'Dünya Klasikleri'],
    ['turk klasikleri', 'Türk Klasikleri'],
    ['romani', 'Roman'],            // "Fransız romanı", "Türk romanı"
    ['siiri', 'Şiir'],              // "Türk şiiri"
    ['siir', 'Şiir'],
    ['felsefe', 'Felsefe-Düşünce'],
    ['tiyatro', 'Tiyatro'],
    ['oykusu', 'Hikaye (Öykü)'],
    ['oyku', 'Hikaye (Öykü)'],
    ['hikaye', 'Hikaye (Öykü)'],
    ['tarihi', 'Tarih'],
    ['tarih', 'Tarih'],
    ['edebiyati', 'Edebiyat'],
    ['edebiyat', 'Edebiyat'],
    ['cocuk', 'Çocuk'],
    ['psikoloji', 'Psikoloji'],
    ['roman', 'Roman', 'tam'],      // TAM eşleşme: "Roman Empire" tuzağı
    /* jenerikler EN SONDA */
    ['literature', 'Edebiyat'],
    ['novels', 'Roman'],
    ['novel', 'Roman'],
    ['fiction', 'Roman']
  ];

  const GB_ANAHTAR = (function(){
    const m = /books\/v1\/volumes\?key=([A-Za-z0-9_-]+)/.exec(document.documentElement.innerHTML);
    return m ? m[1] : '';
  })();

  let calisiyor = false;          // tarama döngüsü aktif mi
  let durdur = false;             // kullanıcı duraklattı
  let taksonomi = null;           // canlı /turler önbelleği (oturumluk)
  let puanKuyruk = null, puanSira = 0, puanBasi = 0;   // M2 oturum durumu
  let tarihKuyruk = null, tarihSira = 0;               // M3 oturum durumu

  function bildir(m){ if(typeof toast === 'function') toast(m); }
  function bekle(ms){ return new Promise(r => setTimeout(r, ms)); }

  /* ---------- kuyruk durumu (localStorage — cihaz-yerel, senkrona girmez) ---------- */
  function kuyrukYukle(){
    try{ return JSON.parse(localStorage.getItem(KUYRUK_ANAHTAR)) || null; }
    catch(e){ return null; }
  }
  function kuyrukKaydet(k){
    try{ localStorage.setItem(KUYRUK_ANAHTAR, JSON.stringify(k)); }catch(e){ window._iz && window._iz('zenginKuyrukKaydet', e); }
  }
  function kuyrukTemizle(){
    try{ localStorage.removeItem(KUYRUK_ANAHTAR); }catch(e){ window._iz && window._iz('zenginKuyrukTemizle', e); }
  }

  /* ---------- eksik alan sayımı ---------- */
  /* v74 kapak tazeleme yardımcıları.
     ÖLÜ KAPAK: kitapta kapak URL'si VAR ama OpenLibrary o ISBN için kapak
     tutmuyor. ÖLÇÜM (kullanıcının 174 kapaklı kütüphanesi, 2026-08-18):
     `?default=false` eklenmiş URL, kapağı OLMAYAN 37 ISBN'in 37'sinde HTTP 404,
     kapağı OLAN 137'sinin 137'sinde HTTP 200 döndü — TAM ayrım, sıfır çakışma.
     Bu yüzden piksel/parlaklık sezgisi KULLANILMAZ: ölçüldü ve kümedeki en
     düşük varyanslı görselin (Oxford "Peace") gerçek bir kapak olduğu görüldü;
     eşik, kullanıcının çok sayıda sahip olduğu krem/minimal klasik baskıyı
     (İş Bankası, Gallimard) silerdi. HTTP durumu kesin, ucuz ve yanlış
     pozitif üretmez.
     EMNİYET YÖNÜ: yalnız KESİN 404 ölü sayılır; ağ hatası/CORS/başka durum →
     kapak GEÇERLİ kabul edilir (geçerli kapağı ezmemek esastır). */
  async function olKapakOluMu(u){
    if(!u || String(u).indexOf('covers.openlibrary.org') < 0) return false;
    const src = window.kapakSrc ? window.kapakSrc(u) : u;
    try{
      const r = await fetch(src, { method: 'HEAD', referrerPolicy: 'no-referrer' });
      return r.status === 404;
    }catch(e){ return false; }
  }
  /* ---------- v128 M4: ÖLÜ KAPAK DEFTERİ ----------
     KUSUR (ölçüldü, 8 Eylül yedeği): v74'ün ölü-kapak istisnası kitapSorgula
     İÇİNDE çalışıyor, ama kitabın oraya gelebilmesi için tarama kuyruğuna
     girmesi gerekiyor — kuyruk ise yalnız "altı alandan biri boş" olanları
     alıyordu (taramaBaslat). Ölü kapaklı 24 kaydın 18'inin altı alanı da dolu
     görünüyor: bu 18 kayıt kuyruğa HİÇ giremiyordu ve kaç kez taransa da
     düzelmiyordu. Ölülük ağ isteği gerektirdiği için kuyruk kurulurken
     eşzamanlı ölçülemez → denetim AYRI koşar, bulgusunu buraya yazar,
     taramaBaslat da bu defteri kuyruğa katar.
     CİHAZ-YEREL (senkrona girmez): bulgu kitabın verisi değil, ağın o anki
     durumu; kitap damgası (k.g) basmak bayat cihazın güncel düzenlemesini
     senkron birleşiminde ezerdi (deneme defteri ile aynı gerekçe).
     KENDİ KENDİNİ TEMİZLER: giriş {id: o anki kapak URL'si}. Kapak yenisiyle
     değişince URL tutmaz ve giriş düşer — "ölü" damgası kapak dolduktan sonra
     asla asılı kalmaz, ayrı bir temizleme kancası gerekmez. */
  const OLU_KAPAK_ANAHTAR = 'kk_zg_olu_kapak_v1';
  function oluKapakOku(){ return defterOku(OLU_KAPAK_ANAHTAR); }
  function oluKapakYaz(d){ defterYaz(OLU_KAPAK_ANAHTAR, d); }
  /* Şu an ölü sayılan kitap id'leri. İKİ kaynak:
     · PLASEBO — ağsız, her zaman geçerli (URL deseni yeter, denetim beklemez)
     · DENETİM bulgusu — yalnız kapak URL'si o günden beri DEĞİŞMEDİYSE */
  function oluKapakIdler(){
    const d = oluKapakOku();
    const kitaplar = veri.kitaplar || [];
    const s = new Set();
    kitaplar.forEach(k => {
      if(!k || !k.kapak) return;
      if(plaseboKapak(k.kapak)){ s.add(k.id); return; }
      if(d[k.id] && d[k.id] === k.kapak) s.add(k.id);
    });
    let temizlendi = false;
    Object.keys(d).forEach(id => {
      const k = kitaplar.find(x => x.id === id);
      if(!k || k.kapak !== d[id]){ delete d[id]; temizlendi = true; }
    });
    if(temizlendi) oluKapakYaz(d);
    return s;
  }
  /* Google Books thumbnail temizliği: http:// → https:// (karma içerik engellenir)
     ve &edge=curl kaldırılır (kıvrık kenar çizimi levha diline uymuyor).
     ÖLÇÜM: ölü kapaklı 37 kitabın isbn: sorgusunda dönen 13 thumbnail'in
     13'ü (%100) http:// ile başlıyordu, 1'i edge=curl taşıyordu. */
  function kapakTemizle(u){
    return String(u || '')
      .replace(/^http:\/\//i, 'https://')
      .replace(/([?&])edge=curl(&|$)/gi, (m, p1, p2) => p2 === '&' ? p1 : '');
  }
  /* Sorguda kullanilacak ISBN. Alan doluysa o; DEĞİLSE ölü OpenLibrary kapak
     URL'sinde gömülü olan ISBN (/b/isbn/<ISBN>-M.jpg).
     GEREKÇE (ölçüm): tazelemenin asıl hedefi olan 37 kitabın `isbn` ALANI boş,
     ISBN'leri yalnız kapak URL'sinde duruyor — yalnız alana bakılsaydı `isbn:`
     sorgusu tam da bu kitaplarda hiç çalışmazdı (canlı uçtan uca koşumda
     görüldü). URL'den okunan ISBN yalnız SORGUDA kullanılır, kitabın isbn
     alanına YAZILMAZ (doğrulanmamış veri kaydedilmez). */
  function sorguIsbn(k){
    if(k.isbn && String(k.isbn).trim()) return String(k.isbn).replace(/[^0-9Xx]/g, '');
    const m = String(k.kapak || '').match(/\/b\/isbn\/(\d{9}[\dXx]|\d{13})[-_.]/);
    return m ? m[1] : '';
  }
  function kapakAdayBul(liste){
    const a = (liste || []).find(v => v && v.imageLinks && v.imageLinks.thumbnail);
    return a ? kapakTemizle(a.imageLinks.thumbnail) : '';
  }
  function alanBos(k, alan){
    if(alan === 'sayfa' || alan === 'yil') return !k[alan];
    return !(k[alan] && String(k[alan]).trim());
  }
  /* BİLİNEN SINIR (v74): kapak sayacı ÖLÜ kapakları göremez — ölülük ancak ağ
     isteğiyle (HTTP 404) anlaşılır, sayaç ise eşzamanlı koşar. Yani "N kitapta
     kapak eksik" sayısı GERÇEKTEN eksik olandan düşüktür (kullanıcının
     verisinde 68 yazar, tarama 105'e kadar dokunur). Eksik göstermek fazla
     göstermekten iyidir; tarama sonunda önizleme gerçek sayıyı verir. */
  function eksikSayim(){
    const s = { toplam: 0 };
    ALANLAR.forEach(a => { s[a] = 0; });
    (veri.kitaplar || []).forEach(k => {
      s.toplam++;
      ALANLAR.forEach(a => { if(alanBos(k, a)) s[a]++; });
    });
    return s;
  }

  /* v97: 1000Kitap yedeği — barkod.js'in workerIsbn'i (TEK uygulama, kopya yok).
     Her arıza null: zenginleştirme döngüsünün "art arda hata" sayacı Google'ı
     ölçer, worker arızası onu KİRLETMEZ; worker kapalıyken eski davranış sürer. */
  async function workerIsbnSessiz(isbn){
    try{
      const B = window.__barkod;
      return (B && typeof B.workerIsbn === 'function') ? await B.workerIsbn(isbn) : null;
    }catch(e){ return null; }
  }
  /* v118 KAPAK WORKER YEDEGI — Google Books'un Turkce katalogunda kapak gorseli
     cogu baskida YOK. Olcum (8 Eylul yedegi, kapaksiz 46 kayit): Google 2 kapak
     buldu; worker /ara (Goodreads + 1000Kitap) 45 buldu.
     AMA yalniz-baslik eslesmede o 45'in 5'i YANLIS KITAPTI:
       "Atis" (Puskin)                -> "Atistirmaliklar Kitabi" (Ebru Omurcali)
       "the room" (Sartre)            -> "The Room on Rue Amelie" (Kristin Harmel)
       "The Coffin Maker" (Puskin)    -> "The Coffin Maker's Garden" (S. MacBride)
       "Yasamin Kiyisinda" (Zimmer)   -> (Frances Ashcroft)
       "DNA-Genetik Devrimin Oykusu"  -> (Kevin Davies)
     Besinin de ortak noktasi: YAZAR tutmuyordu. Bu yuzden IKI kapi birden
     zorunlu: baslikUyar (mevcut baslik kapisi) + yazarUyar. Yazari BOS olan
     kayitta kapi kurulamaz -> hic denenmez (sessizce yanlis kapak yazmaktansa
     alan bos kalir; v102 "uydurma yok" cizgisinin aynisi).
     Her ariza '' doner: Google yolunun "art arda hata" sayacini KIRLETMEZ. */
  function yazarUyar(a, b){
    const A = kunyeKatla(a), B = kunyeKatla(b);
    if(!A || !B) return false;
    if(A === B) return true;
    /* Kayitta cok yazar olabilir ("John Gribbin, Mary Gribbin"), kaynakta tek
       ("John Gribbin"). Kisa adin TUM anlamli parcalari uzun adda geciyorsa ayni
       eser sayilir. Yukaridaki 5 yanlisin hicbiri bu kapiyi gecmez (ortak parca yok). */
    const pa = A.split(' ').filter(x => x.length > 2);
    const pb = B.split(' ').filter(x => x.length > 2);
    if(!pa.length || !pb.length) return false;
    const kisa = pa.length <= pb.length ? pa : pb;
    const uzun = pa.length <= pb.length ? pb : pa;
    return kisa.every(t => uzun.indexOf(t) >= 0);
  }
  /* v130 — 1000KİTAP TÜR LİSTESİ (bu sprintin ana kaynağı).
     ÖLÇÜM (21 Eylül, türü boş 45 gerçek kayıt): Google bu 45'in yalnız 1'ine
     tür veriyordu (27'sinde baskı var ama `categories` yok, 9'unda kayıt bile
     yok). 1000Kitap 45'in 45'ine tür veriyor ve verdiği adlar KENDİ
     taksonomisinden — /turler'in döndürdüğü aynı 78'lik liste; 119 tür
     etiketinin tamamı o listenin içindeydi, eşleme sözlüğü gerekmiyor.
     DÖNÜŞ TEK DEĞER DEĞİL LİSTE — ve bilerek: listeden tek tür seçen en iyi
     kural Kaan'ın kendi 254 kararıyla %43 örtüşüyor, doğru tür ise listenin
     içinde %73. Astronomi tek başına sistematik: Kaan astronomiyi ayrı tür
     sayıyor, 1000Kitap 4 vakanın 4'ünde Bilim-Teknoloji-Mühendislik diyor.
     Otomatik yazım bu oranla sessiz yanlış üretirdi; seçim kullanıcının.
     KİMLİK KAPISI İKİ YOLLU:
     · ISBN varsa worker /isbn kullanılır — orada aranan ISBN dönen baskınınkiyle
       BİREBİR eşleşiyor (worker sözleşmesi), yani kimlik kanıtlı; ad kapısı
       GEREKMEZ. Ölçüm bunu zorunlu kıldı: Karl/Carl Kerenyi, "Troilos"/
       "Troilus", "Ploutos Servet"/"Ploutos (Servet)" üç gerçek kayıt ad
       kapısından düşüyor ama ISBN'leri birebir tutuyor — doğru kitaplar.
     · ISBN yoksa (ya da 1000Kitap o ISBN'i tanımıyorsa) ad araması yapılır ve
       v118 kapısı ZORUNLU: baslikUyar + yazarUyar, worker'ın döndürdüğü
       `eslesen` künyesine uygulanır. Yazarı BOŞ olan kayıtta kapı kurulamaz →
       HİÇ sorulmaz (v118 kapak kuralının aynısı).
     ISBN→ad DÜŞÜŞÜ SERBEST (v102 md.3 istisnası): tür künye değildir, esere
     aittir, baskıdan baskıya değişmez — "baskı karışmasın" gerekçesi türde
     geçerli değil, üstelik düşüşte ad+yazar kapısı kuruluyor.
     Her arıza null: Google yolunun "art arda hata" sayacını KİRLETMEZ. */
  async function turListeSessiz(k, wkAl){
    try{
      const B = window.__barkod;
      if(!B) return null;
      const sIsbn = sorguIsbn(k);
      if(sIsbn){
        /* wkAl: kitapSorgula'nın kitap başına TEK istek belleği. Yoksa
           (doğrudan çağrı / test) kendi sorar. */
        const w = wkAl ? await wkAl() : await workerIsbnSessiz(sIsbn);
        if(w && Array.isArray(w.turler) && w.turler.length)
          return { turler: w.turler.slice(0, 8), kapi: 'isbn' };
      }
      if(typeof B.workerTur !== 'function') return null;
      if(!k.ad || !String(k.yazar || '').trim()) return null;   // kapı kurulamıyor → sorma
      const t = await B.workerTur(k.ad, k.yazar);
      if(!t || !Array.isArray(t.turler) || !t.turler.length || !t.eslesen) return null;
      if(!baslikUyar(k.ad, t.eslesen.ad) || !yazarUyar(k.yazar, t.eslesen.yazar)) return null;
      return { turler: t.turler.slice(0, 8), kapi: 'ad+yazar' };
    }catch(e){ return null; }
  }
  /* v128 M3 — GOODREADS "KAPAK YOK" PLASEBOSU.
     Goodreads kapağı olmayan kayda da bir görsel adresi döndürür:
     …/nophoto/book/111x148.png — geçerli bir URL, v118'in İKİ kapısını da
     geçer. ÖLÇÜM (14 Eylül, 69 kapaksız kayıt): worker'ın geçirdiği 52 kapağın
     8'i bu plasebo. Yazılsaydı 8 kitap kalıcı olarak gri kutu alır, alanBos
     "dolu" der ve bir daha HİÇ sorulmazlardı; v74 ölü kontrolü yalnız
     OpenLibrary'ye baktığı için onu da görmezdi — sessizce doğru görünen
     yanlış veri, düzeltmesi en zor tür.
     İMZA URL DESENİDİR, bayt boyutu DEĞİL: 599 bayt o dosyanın bugünkü hâli,
     Goodreads görseli değiştirse boyut değişir; yol değişmez. Ayrıca boyut
     eşiği gerçek ama küçük bir kapağı yanlışlıkla eler. */
  function plaseboKapak(u){ return /\/nophoto\//i.test(String(u || '')); }
  async function workerKapakSessiz(k){
    try{
      const A = window.__ara;
      if(!A || typeof A.worker !== 'function') return '';
      if(!k || !k.ad || !String(k.yazar || '').trim()) return '';
      const s = await A.worker(k.ad);
      const a = (s || []).find(x => x && x.kapak &&
        baslikUyar(k.ad, x.ad) && yazarUyar(k.yazar, x.yazar));
      /* KAAN KARARI (v128): plasebo çıkınca SONRAKİ ADAYA DÜŞÜLMEZ. Düşseydi
         "Herostrat" → "Die Mauer: …Herostrat…" ve "Bir Evlenme" → "Müfettiş -
         Tiyatrodan Çıkış - Bir Evlenme" gibi DERLEME kapakları yazılırdı
         (ölçüldü: filtre + düşüş = yalnız bu 2 kayıt). Ekranda "Herostrat"
         yazıp "Die Mauer" kapağı göstermek yanlış bilgidir. Kaynak o eseri
         tanıyor ve "kapağım yok" diyorsa alan BOŞ kalır; kullanıcı isterse
         kendi fotoğrafını çeker (kapak.js). */
      if(!a || plaseboKapak(a.kapak)) return '';
      return kapakTemizle(a.kapak);
    }catch(e){ return ''; }
  }
  /* ---------- Google Books sorgusu (categories DAHİL — mevcut aramaGoogle
     categories okumadığı için burada kendi ayrıştırıcımız var) ---------- */
  /* v128 M1 — 503 GERİ ÇEKİLMELİ TEKRAR.
     ÖLÇÜM (14 Eylül, uygulamanın kendi temposuyla 196 istek): Google bu uçta
     isteklerin %32'sine HTTP 503 veriyor; sorgu biçimine bağlı değil
     (intitle+inauthor 6/15 · "ad" yazar 7/15 · sade ad 13/15). Kod 503'ü
     KALICI hata sayıyordu: başlık sorgusu fırladığında kitapSorgula komple
     düşüyor, kitap v118 worker yedeğine HİÇ gelmiyordu. Kapaksız 69 kaydın
     28'i (%40,6) tam da böyle düştü; 3 tekrarla kalıcı düşen 0 oldu.
     YALNIZ 503 tekrarlanır: 403 (kota/referrer kısıtı) ve ağ düşmesi ANINDA
     fırlar — gerçek arızada dakikalarca sessizce beklemek, teşhisi gizlerdi
     (g53 "ağ hatası" vakası route.abort ile düşer, bu yola hiç girmez).
     window.__KK_GB_BEKLE: test kancası (üründe tanımsız, varsayılan geçerli). */
  const GB_TEKRAR = 3;
  function gbBekleme(){
    return (typeof window.__KK_GB_BEKLE === 'number') ? window.__KK_GB_BEKLE : 1200;
  }
  async function gbSor(q, sinyal){
    let son503 = null;
    for(let deneme = 0; deneme < GB_TEKRAR; deneme++){
      if(deneme) await bekle(gbBekleme() * deneme);   // 1.2s, 2.4s
      const y = await fetch('https://www.googleapis.com/books/v1/volumes?key=' + GB_ANAHTAR +
        '&country=TR&maxResults=10&printType=books&q=' + encodeURIComponent(q),
        sinyal ? { signal: sinyal } : undefined);
      const j = await y.json();
      if(j.error){
        if(j.error.code === 503){ son503 = new Error('google-503'); continue; }
        throw new Error('google-' + j.error.code);
      }
      return (j.items || []).map(it => it.volumeInfo || {});
    }
    throw son503;
  }
  /* v128 M5 — KESME İŞARETİ KATLANIR.
     ÖLÇÜM: kayıtta "Antik Yunan ve Roma**nin** Mitleri…" / "**Tanrinin** Evrimi",
     kaynakta "Roma**'nın**" / "Tanrı**'nın**". katla ı→i yapıyor ama kesmeyi
     bırakıyordu; iki gerçek kitap SALT bu yüzden eşleşmiyordu.
     KURAL DAR: yalnız ASCII ' düşer (katla zaten ’/‘/ʼ → ' normalize ediyor),
     başka hiçbir noktalamaya dokunulmaz — kunyeKatla gibi tüm noktalamayı
     boşluğa çevirmek "roma nin" üretir ve yine eşleşmezdi. Yazar kapısı
     (yazarUyar) olduğu gibi duruyor: gevşeyen yalnız başlık tarafı. */
  function baslikKatla(s){ return katla(s).replace(/'/g, ''); }
  function baslikUyar(kitapAd, adayBaslik){
    const a = baslikKatla(kitapAd), b = baslikKatla(String(adayBaslik || ''));
    if(!a || !b) return false;
    return a.indexOf(b) >= 0 || b.indexOf(a) >= 0;
  }

  /* ================== KAYNAK BÜTÜNLÜĞÜ + METİN TEMİZLİĞİ (v102) ==================
     KUSUR (ölçüldü, canlı): boru yalnız BOŞ alanları sorguluyordu ve gelen cildin
     kayıttaki mevcut künyeyle AYNI BASKI olup olmadığını hiç denetlemiyordu.
     Kyklops'ta yayınevi (Türkiye İş Bankası) ve sayfa (72) zaten doluydu, yalnız
     ISBN boştu; `intitle:"Kyklops" inauthor:"Euripides"` sorgusunun 0. sonucu
     Walter de Gruyter'in ALMANCA baskısı (dil de, 350 s.) ve ISBN'i oradan
     yazıldı: 9783110457384. Aynı desen Kürk Mantolu Madonna (Elips Kitap, 978-5
     Rusya öneki — ama dili 'tr', yani salt dil kapısı YETMEZ), Antonius ve
     Kleopatra (978-963 Macaristan) ve İş Bankası Shakespeare'lerinde tekrarladı.
     KURAL (Kaan kararı): bir kayda yazılan KÜNYE alanları (isbn, yayinevi, yil,
     sayfa) TEK bir kaynak kaydından gelir; kaynak alanı boş bırakıyorsa alan BOŞ
     KALIR, başka kaynaktan doldurulmaz.
     İSTİSNA (Kaan kararı): kapak ve tür künye sayılmaz — kapak görseldir (yanlış
     baskının kapağı veriyi bozmaz; `isbn:` sorgusundan gelen kapak v74'te 37 ölü
     kapağın 13'ünü kurtarmıştı), tür esere aittir, baskıdan baskıya değişmez
     (v64'te çok cildin kategorilerini havuzlamak isabeti 4/30 → 14/30 yapmıştı).
     BU İKİSİ İÇİN çok-kaynak SÜRÜYOR ve bilerek sürüyor. */

  /* --- Metin temizliği (Kaan md. 6) — HTML varlık kodu + bozuk kodlama.
     Kod tabanında varlık ÇÖZÜCÜ yoktu (esc yalnız kodluyor); 1000Kitap ham
     `&#039;` döndürüyor (canlı kanıt: "Kral John&#039;un Yaşamı ve Ölümü") ve
     bu kayda öyle yazılıyordu. Çözüm yazımdan ÖNCE, tek noktada. */
  const VARLIK = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', shy: '',
    rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
  function varlikCoz(s){
    return s.replace(/&(#[xX]?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (tam, g) => {
      if(g.charAt(0) === '#'){
        const onalti = g.charAt(1) === 'x' || g.charAt(1) === 'X';
        const n = parseInt(onalti ? g.slice(2) : g.slice(1), onalti ? 16 : 10);
        if(!Number.isFinite(n) || n <= 0 || n > 0x10FFFF) return tam;
        try{ return String.fromCodePoint(n); }catch(e){ return tam; }
      }
      const v = VARLIK[g.toLowerCase()];
      return v === undefined ? tam : v;
    });
  }
  /* UTF-8 baytları Latin-1 sanılarak çözülmüş metin ("Ã¼" → "ü"). Yalnız metnin
     TAMAMI Latin-1 aralığındaysa ve bozulma imzası varsa denenir; TextDecoder
     fatal, çözemezse metin OLDUĞU GİBİ kalır (yanlış "onarım" yapmaktansa). */
  function mojibakeOnar(s){
    if(!/[\u00C2-\u00C5\u00D0][\u0080-\u00BF]/.test(s)) return s;
    for(let i = 0; i < s.length; i++) if(s.charCodeAt(i) > 0xFF) return s;
    try{
      const bayt = new Uint8Array(s.length);
      for(let i = 0; i < s.length; i++) bayt[i] = s.charCodeAt(i);
      return new TextDecoder('utf-8', { fatal: true }).decode(bayt);
    }catch(e){ return s; }
  }
  /* Onarılamaz bozukluk: U+FFFD, ya da harf ARASINDA '?' ("Bankas?", "Yay?nlar").
     Türkçe harflerin '?' ile değiştiği bu desen kayda YAZILMAMALI — soru işareti
     cümle sonunda ya da boşlukla ayrık olduğunda dokunulmaz. */
  function bozukMetin(s){
    return s.indexOf('�') >= 0 || /[A-Za-zÀ-ÿĀ-ſ]\?[A-Za-zÀ-ÿĀ-ſ]/.test(s)
      || /[A-Za-zÀ-ÿĀ-ſ]\?(?=\s|$)/.test(s) && (s.match(/\?/g) || []).length >= 2;
  }
  /* İKİ KATMAN:
     · metinCoz  — çözer ve onarır, ASLA boşaltmaz. Kullanıcının kendi yazdığı
       metinde (form kaydı) bu kullanılır: girdiyi silmek kabul edilemez.
     · metinTemizle — metinCoz + BOZUK KAPISI. Kaynaktan (Google/1000Kitap/OL)
       gelen künye metninde bu kullanılır: onarılamaz bozuksa '' döner ve değer
       YAZILMAZ. Kaan md.6'nın "yazılmadan önce çözülsün" şartı ikisinde de
       sağlanır; fark yalnız bozuk metnin ne olacağı. */
  function metinCoz(ham){
    let s = String(ham == null ? '' : ham);
    s = mojibakeOnar(s);
    s = varlikCoz(varlikCoz(s));            // iki geçiş: "&amp;#039;" gibi çift kodlama
    s = s.replace(/[\u00AD\u200B-\u200D\uFEFF]/g, '');
    s = s.replace(/\s+/g, ' ').trim();
    return s;
  }
  function metinTemizle(ham){
    const s = metinCoz(ham);
    return bozukMetin(s) ? '' : s;
  }

  /* --- Künye kıyası --- */
  function kunyeKatla(s){
    return katla(String(s || '')).replace(/[^a-z0-9çğıöşü]+/gi, ' ').replace(/\s+/g, ' ').trim();
  }
  function metinCelisir(a, b){   // ikisi de doluysa ve hiçbiri diğerini kapsamıyorsa
    const x = kunyeKatla(a), y = kunyeKatla(b);
    if(!x || !y) return false;
    return x.indexOf(y) < 0 && y.indexOf(x) < 0;
  }
  /* ISBN kayıt grubu → dil/ülke. Yalnız çelişki YAKALAMAYA yeter kadar; listede
     olmayan grup ÇELİŞKİ SAYILMAZ (sessiz geçer — yanlış red üretmemek için).
     Türkiye grupları: 975, 9944, 605, 625. */
  const ISBN_GRUP = [['9944', 'tr'], ['975', 'tr'], ['605', 'tr'], ['625', 'tr'],
    ['963', 'hu'], ['972', 'pt'], ['977', 'ar'], ['987', 'es'],
    ['0', 'en'], ['1', 'en'], ['2', 'fr'], ['3', 'de'], ['4', 'ja'], ['5', 'ru'],
    ['84', 'es'], ['88', 'it'], ['90', 'nl'], ['91', 'sv']];
  /* v108: arama ekranı grup ÖNEKİNİ de gösteriyor ("ISBN 978-605"), yalnız
     dili değil. Tarama tek yerde kaldı — isbnUlke artık bunun dil alanı.
     Önce arama ekranında ikinci bir Türkiye-ISBN listesi vardı (trPuan'ın
     kendi regex'i); o liste silindi, tek otorite bu tablo. */
  function isbnGrup(isbn){
    const bos = { on: '', onek: '', dil: '' };
    const t = String(isbn || '').replace(/[^0-9Xx]/g, '');
    if(t.length !== 13 || (t.slice(0, 3) !== '978' && t.slice(0, 3) !== '979')) return bos;
    const g = t.slice(3);
    let en = '', dil = '';
    for(const [onek, d] of ISBN_GRUP)
      if(g.indexOf(onek) === 0 && onek.length > en.length){ en = onek; dil = d; }
    return { on: t.slice(0, 3), onek: en, dil };
  }
  function isbnUlke(isbn){ return isbnGrup(isbn).dil; }
  /* Yayınevi Türkçe mi — ülke veritabanı yok, GÜVENLİ yönde çalışır: yalnız
     "bu yayınevi Türk" diyebildiğimizde çelişki aranır. Ters yön (Alman yayınevi
     + Türk ISBN'i) BİLİNMEZ sayılır, red üretmez. */
  const TR_YAYIN_IZ = ['yayin', 'yayinlari', 'yayinevi', 'yayincilik', 'kitap', 'kitabevi',
    'kultur', 'basim', 'matbaa', 'nesriyat', 'bankasi', 'universitesi', 'edebiyat'];
  function yayineviTurkMu(s){
    const y = kunyeKatla(s);
    if(!y) return false;
    if(/[çğıöşü]/.test(String(s || ''))) return true;
    return TR_YAYIN_IZ.some(w => y.indexOf(w) >= 0);
  }
  /* Beklenen dil: kaydın kendi dili, yoksa Türk yayınevi imzasından çıkarım.
     Bulunamazsa '' — dil kapısı o kayıtta ÇALIŞMAZ (uydurma red yok). */
  function beklenenDil(k){
    const d = String(k.dil || '').trim().toLowerCase();
    if(d) return d.slice(0, 2);
    return yayineviTurkMu(k.yayinevi) ? 'tr' : '';
  }
  function ciltIsbn13(v){
    const kim = (v && v.industryIdentifiers) || [];
    const a = kim.find(x => x && x.type === 'ISBN_13');
    const b = kim.find(x => x && x.type === 'ISBN_10');
    return (a && a.identifier) || (b && b.identifier) || '';
  }
  /* İki kaynak TEK bir "cilt" biçimine indirgenir: künye artık hangi kaynaktan
     geldiğini bilir ve alanlar TEK cilt nesnesinden okunur — karıştırma
     yapısal olarak imkânsız hâle gelir. */
  function ciltGB(v){
    return { kaynak: 'Google Books', yayinevi: v.publisher || '', sayfa: v.pageCount || 0,
      yil: parseInt(String(v.publishedDate || '').slice(0, 4)) || 0,
      isbn: ciltIsbn13(v), dil: String(v.language || ''), yazarlar: v.authors || [],
      kapak: (v.imageLinks && v.imageLinks.thumbnail) ? kapakTemizle(v.imageLinks.thumbnail) : '' };
  }
  function ciltWorker(w){
    return { kaynak: '1000Kitap', yayinevi: w.yayinevi || '', sayfa: w.sayfa || 0,
      yil: w.yil || 0, isbn: w.isbn || '', dil: w.dil || '',
      yazarlar: w.yazar ? [w.yazar] : [], kapak: w.kapak || '' };
  }
  /* AYNI BASKI MI? Kaydın MEVCUT künyesiyle cildi karşılaştırır. Dönüş: red
     gerekçesi (string) ya da '' (uyumlu). Yalnız İKİSİ DE dolu olan alanlar
     kıyaslanır — eksik bilgi red sebebi DEĞİLDİR. */
  function ciltUyumsuzlugu(k, c, isbnliSorgu){
    if(!c) return 'aday yok';
    if(metinCelisir(k.yayinevi, c.yayinevi))
      return 'yayınevi çelişiyor (kayıt: ' + k.yayinevi + ' · kaynak: ' + c.yayinevi + ')';
    if(k.sayfa > 0 && c.sayfa > 0 && Math.abs(k.sayfa - c.sayfa) > 2)
      return 'sayfa sayısı çelişiyor (kayıt: ' + k.sayfa + ' · kaynak: ' + c.sayfa + ')';
    const kIsbn = String(k.isbn || '').replace(/[^0-9Xx]/g, '');
    const cIsbn = String(c.isbn || '').replace(/[^0-9Xx]/g, '');
    if(kIsbn && cIsbn && kIsbn !== cIsbn) return 'ISBN çelişiyor (başka baskı)';
    /* DİL (Kaan md. 4): ISBN ile sorulduysa cilt baskıya birebirdir, dil kapısı
       gereksiz; başlıkla bulunduysa dil uymuyorsa YAZILMAZ. */
    if(!isbnliSorgu){
      const bek = beklenenDil(k), cd = String(c.dil || '').toLowerCase().slice(0, 2);
      if(bek && cd && bek !== cd) return 'dil uymuyor (beklenen: ' + bek + ' · kaynak: ' + cd + ')';
    }
    return '';
  }
  /* Alan doğrulaması (Kaan md. 5). Dönüş: red gerekçesi ya da ''. */
  function yayineviGecersiz(k, c, yayinevi){
    const y = kunyeKatla(yayinevi);
    if(!y) return 'yayınevi metni boş ya da bozuk';
    if(y === kunyeKatla(k.yazar) || (c.yazarlar || []).some(a => kunyeKatla(a) === y))
      return 'yayınevi alanına yazar adı gelmiş (' + yayinevi + ')';
    return '';
  }
  function isbnGecersiz(k, isbn, yayinevi){
    const B = window.__barkod;
    if(B && B.isbnGecerli && !B.isbnGecerli(isbn)) return 'ISBN sağlama toplamı tutmuyor';
    /* ISBN ülke öneki ↔ yayınevi ülkesi (Kaan md. 5). Yayınevi = aynı kaynaktan
       gelen ya da kayıtta duran; Türk imzası varken ISBN başka gruptan ise
       yazılmaz. Bilinmeyen grup ya da Türk olmayan yayınevi → sessiz geçer. */
    const ulke = isbnUlke(isbn);
    const y = yayinevi || k.yayinevi;
    if(ulke && ulke !== 'tr' && yayineviTurkMu(y))
      return 'ISBN ülke öneki yayıneviyle çelişiyor (ISBN: ' + ulke + ' · yayınevi: ' + y + ')';
    return '';
  }
  function rxKac(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  /* Kategori listesi (geliş SIRASI korunur) → taksonomiye eşlenen İLK güvenli
     tür. Kategori başına sözlük sırayla denenir; kelime sınırı zorunlu; 'tam'
     işaretli anahtar kategorinin tamamını ister. Taksonomi kapısından
     geçemeyen eşleşme aramayı KESMEZ — UYDURMA yine imkânsız (iki kapı). */
  function turAdaylari(kategoriler){
    /* Sözlüğe uyan tür adları, GELİŞ SIRASIYLA (kategori × sözlük sırası).
       turCevir'in iç döngüsü buraya çıkarıldı — davranış AYNI, tek fark
       taksonomi kapısının dışarıda kalması. Kapısız sürümü (turCevirHam)
       yalnız KIYAS yapan çağıran kullanır (v77: Keşfet tür süzgeci); oraya
       çıkan değer hiçbir kayda yazılmadığı için doğrulama gerekmez — dahası,
       gerekseydi taksonomi henüz yüklenmemişken TÜM adaylar "bilinmeyen"
       olurdu (süzgeç sessizce her şeyi elerdi). */
    const sonuc = [];
    if(!Array.isArray(kategoriler)) return sonuc;
    for(const kat of kategoriler){
      const metin = katla(kat);
      if(!metin) continue;
      for(const es of TUR_ESLEME){
        const uydu = es[2] === 'tam' ? metin === es[0]
          : new RegExp('\\b' + rxKac(es[0]) + '\\b').test(metin);
        if(uydu) sonuc.push(es[1]);
      }
    }
    return sonuc;
  }
  /* ---------- KURGU KORUMASI (v92) ----------
     v91 teşhisinin sınıfı: "kategoriler arasında geliş sırası kazanır" kuralı
     tarihsel KURGUYU konu etiketine yeniriyordu — Üç Silahşor "History ·
     Fiction · France" → Tarih; Taras Bulba'nın kararı GB'nin o günkü
     sıralamasına bağlıydı (kararlı değil). İki kural:
     1) KURGU ÜSTÜNLÜĞÜ: kategorilerde kurgu İŞARETİ (fiction / novel(s) /
        romanı; 'roman' yalnız TAM kategori — "Roman Empire" tuzağı;
        non(-)fiction'lı kategori işaret DEĞİL) varsa kurgu-dışı hedefler
        bastırılır. İşaret hedef SEÇMEZ: kurgu sınıfı İÇİNDE spesifik tür
        (Tiyatro, Hikaye, Şiir, Bilim-Kurgu…) jenerikten (Roman, Edebiyat)
        önce gelir — "Fiction" kategorisi Tiyatro'yu Roman'a ezmez. Geliş
        sırası artık yalnız EŞİT sınıf içinde hüküm sürer.
     2) KARARSIZLIK KORUMASI: kurgu işareti varken BİRDEN ÇOK FARKLI
        kurgu-dışı aday varsa (Taras Bulba: Felsefe+Mizah+Tarih) kategori
        seti farklı baskı/derlemelerden karışmıştır — tür YAZILMAZ, boş
        kalır: yanlış tür boş türden kötüdür, kullanıcı elle girer. TEK
        kurgu-dışı aday klasik konu-etiketi desenidir (tarihsel roman:
        History) — bastırılır, kurgu yazılır. */
  const KURGU_TURLER = new Set(['Bilim-Kurgu', 'Çocuk', 'Gençlik', 'Fantastik',
    'Korku-Gerilim', 'Polisiye', 'Macera-Aksiyon', 'Aşk', 'Çizgi-Roman', 'Manga',
    'Masal', 'Hikaye (Öykü)', 'Şiir', 'Tiyatro', 'Roman', 'Edebiyat',
    'Dünya Klasikleri', 'Türk Klasikleri', 'Halk Edebiyatı', 'Mitolojiler',
    'Efsaneler-Destanlar']);
  const JENERIK_KURGU = new Set(['Roman', 'Edebiyat']);
  /* UYARLAMA sinyali: yaş/biçim uyarlaması baskıların kategorileri (çocuk
     kısaltması, gençlik baskısı, grafik roman). Canlı kanıt: Sapiens'in
     grafik uyarlama baskılarının "Comics & Graphic Novels" + "Young Adult
     Nonfiction" etiketleri ana kitabı (Tarih) Gençlik'e çeviriyordu. */
  const UYARLAMA_RX = /\bjuvenile\b|\byoung adult\b|\bcomics\b|\bgraphic novels?\b/;
  /* BAŞLIK UYARLAMA SÜZGECİ (v93): uyarlama baskılar kategori kapısından önce
     BAŞLIK eşleşmesinden de yakalanır. Canlı kanıt: GB, "GENÇLER İÇİN NUTUK"
     baskısına düpedüz yanlış "Fiction" basmış — o baskı eşleşmeye girince
     kurgu/kurgu-dışı çelişkisi doğuyor, kararsızlık koruması Nutuk'u boş
     bırakıyordu (v92 öncesi Tarih'ti). Başlığında uyarlama işareti taşıyan
     baskı DIŞLANIR, kategorileri hiç okunmaz. YANLIŞ POZİTİF koruması:
     kullanıcının KENDİ kitap adında da işaret varsa ("Çocuklar İçin Felsefe",
     "Resimli Türk Edebiyatı Tarihi" gerçek adlardır) süzgeç uygulanmaz —
     kitabın kendisi zaten o kitap. Kalıplar katla-normalize + kelime sınırı. */
  const BASLIK_UYARLAMA = ['gencler icin', 'cocuklar icin', 'kisaltilmis',
    'sadelestirilmis', 'ozetlenmis', 'resimli', 'adapted', 'abridged', 'retold',
    'simplified', 'for children', 'for young readers', 'young readers edition',
    'graphic novel', 'illustrated edition', "children's edition", 'junior edition'];
  const BASLIK_UYARLAMA_RX = BASLIK_UYARLAMA.map(k =>
    new RegExp('\\b' + rxKac(k) + '\\b'));
  function baslikUyarlama(baslik){
    const m = katla(baslik);
    if(!m) return false;
    return BASLIK_UYARLAMA_RX.some(rx => rx.test(m));
  }
  function kurguIsaret(kategoriler){
    if(!Array.isArray(kategoriler)) return false;
    for(const kat of kategoriler){
      const m = katla(kat);
      if(/\bnon-?fiction\b/.test(m)) continue;   // "Juvenile Non-Fiction" kurgu işareti değil
      if(UYARLAMA_RX.test(m)) continue;          // uyarlama etiketi kurgu BEYANI değil
      if(/\bfiction\b|\bnovels?\b|\bromani\b/.test(m) || m === 'roman') return true;
    }
    return false;
  }
  function turCevir(kategoriler){
    if(!taksonomi) return '';
    /* taksonomi-geçen adaylar, geliş sırasıyla, tekrarsız (iki kapı AYNEN) */
    const gecenler = [];
    for(const hedefAd of turAdaylari(kategoriler)){
      const hedef = katla(hedefAd);
      const t = taksonomi.find(x => katla(x.ad) === hedef || katla(x.seo) === hedef);
      if(t && gecenler.indexOf(t.ad) < 0) gecenler.push(t.ad);
    }
    if(!gecenler.length) return '';
    if(!kurguIsaret(kategoriler)) return gecenler[0];   // işaretsiz: eski davranış birebir
    const kurgular = gecenler.filter(a => KURGU_TURLER.has(a));
    const kurguDisi = gecenler.filter(a => !KURGU_TURLER.has(a));
    if(kurguDisi.length >= 2) return '';   // kararsızlık: çelişen konu etiketleri
    if(!kurgular.length) return '';        // işaret kurgu diyor ama kurgu hedefi taksonomide yok
    const spesifik = kurgular.find(a => !JENERIK_KURGU.has(a));
    return spesifik || kurgular[0];
  }
  /* KapıSIZ çeviri (v77): yalnız KIYAS için — kitap kaydına ASLA yazılmaz. */
  function turCevirHam(kategoriler){ return turAdaylari(kategoriler)[0] || ''; }
  /* Başlığı uyan adayların kategorileri — aday sırası korunur, tekrarsız.
     UYARLAMA KAPISI (v92, juvenile kuralının genellemesi): uyarlama etiketi
     (Juvenile*, Young Adult*, Comics/Graphic Novels) ancak başlığı uyan TÜM
     adaylar uyarlama-etiketliyse hayatta kalır; kategoriSİZ uyan baskı da
     "uyarlama değil" sayılır. Canlı kanıtlar: Siyah Lale'nin 2 uyan
     baskısından biri kategorisiz, öbürü Juvenile — tek kısaltılmış çocuk
     baskısı klasiği Çocuk yapamaz; Sefiller'in 10 baskısının 3'ü juvenile;
     Sapiens'in grafik/gençlik uyarlamaları ana kitabı Tarih'ten ediyordu.
     Maliyet: kategorisiz baskısı olan GERÇEK çocuk kitabı / çizgi roman
     boş kalır — yanlış tür boş türden kötü (bilinçli). */
  function kategoriTopla(adaylar, kitapAd){
    const gorulen = {}, sonuc = [], uyanlar = [];
    /* v93 başlık süzgeci: kullanıcının kitap adı işaretsizse, başlığı uyarlama
       işaretli baskı hiç değerlendirilmez. Süzgeç sonrası uyan kalmazsa sonuç
       boş — uyarlama baskı dışında kaynak yoksa karar verecek veri yok. */
    const kitapIsaretli = baslikUyarlama(kitapAd);
    for(const v of adaylar){
      if(!baslikUyar(kitapAd, v.title)) continue;
      if(!kitapIsaretli && baslikUyarlama(v.title)) continue;
      uyanlar.push(v);
      for(const kat of (v.categories || [])){
        const anah = katla(kat);
        if(gorulen[anah]) continue;
        gorulen[anah] = 1;
        sonuc.push(kat);
      }
    }
    const hepsiUyarlama = uyanlar.length > 0 && uyanlar.every(v =>
      (v.categories || []).some(kat => UYARLAMA_RX.test(katla(kat))));
    return hepsiUyarlama ? sonuc
      : sonuc.filter(kat => !UYARLAMA_RX.test(katla(kat)));
  }
  /* Tek kitap için bulunanlar. v102 KAYNAK BÜTÜNLÜĞÜ:
     · KÜNYE (isbn, yayinevi, yil, sayfa) TEK cilt nesnesinden okunur — alanlar
       artık ayrı ayrı farklı yanıtlardan toplanamaz, karıştırma YAPISAL olarak
       imkânsız. Cilt reddedilirse künyenin TAMAMI boş kalır.
     · md.4 DİL ÖNCELİĞİ: kayıtta ISBN varsa künye YALNIZ `isbn:` sorgusundan
       (ya da 1000Kitap /isbn'den) gelir — başlık aramasına DÜŞMEZ. ISBN yoksa
       başlık adayı, kaydın mevcut künyesiyle ve diliyle DENETLENİR.
     · md.3 İSTİSNA (Kaan kararı): tür ve kapak künye değildir — tür çok cildin
       kategorilerinden havuzlanmaya, kapak `isbn:` sorgusundan gelmeye DEVAM
       eder. Bilerek.
     · Reddedilen her alan için gerekçe döner (md.5 "işaretle"); önizlemede
       görünür, hiçbir şey sessizce boş kalmaz.
     İstek bütçesi: ISBN'li kayıtta 1 (isbn:) + en çok 2 (tür/kapak için başlık);
     ISBN'siz kayıtta eskisi gibi ≤2. */
  /* v137 — KENDİ ISBN'İYLE KAPAK (baski.js "yanlış baskı kapağı" tazelemesi).
     Mevcut zincirin YALNIZ ISBN anahtarlı halkaları: Google Books `isbn:`
     sorgusu, sonra 1000Kitap /isbn. Başlık aramasına ve worker /ara yedeğine
     BİLEREK düşmez — onlar esere bakar, baskıya değil; amaç tam da başka
     baskının kapağından kurtulmak. Dönüş: { kapak, kaynak, agSorunu }.
     agSorunu: Google'a ulaşılamadı (yanıt "yok" değil "ölçülemedi"). */
  async function kapakIsbnIle(isbn){
    const t = String(isbn || '').replace(/[^0-9Xx]/g, '');
    if(!t) return { kapak: '', kaynak: '', agSorunu: false };
    let agSorunu = false;
    try{
      const kpk = kapakAdayBul(await gbSor('isbn:' + t));
      if(kpk) return { kapak: kpk, kaynak: 'Google Books', agSorunu: false };
    }catch(e){ agSorunu = true; }
    const wk = await workerIsbnSessiz(t);
    const c = wk ? ciltWorker(wk) : null;
    if(c && c.kapak && !plaseboKapak(c.kapak)) return { kapak: kapakTemizle(c.kapak), kaynak: '1000Kitap', agSorunu: false };
    return { kapak: '', kaynak: '', agSorunu };
  }
  const KUNYE = ['isbn', 'yayinevi', 'yil', 'sayfa'];
  async function kitapSorgula(k){
    const eksikler = ALANLAR.filter(a => alanBos(k, a));
    /* v74: kapak alanı DOLU görünse de OpenLibrary o ISBN'de kapak tutmuyorsa
       (?default=false → 404) kitap kapaksız sayılır ve tazelenir. */
    let kapakOlu = false;
    if(eksikler.indexOf('kapak') < 0 && await olKapakOluMu(k.kapak)){
      eksikler.push('kapak'); kapakOlu = true;
    }
    /* TEKDÜZE DÖNÜŞ: her yol {b, red} verir (eksik alan yokken de) — çağıran
       tek biçim görür,  her zaman güvenli. */
    if(!eksikler.length) return { b: null, red: [] };
    const sIsbn = sorguIsbn(k);
    const kunyeIster = KUNYE.some(a => eksikler.indexOf(a) >= 0);
    const kapakIster = eksikler.indexOf('kapak') >= 0;
    const red = [];

    /* ---------- 1) ISBN sorgusu: künyenin ÖNCELİKLİ kaynağı + kapak ---------- */
    let isbnAdaylar = null, kunye = null, kunyeIsbnli = false;
    /* v130: worker /isbn kitap başına EN ÇOK BİR KEZ sorulur. Künye ve tür
       AYNI kaydı okur — tür ayrı sorsaydı ISBN'li her kitapta istek İKİYE
       katlanırdı (g93'ün "kitap başına 1" sözleşmesi bunu kilitliyor). */
    let wkBellek;
    const wkAl = async () => {
      if(wkBellek === undefined) wkBellek = sIsbn ? await workerIsbnSessiz(sIsbn) : null;
      return wkBellek;
    };
    if(sIsbn && (kunyeIster || kapakIster)){
      /* Hata YUTULUR: bu yol bir EK yetenek, düşmesi başlık yolunu öldürmemeli
         (v74 dersi — Google bu uçta aralıklı 503 veriyor). */
      try{ isbnAdaylar = await gbSor('isbn:' + sIsbn); }
      catch(e){ isbnAdaylar = null; }
      await bekle(ARALIK_MS);
    }
    if(kunyeIster && sIsbn){
      if(isbnAdaylar && isbnAdaylar.length){ kunye = ciltGB(isbnAdaylar[0]); kunyeIsbnli = true; }
      else{
        const wk = await wkAl();                   // 1000Kitap: Türkçe baskılarda birebir
        if(wk){ kunye = ciltWorker(wk); kunyeIsbnli = true; }
      }
      if(!kunye) red.push('ISBN ile künye bulunamadı — başlık aramasına düşülmedi (baskı karışmasın)');
    }

    /* ---------- 1.5) TÜR LİSTESİ (v130) — GOOGLE'DAN ÖNCE ----------
       Sıra bilerek: tür listesi gelirse Google'a hiç gidilmeyebilir. İki
       gerekçe, ikisi de ölçülmüş:
       · BÜTÇE — yalnız türü eksik kayıtta eski akış kitap başına 1-2 Google
         isteği harcıyordu (45 kayıt = 90 isteğe kadar, günlük kota 1000);
         1000Kitap listesi geldiğinde o isteklerin hiçbiri gerekmiyor.
       · DAYANIKLILIK — Google bu uçta isteklerin %32'sine 503 veriyor (v128
         ölçümü) ve fırlayan istek kitabı KOMPLE düşürüyor. Tür sorgusu
         Google'ın arkasında dursaydı, Google düştüğünde 1000Kitap'a hiç
         sorulmadan tür boş kalırdı. */
    const turIster = eksikler.indexOf('tur') >= 0;
    let turListe = null, turAtlandi = false;
    if(turIster) turListe = await turListeSessiz(k, wkAl);

    /* ---------- 2) Başlık araması: künye (ISBN yokken), kapak ve —tür listesi
                     gelmediyse— tür için ---------- */
    const baslikIster = kapakIster || (kunyeIster && !sIsbn) || (turIster && !turListe && !!taksonomi);
    let adaylar1 = [], adaylar2 = null, aday = null;
    if(baslikIster){
      const dar = 'intitle:"' + k.ad + '"' + (k.yazar ? ' inauthor:"' + k.yazar + '"' : '');
      adaylar1 = await gbSor(dar);
      aday = adaylar1.find(v => baslikUyar(k.ad, v.title));
      if(!aday){
        await bekle(ARALIK_MS);
        adaylar2 = await gbSor('"' + k.ad + '" ' + (k.yazar || ''));
        aday = adaylar2.find(v => baslikUyar(k.ad, v.title));
      }
    }
    if(kunyeIster && !sIsbn){
      if(aday){
        const c = ciltGB(aday);
        const u = ciltUyumsuzlugu(k, c, false);
        if(u) red.push(u); else kunye = c;
      }else{
        red.push('başlığı uyan baskı bulunamadı');
      }
    }

    /* ---------- 3) TÜR (künye DEĞİL — çok cilt havuzu sürüyor) ----------
       v130 SIRA: 1000Kitap LİSTESİ → yoksa Google'ın tek değeri.
       TEK KAYNAK KURALI: liste geldiyse Google'ın türü o kitaba YAZILMAZ.
       İkisi birden gösterilseydi ekranda "seçilmemiş çipler" ile "otomatik
       yazılacak tür" yan yana durur, kullanıcı hangisinin uygulanacağını
       bilemezdi (v102'nin "künye TEK kaynaktan" ilkesinin tür karşılığı).
       TAKSONOMİ YOKSA GOOGLE YOLU HİÇ DENENMEZ ve bu ATLAMA SAYILIR:
       turCevir zaten taksonomisiz '' döndürüyordu, ama sessizce — kullanıcı
       "tür bulunamadı" ile "tür sorulamadı"yı ayırt edemiyordu (canlı kanıt:
       ölçüm sırasında 1000Kitap worker'ı 403'ledi, /turler düştü, toplu tarama
       diğer alanları doldurup türü sessizce atladı). Artık istek de harcanmaz. */
    let tur = '';
    if(turIster){
      if(!turListe){
        if(!taksonomi){
          turAtlandi = true;
        }else{
          tur = turCevir(kategoriTopla(adaylar1, k.ad)
            .concat(adaylar2 ? kategoriTopla(adaylar2, k.ad) : []));
          if(!tur && adaylar2 === null){
            await bekle(ARALIK_MS);
            adaylar2 = await gbSor('"' + k.ad + '" ' + (k.yazar || ''));
            tur = turCevir(kategoriTopla(adaylar2, k.ad));
          }
        }
      }
    }

    /* ---------- 4) Yazım: künye TEK cilttan, doğrulama kapılarıyla ---------- */
    const bulunan = {};
    if(tur) bulunan.tur = tur;
    /* __ önekli alanlar ALANLAR'da değildir → uygula()'nın alan döngüsüne
       girmez, kitaba yazılmaz. Liste yalnız önizlemede çip üretir. */
    if(turListe){ bulunan.__turListe = turListe.turler; bulunan.__turKapi = turListe.kapi; }
    if(kunye){
      if(eksikler.indexOf('isbn') >= 0 && kunye.isbn){
        const B = window.__barkod;
        const temiz = (B && B.isbnTemizle) ? B.isbnTemizle(kunye.isbn) : String(kunye.isbn);
        const g = isbnGecersiz(k, temiz, kunye.yayinevi);
        if(g) red.push(g); else bulunan.isbn = temiz;
      }
      if(eksikler.indexOf('yayinevi') >= 0 && kunye.yayinevi){
        const temiz = metinTemizle(kunye.yayinevi);
        const g = yayineviGecersiz(k, kunye, temiz);
        if(g) red.push(g); else bulunan.yayinevi = temiz;
      }
      if(eksikler.indexOf('sayfa') >= 0 && kunye.sayfa > 0) bulunan.sayfa = kunye.sayfa;
      if(eksikler.indexOf('yil') >= 0 && kunye.yil > 1400 && kunye.yil <= new Date().getFullYear() + 1)
        bulunan.yil = kunye.yil;
      if(KUNYE.some(a => bulunan[a] !== undefined)) bulunan.__kaynak = kunye.kaynak;
    }
    /* KAPAK (künye DEĞİL — Kaan istisnası): `isbn:` sonucu öncelikli, yoksa
       başlık-eşleşen aday. İkisi de yoksa alan BOŞ kalır, uydurma kapak yok. */
    if(kapakIster){
      let kpk = kapakAdayBul(isbnAdaylar)
        || (aday && aday.imageLinks && aday.imageLinks.thumbnail ? kapakTemizle(aday.imageLinks.thumbnail) : '')
        || (kunye && !kunyeIsbnli ? '' : (kunye && kunye.kapak) || '');
      /* v118: Google gorsel vermediyse worker yedegi (yazar kapili) */
      if(!kpk){
        const wkpk = await workerKapakSessiz(k);
        if(wkpk){ kpk = wkpk; red.push('kapak 1000Kitap/Goodreads kaynağından alındı'); }
      }
      if(kpk){ bulunan.kapak = kpk; if(kapakOlu) bulunan.__kapakOlu = true; }
    }
    /* Türü YALNIZ liste olarak bulunan kitap da önizlemeye GİRMELİ — yoksa
       seçim ekranı hiç çizilmez (bu sprintin 45 kaydının çoğu böyle). */
    const gercek = ALANLAR.some(a => bulunan[a] !== undefined) || bulunan.__turListe !== undefined;
    return { b: gercek ? bulunan : null, red: red, turAtlandi: turAtlandi };
  }

  /* ---------- OTOMATİK TÜR (v65): yeni eklenen kitaba kayıt anında ----------
     Zenginleştirme MEVCUT kitapları dolduruyordu; yeni eklenen kitapta tür yine
     boş kalıyor, kullanıcı elle seçmek zorunda kalıyordu. AYNI motor (turCevir +
     kategoriTopla + gbSor + canlı taksonomi) kayıt anında da çalışır — kod
     kopyası yok. SÖZLEŞME:
     · Kayıt GECİKMEZ: çağıran push+depoKaydet'ini yapar, kuyruk arkadan koşar;
       tür bulununca alan + k.g damgası güncellenir (senkron taşır).
     · Kitap başına EN FAZLA 1 Google isteği; ekleme akışının kendi yanıtındaki
       kategoriler eşlenirse 0 istek. Taksonomi (/turler) oturumda bir kez,
       tarama döngüsüyle ORTAK önbellek.
     · Kuyruk ARALIK_MS ile serileştirir (seri taramada kota nezaketi).
     · Tür bulunamazsa BOŞ kalır — uydurma yok; kullanıcı formdan girebilir.
     · Yazım anında alanBos YENİDEN denetlenir: arka plan yanıtı gelene kadar
       kullanıcı türü elle doldurduysa EZİLMEZ (v63 çift-katman dersinin dengi).
     · Kuyruk cihaz-belleğinde, kalıcı DEĞİL (karar): sayfa kapanırsa kalan
       işler düşer; kurtarma yolu zaten var — Ayarlar ▸ Zenginleştir aynı
       motorla boşları tarar. İkinci bir kalıcı kuyruk onun işini kopyalardı. */
  const otoKuyruk = [];
  const otoKuyrukta = new Set();
  let otoCalisiyor = false;
  let otoSonIstek = 0;   // son Google isteğinin zamanı — aralık KUYRUKTAN BAĞIMSIZ tutulur
  function otoTur(id, kategoriler){
    if(!id || otoKuyrukta.has(id)) return;
    otoKuyrukta.add(id);
    otoKuyruk.push({ id, kategoriler: (Array.isArray(kategoriler) && kategoriler.length)
      ? kategoriler : null });
    otoSur();
  }
  async function otoSur(){
    if(otoCalisiyor) return;
    otoCalisiyor = true;
    try{
      while(otoKuyruk.length){
        const is = otoKuyruk.shift();
        try{ await otoIsle(is); }
        catch(e){ /* ağ/kota hatası: tür boş kalır — sessiz, kayıt zaten tamam */ }
        otoKuyrukta.delete(is.id);
      }
    }finally{ otoCalisiyor = false; }
  }
  /* otoIsle dönüşü (v66): 'yazildi' | 'bulunamadi' | 'dolu' | 'red' |
     'taksonomi-yok'. Ağ/kota hatasını FIRLATIR — çağıran ayırt etsin: açılış
     taraması hata fırlayan kitaba "denendi" DAMGASI BASMAZ (hiç sorulamamış
     kitabı 90 gün bloklamak yanlış olurdu), tamamlanan sorguya (bulunan YA DA
     bulunamayan) basar. */
  async function otoIsle(is){
    const k = (veri.kitaplar || []).find(x => x.id === is.id);
    if(!k || !alanBos(k, 'tur')) return 'dolu';
    /* turRed: kullanıcı bu kitapta otomatik türü GERİ ALDI — kalıcı red
       (senkronlu union, kesfetGizli deseni). Otomatik yazım bir daha denemez —
       kullanıcı Ayarlar'daki defterden çıkarmadıkça (v91: redAktif). */
    if(redAktif(is.id)) return 'red';
    if(!taksonomi){
      try{ taksonomi = await window.__ara.turler(); }
      catch(e){ return 'taksonomi-yok'; }   // eşleme imkânsız — boş kalır, damga YOK
    }
    let tur = is.kategoriler ? turCevir(is.kategoriler) : '';
    if(!tur){
      /* Aralık kuyruk döngüsüne değil SON İSTEĞE bağlı: kuyruk boşalıp yeni
         kitapla yeniden başlasa da iki Google isteği arasında en az ARALIK_MS
         geçer. while: iki bekleyen aynı bayat damgadan uyanıp çifte istek
         atmasın (açılış taraması + ekleme kuyruğu eşzamanlı koşabilir). */
      let kalan;
      while((kalan = otoSonIstek + ARALIK_MS - Date.now()) > 0) await bekle(kalan);
      otoSonIstek = Date.now();
      // kitap başına TEK istek — gevşek 2. sorgu bilerek YOK (kota bütçesi)
      const adaylar = await gbSor('intitle:"' + k.ad + '"'
        + (k.yazar ? ' inauthor:"' + k.yazar + '"' : ''));
      tur = turCevir(kategoriTopla(adaylar, k.ad));
    }
    /* Sorgu TAMAMLANDI (ağ hatası fırlamadı) → "denendi" damgası: bulunamayan
       kitap her açılışta yeniden sorulup kotayı yakmasın (90 günlük defter). */
    denemeDamgala(is.id);
    /* await SONRASI taze arama (kapak.js dersi: senkron veri.kitaplar'ı yeni
       diziyle değiştirebilir, eski referansa yazmak ölü nesneye yazar). Yazım
       anında alanBos + turRed YENİDEN denetlenir: yanıt beklenirken kullanıcı
       türü elle doldurduysa ya da geri aldıysa arka plan onu EZMEZ. */
    const canli = (veri.kitaplar || []).find(x => x.id === is.id);
    if(tur && canli && alanBos(canli, 'tur') && !redAktif(is.id)){
      canli.tur = tur;
      canli.g = Date.now();   // kullanıcı-görünür alan değişti — damga (senkron taşır)
      /* Geri alma defteri: OTOMATİK yazılan her tür kaydedilir (hangi kitap,
         hangi tür, ne zaman) — elle girilen tür buraya asla girmez, çünkü
         elle dolu alan yukarıdaki alanBos kapısından zaten geçemez. */
      const atanan = atananOku();
      atanan[is.id] = { tur, t: Date.now() };
      atananYaz(atanan);
      if(typeof depoKaydet === 'function') depoKaydet();
      if(typeof hepsiniCiz === 'function') hepsiniCiz();
      durumTazele(); otoDurumTazele();
      return 'yazildi';
    }
    return tur ? 'dolu' : 'bulunamadi';
  }

  /* ---------- AÇILIŞ TARAMASI (v66): tür ARKA PLANDA kendiliğinden ----------
     Kullanıcı kararı: türü eksik kitap için elle "zenginleştir" koşturmak
     istemiyor — uygulama açılınca türü boş kitaplar sessizce, önizlemesiz
     doldurulur (yanlışın telafisi geri alma yüzeyi, aşağıda). SÖZLEŞME:
     · TETİK: açılıştan OTO_BASLANGIC_MS sonra kendiliğinden — açılışı
       geciktirmez (ilk boyama/etkileşim ağ işinden önce biter), ilerleme
       çubuğu dayatmaz; durum Ayarlar ▸ Katalog araçları kartında.
     · KOTA: oturum başına en çok OTO_OTURUM_SINIR kitap (60×≤1 istek =
       günlük 1000 kotasının ≤%6'sı; 650ms aralıkla ≈40 sn arka plan işi;
       242'lik kütüphane ~4 açılışta biter) — kalan sonraki açılışa.
     · DENENDİ DEFTERİ (cihaz-yerel kk_zg_oto_deneme_v1, SENKRONA GİRMEZ —
       karar): bulunamayan kitap da damgalanır, OTO_YENIDEN_MS (90 gün)
       geçmeden yeniden sorulmaz. Neden kitap alanı değil: sessiz arka plan
       işi kitap damgası (k.g) basamaz — 60 kitaba damga basmak çevrimdışı
       cihazın gerçek düzenlemelerini senkron birleşiminde ezebilirdi; salt
       "denedim" notu için ANLIK_SURUM artışı + tüm kütüphane yeniden
       damgalama göçü orantısız. Maliyeti: ikinci cihaz kendi defterini
       sıfırdan doldurur — ama bulunan türler senkronla yayıldığından onun
       gerçek yükü yalnız BULUNAMAYANLARDIR (kategorisiz kaynak, ~%40-50).
     · 90 GÜN gerekçesi: GB kayıtları zamanla zenginleşiyor (v64 ölçümü:
       kategoriler koşumdan koşuma değişken); çeyrek dönemde ~100 bulunamayan
       × ≤1 istek önemsiz, daha sık denemek kota israfı.
     · AĞ HATASI: art arda 3 hata → sessizce dur; hata fırlayan kitaba damga
       basılmadığı için sonraki açılış kaldığı yerden sürer.
     · turRed'li (geri alınmış) kitap HİÇ aday olmaz. */
  const OTO_DENEME_ANAHTAR = 'kk_zg_oto_deneme_v1';
  const OTO_ATANAN_ANAHTAR = 'kk_zg_oto_atanan_v1';
  const OTO_YENIDEN_MS = 90 * 24 * 3600 * 1000;
  const OTO_OTURUM_SINIR = 60;
  const OTO_BASLANGIC_MS = 1500;
  function defterOku(anahtar){
    try{ return JSON.parse(localStorage.getItem(anahtar)) || {}; }
    catch(e){ return {}; }
  }
  function defterYaz(anahtar, d){
    try{ localStorage.setItem(anahtar, JSON.stringify(d)); }catch(e){ window._iz && window._iz('zenginDefterYaz', e); }
  }
  function denemeDamgala(id){
    const d = defterOku(OTO_DENEME_ANAHTAR);
    d[id] = Date.now();
    defterYaz(OTO_DENEME_ANAHTAR, d);
  }
  function atananOku(){ return defterOku(OTO_ATANAN_ANAHTAR); }
  function atananYaz(d){ defterYaz(OTO_ATANAN_ANAHTAR, d); }
  /* Geçerli "otomatik atanan" kayıtları: kitap duruyor VE tür hâlâ otomatik
     yazılanla aynı. Kullanıcı türü elle DEĞİŞTİRDİYSE kayıt düşer — geri alma
     listesi kullanıcının düzeltmesini asla geri çeviremez. */
  function atananGecerli(){
    const atanan = atananOku();
    const sonuc = [];
    let temizlendi = false;
    for(const [id, kayit] of Object.entries(atanan)){
      const k = (veri.kitaplar || []).find(x => x.id === id);
      if(k && kayit && k.tur === kayit.tur) sonuc.push({ id, kitap: k, kayit });
      else { delete atanan[id]; temizlendi = true; }
    }
    if(temizlendi) atananYaz(atanan);
    return sonuc;
  }
  let otoOturum = { durum: 'bekliyor', bakilan: 0, bulunan: 0 };
  let otoTaraKostu = false;
  function otoAdaylar(){
    const deneme = defterOku(OTO_DENEME_ANAHTAR);
    const simdi = Date.now();
    return (veri.kitaplar || []).filter(k => alanBos(k, 'tur')
      && !redAktif(k.id)
      && !(deneme[k.id] && (simdi - deneme[k.id]) < OTO_YENIDEN_MS));
  }
  async function otoTara(){
    if(otoTaraKostu || calisiyor) return;   // oturumda bir kez; elle tarama açıksa ona bırak
    otoTaraKostu = true;
    /* window.__KK_OTO_SINIR: test kancası (oturum sınırını 60 kitap tohumlamadan
       sınayabilmek için) — üründe tanımsız, varsayılan sabit geçerli. */
    const sinir = (typeof window.__KK_OTO_SINIR === 'number')
      ? window.__KK_OTO_SINIR : OTO_OTURUM_SINIR;
    const adaylar = otoAdaylar().slice(0, sinir);
    if(!adaylar.length){ otoOturum.durum = 'bitti'; otoDurumTazele(); return; }
    otoOturum.durum = 'araniyor';
    otoDurumTazele();
    let ardArdaHata = 0;
    for(const k of adaylar){
      if(calisiyor) break;   // kullanıcı elle taramayı açtı — arka plan çekilir
      let sonuc;
      try{ sonuc = await otoIsle({ id: k.id, kategoriler: null }); }
      catch(e){
        /* ağ/kota hatası: damga BASILMADI (otoIsle sözleşmesi) — bu kitap
           sonraki açılışta yeniden denenir; art arda 3 hata = kaynak düşmüş,
           sessizce dur. */
        if(++ardArdaHata >= 3){ otoOturum.durum = 'ag-yok'; otoDurumTazele(); return; }
        continue;
      }
      ardArdaHata = 0;
      if(sonuc === 'taksonomi-yok'){ otoOturum.durum = 'ag-yok'; otoDurumTazele(); return; }
      otoOturum.bakilan++;
      if(sonuc === 'yazildi') otoOturum.bulunan++;
      otoDurumTazele();
    }
    otoOturum.durum = 'bitti';
    otoDurumTazele();
  }
  /* Etkin red (v91): union'dan kayıt SİLMEK öbür cihazdan dirilirdi
     (kesfetGizliGeri dersi) — defterden çıkarma ayrı öz-damgalı haritada
     (veri.turRedGeri, senkronlu union) yaşar. Red ancak damgası geri alma
     damgasından YENİYSE hüküm sürer; yeniden "geri al" denirse yeni red
     damgası geri damgayı geçer, silme gerekmez. */
  function redAktif(id){
    const r = (veri.turRed || {})[id];
    return !!(r && r > (((veri.turRedGeri || {})[id]) || 0));
  }
  /* Geri alma: tür temizlenir (kullanıcı eylemi — damga meşru) + kalıcı red.
     Red SENKRONLU (veri.turRed union, kesfetGizli emsali) — cihaz-yerel kalsa
     öbür cihazın açılış taraması aynı yanlış türü yeniden yazar, senkron da
     bu cihaza geri taşırdı. Union kitap damgasına dokunmaz, ANLIK_SURUM
     artışı istemez (hedefSayfa/kesfetGizli emsali, aynı kabul edilen risk). */
  function otoGeriAl(id){
    const atanan = atananOku();
    const kayit = atanan[id];
    if(!kayit) return false;
    veri.turRed = veri.turRed || {};
    veri.turRed[id] = Date.now();
    const k = (veri.kitaplar || []).find(x => x.id === id);
    if(k && k.tur === kayit.tur){ k.tur = ''; k.g = Date.now(); }
    delete atanan[id];
    atananYaz(atanan);
    return true;
  }
  function otoGeriAlTek(id){
    if(!otoGeriAl(id)) return;
    if(typeof depoKaydet === 'function') depoKaydet();
    if(typeof hepsiniCiz === 'function') hepsiniCiz();
    durumTazele(); otoDurumTazele(); otoListeCiz();
    bildir('Tür geri alındı — bu kitaba bir daha otomatik tür yazılmaz. Ayarlar’dan geri alabilirsin.');
  }
  function otoGeriAlTum(){
    const ids = atananGecerli().map(g => g.id);
    if(!ids.length) return;
    ids.forEach(otoGeriAl);
    if(typeof depoKaydet === 'function') depoKaydet();
    if(typeof hepsiniCiz === 'function') hepsiniCiz();
    durumTazele(); otoDurumTazele(); otoListeCiz();
    bildir(ids.length + ' kitabın türü geri alındı — Ayarlar’dan geri alabilirsin');
  }
  /* ---------- Geri alma DEFTERİ (v91): red kalıcıydı, dönüş yolu yoktu ----------
     Yanlışlıkla ✕ / "Tümünü geri al" basılan kitap otomatik türden kalıcı
     mahrum kalıyordu (fiilen yaşandı). "Tekrar dene" kitabı defterden çıkarır:
     turRedGeri damgası basılır (senkronlu — silme union'dan dirilirdi) ve
     yerel deneme damgası düşürülür ki sonraki açılış taraması 90 gün
     beklemeden yeniden sorsun. Tür KENDİLİĞİNDEN DOLMAZ — kitap yalnız
     sonraki taramada yeniden aday olur; arayüz bunu açıkça söyler. */
  function redListesi(){
    return Object.entries(veri.turRed || {})
      .filter(([id]) => redAktif(id))
      .map(([id, t]) => ({ id, t, kitap: (veri.kitaplar || []).find(x => x.id === id) }))
      .filter(g => g.kitap)   // silinmiş kitabın kaydı görünmez (denenecek şey yok)
      .sort((a, b) => (b.t || 0) - (a.t || 0));
  }
  function redCikar(id){
    if(!redAktif(id)) return false;
    veri.turRedGeri = veri.turRedGeri || {};
    veri.turRedGeri[id] = Date.now();
    const d = defterOku(OTO_DENEME_ANAHTAR);
    if(d[id]){ delete d[id]; defterYaz(OTO_DENEME_ANAHTAR, d); }
    return true;
  }
  function redCikarTek(id){
    if(!redCikar(id)) return;
    if(typeof depoKaydet === 'function') depoKaydet();
    durumTazele(); otoDurumTazele(); redListeCiz();
    bildir('Defterden çıkarıldı — türü boşsa sonraki taramada yeniden denenir');
  }
  function redTemizle(){
    const liste = redListesi();
    if(!liste.length) return;
    if(!confirm(liste.length + ' kitap defterden çıkarılsın mı? Türleri kendiliğinden dolmaz — '
      + 'türü boş olanlar sonraki taramada yeniden denenir.')) return;
    liste.forEach(g => redCikar(g.id));
    if(typeof depoKaydet === 'function') depoKaydet();
    durumTazele(); otoDurumTazele(); redListeCiz();
    bildir(liste.length + ' kitap defterden çıkarıldı');
  }
  function redListeCiz(){
    const g = document.getElementById('zgRedOrtuGovde');
    if(!g) return;
    const liste = redListesi();
    if(!liste.length){
      g.innerHTML = '<div class="zg-satir">Defter boş — geri alınmış kitap yok.</div>' +
        '<div class="form-alt"><button class="btn btn-cerceve" data-act="zg-kapat" data-ortu="zgRedOrtu" style="flex:1">Kapat</button></div>';
      return;
    }
    g.innerHTML =
      '<p class="zg-not">Bu kitapların otomatik türünü geri almıştın; bir daha otomatik tür yazılmıyor. '
      + '"Tekrar dene" kitabı defterden çıkarır: türü KENDİLİĞİNDEN DOLMAZ, '
      + 'türü boşsa bir sonraki taramada yeniden aday olur.</p>'
      + '<div class="zg-onizle-liste">' + liste.map(({ id, kitap }) =>
        '<div class="zg-onizle-satir"><div class="zg-onizle-ic">'
        + '<span class="zg-onizle-ad">' + esc(kitap.ad) + '</span>'
        + (kitap.tur ? '<span class="zg-onizle-alan">Türü şu an dolu: ' + esc(turGoster(kitap.tur)) + '</span>' : '')
        + '</div>'
        + '<button class="btn btn-cerceve" data-act="zg-red-dene" data-kid="' + escAttr(id) + '" '
        + 'style="flex:0 0 auto">Tekrar dene</button></div>').join('') + '</div>'
      + '<div class="form-alt">'
      + '<button class="btn btn-cerceve" data-act="zg-red-temizle" style="flex:1">Defteri temizle</button>'
      + '<button class="btn btn-cerceve" data-act="zg-kapat" data-ortu="zgRedOrtu" style="flex:1">Kapat</button></div>';
  }

  /* ---------- Otomatik tür kartı (Ayarlar ▸ Katalog araçları) ---------- */
  function otoKartEkle(){
    const yuva = document.getElementById('ayYuvaKatalog');
    if(!yuva || document.getElementById('zgOtoKart')) return;
    const kart = document.createElement('div');
    kart.className = 'ay-blok'; kart.id = 'zgOtoKart';
    kart.innerHTML = '<h3 class="ay-baslik">Otomatik tür</h3>'
      + '<p class="ay-not">Türü boş kitapların türü, uygulama açıkken arka planda sessizce aranır '
      + 've bulunursa doğrudan yazılır (1000Kitap düzenine eşlenemeyen boş kalır). '
      + 'Yanlış bulunanı aşağıdan geri alabilirsin — geri aldığın kitaba, defterden çıkarmadıkça '
      + 'bir daha otomatik tür yazılmaz.</p>'
      + '<div class="zg-depo-satir" id="zgOtoDurum">—</div>'
      + '<div class="ay-eylem"><button class="btn btn-cerceve" data-act="zg-oto-liste">'
      + 'Otomatik atanan türler (<span id="zgOtoSayi">0</span>)</button></div>'
      /* v91: defter yolu — defter BOŞKEN hiç görünmez (otoDurumTazele yönetir).
         hidden özniteliği DEĞİL inline display: .ay-eylem'in display:flex kuralı
         [hidden] UA kuralını eziyor (g88 canlı kanıtı). */
      + '<div class="ay-eylem" id="zgRedYol" style="display:none"><button class="btn btn-cerceve" data-act="zg-red-liste">'
      + 'Geri alınanlar (<span id="zgRedSayi">0</span>)</button></div>';
    yuva.appendChild(kart);
    otoDurumTazele();
  }
  function otoDurumTazele(){
    const sayi = document.getElementById('zgOtoSayi');
    if(sayi) sayi.textContent = String(atananGecerli().length);
    /* v91: defter yolu yalnız defter doluyken görünür */
    const redYol = document.getElementById('zgRedYol');
    if(redYol){
      const n = redListesi().length;
      redYol.style.display = n ? '' : 'none';
      const rs = document.getElementById('zgRedSayi');
      if(rs) rs.textContent = String(n);
    }
    const el = document.getElementById('zgOtoDurum');
    if(!el) return;
    const kalanN = otoAdaylar().length;
    el.textContent = otoOturum.durum === 'araniyor'
      ? kalanN + ' kitapta tür aranıyor… (bu oturumda ' + otoOturum.bakilan + ' bakıldı, '
        + otoOturum.bulunan + ' bulundu)'
      : otoOturum.durum === 'ag-yok'
        ? 'Kaynağa ulaşılamadı — sonraki açılışta kaldığı yerden sürer.'
        : otoOturum.durum === 'bitti'
          ? (otoOturum.bakilan
            ? 'Bu oturumda ' + otoOturum.bakilan + ' kitaba bakıldı, ' + otoOturum.bulunan
              + ' tür bulundu.' + (kalanN ? ' Sırada ' + kalanN + ' kitap — sonraki açılışta.' : '')
            : (kalanN ? kalanN + ' kitap sırada — sonraki açılışta.' : 'Türü boş kitap kalmadı.'))
          : (kalanN ? kalanN + ' kitapta tür aranacak.' : 'Türü boş kitap yok.');
  }
  function otoListeCiz(){
    const g = document.getElementById('zgOtoOrtuGovde');
    if(!g) return;
    const liste = atananGecerli().sort((a, b) => (b.kayit.t || 0) - (a.kayit.t || 0));
    if(!liste.length){
      g.innerHTML = '<div class="zg-satir">Otomatik atanmış tür yok.</div>' +
        '<div class="form-alt"><button class="btn btn-cerceve" data-act="zg-kapat" data-ortu="zgOtoOrtu" style="flex:1">Kapat</button></div>';
      return;
    }
    g.innerHTML =
      '<p class="zg-not">Bu türleri uygulama kendisi yazdı. Geri aldığın kitabın türü boşalır ve '
      + 'o kitaba bir daha otomatik tür yazılmaz; elle her zaman girebilirsin. '
      + 'Yanlışlıkla geri alırsan Ayarlar ▸ Otomatik tür ▸ "Geri alınanlar"dan çıkarabilirsin.</p>'
      + '<div class="zg-onizle-liste">' + liste.map(({ id, kitap, kayit }) =>
        '<div class="zg-onizle-satir"><div class="zg-onizle-ic">'
        + '<span class="zg-onizle-ad">' + esc(kitap.ad) + '</span>'
        + '<span class="zg-onizle-alan">Tür: ' + esc(turGoster(kayit.tur)) + '</span></div>'
        + '<button class="zg-cikar" data-act="zg-oto-geri" data-kid="' + escAttr(id) + '" '
        + 'aria-label="Bu kitabın türünü geri al">✕</button></div>').join('') + '</div>'
      + '<div class="form-alt">'
      + '<button class="btn btn-cerceve" data-act="zg-oto-geri-tum" style="flex:1">Tümünü geri al</button>'
      + '<button class="btn btn-cerceve" data-act="zg-kapat" data-ortu="zgOtoOrtu" style="flex:1">Kapat</button></div>';
  }

  /* ---------- TÜR LİSTESİ İÇE AKTARIMI (v67) ----------
     Elle hazırlanmış {surum, tur:[{ad,yazar,tur}]} dosyası YALNIZ tür alanına
     dokunur — "yedekten geri yükleme" son değişiklikleri (puan, yeni kitap,
     otomatik dolan tür) ezerdi, bu yol ezmez. SÖZLEŞME:
     · Eşleme ad+yazar, TR-katlamalı (katla) — "KRAL OIDIPUS" = "Kral Oidipus".
     · TAKSONOMİ KAPISI: dosyadaki tür canlı /turler'de yoksa kayıt ATLANIR ve
       raporlanır; yazılan değer her zaman taksonominin KENDİ adıdır.
       ÇEVRİMDIŞI KARARI: taksonomi doğrulanamıyorsa içe aktarım HİÇ BAŞLAMAZ
       (dürüst mesaj, sıfır yazım). Gerekçe: kapısız 242 değer tek seferde tüm
       kütüphaneyi kirletebilir; "uydurma tür imkânsız" (v63'ten beri değişmez)
       tek istisnayla delinmez; içe aktarım bilinçli, tekrarlanabilir bir iş —
       internet varken yeniden denenir. Kapıyı "uyarıyla geç" yapmak, yazım
       hatalı bir dosyayı sessizce kalıcılaştırırdı.
     · Dolu tür dosyadaki değerle DEĞİŞİR (elle liste otomatik tahminden
       güvenilir — kullanıcı kararı) ama önizlemede AYRI sayılır/listelenir.
     · ÖNİZLEME ZORUNLU: özet + ayrıntı listeleri + onay; onaysız tek bayt yok.
     · Yazım k.g damgası basar (kullanıcı eylemi, senkron taşır) ve kitabı
       denendi defterine işler (otomatik tarama yeniden sormasın). Otomatik-
       atanan defterine BİLEREK dokunulmaz: elle yüklenen tür "otomatik" değil;
       üzerine yazılan eski otomatik kayıt atananGecerli'de kendiliğinden düşer,
       "geri al" elle yükleneni asla silemez. */
  /* ---------- alan içe aktarım borusu (v73: cfg-parametreli) ----------
     v67/v70 tür borusu ALAN-PARAMETRELİ genelleştirildi (KARAR): adTr için
     ikinci bir boru kopyalamak yerine alan-özel ~25 nokta cfg nesnesine
     taşındı. Tür cfg'sindeki TÜM id/act/metinler eski değerlerle BİREBİR —
     g56/g59/g60 seçici ve metin kilitleri bozulmadan. Plan TEKİL (icePlan):
     aynı anda tek akış; iceOku başka akışın açık ortusunu kapatır (paylaşılan
     uygula düğmesinin yanlış plana yazma riski sıfırlanır).
     v80: ÜÇÜNCÜ tip ÖZET (M3) için cfg'ye iki OPSİYONEL kanca eklendi —
     oku(k) (varsayılan k[cfg.anahtar]) ve yazHam(k, deger) (varsayılan senkron
     k[anahtar]=deger + k.g damgası). Kancasız cfg'lerde (tur/adTr) davranış
     BİREBİR eski. Özet metni kitapta değil IndexedDB'de yaşadığından oku
     window.__ozet.oku'ya gider; yazım ise iceUygula'nın AYRI async dalında
     (iceUygulaOzet) __ozet.kaydetHam ile parçalı koşar — yazHam'a girmez. */
  const ICE_TUR = {
    anahtar: 'tur', kaynakAnahtar: 'tur', taksonomiKapisi: true,
    ortuId: 'zgTurIceOrtu', ortuBaslik: 'Tür listesi yükle',
    hazirYol: 'veri/turler-yerlesik.json',
    /* deneme damgası YALNIZ tür: açılış TUR taraması dolan kitabı yeniden
       sormasın. adTr'de damga basılmaz — basılsaydı türü hâlâ boş kitabın
       gelecekteki tur taramasını 90 gün bastırırdı (çapraz-alan yan etki). */
    denemeDamgala: true,
    sonTazele(){ durumTazele(); otoDurumTazele(); },
    act: { uygula: 'zg-tur-uygula', vazgec: 'zg-tur-vazgec' },
    metin: {
      bicimYok: 'Bu dosyada tür listesi yok — beklenen biçim: { "tur": [ {ad, yazar, tur} ] }',
      dolacak: ' kitapta boş tür dolacak',
      degisecek: ' kitapta mevcut tür DEĞİŞECEK',
      yalnizNot: 'Yalnız TÜR alanı yazılır; puan, sayfa, durum, not gibi hiçbir başka alana ' +
        'dokunulmaz. Onaylamadan hiçbir şey yazılmaz.',
      degisecekBaslik: 'Mevcut türü değişecekler',
      yazDugme: n => 'Türleri yaz (' + n + ')',
      toastYazildi: n => n + ' kitabın türü dosyadan yazıldı'
    }
  };
  const ICE_ADTR = {
    anahtar: 'adTr', kaynakAnahtar: 'adTr', taksonomiKapisi: false,
    ortuId: 'zgAdTrOrtu', ortuBaslik: 'Türkçe ad listesi',
    // KARAR: adTr için dosya seçici yok — tek giriş yerleşik liste
    hazirYol: 'veri/turkce-adlar-yerlesik.json',
    denemeDamgala: false,
    sonTazele(){ durumTazele(); },
    act: { uygula: 'zg-adtr-uygula', vazgec: 'zg-adtr-vazgec' },
    metin: {
      bicimYok: 'Bu dosyada Türkçe ad listesi yok — beklenen biçim: { "adTr": [ {ad, yazar, adTr} ] }',
      dolacak: ' kitapta boş Türkçe ad dolacak',
      degisecek: ' kitapta mevcut Türkçe ad DEĞİŞECEK',
      yalnizNot: 'Yalnız TÜRKÇE AD alanı yazılır; kitabın adı, türü, puanı, notları — hiçbir başka ' +
        'alana dokunulmaz. Onaylamadan hiçbir şey yazılmaz.',
      degisecekBaslik: 'Mevcut Türkçe adı değişecekler',
      yazDugme: n => 'Türkçe adları yaz (' + n + ')',
      toastYazildi: n => n + ' kitabın Türkçe adı dosyadan yazıldı'
    }
  };
  /* v80 M3: ÖZET DOSYASI — üçüncü içe aktarım tipi. hazirYol BİLİNÇLİ yok:
     ~2 MB kişisel veri repoya gömülmez, tek giriş dosya seçici. Metin kitapta
     değil IndexedDB'de (window.__ozet) — oku kancası oradan okur; yazım
     iceUygulaOzet'te kaydetHam ile (depoKaydet döngü SONUNDA tek sefer).
     kisalt: önizlemede eski→yeni özet metinleri 60 karakterde kırpılır —
     uzun metinler listeyi şişirmesin (tur/adTr'de bayrak yok, davranış aynı). */
  const ICE_OZET = {
    anahtar: 'ozet', kaynakAnahtar: 'ozet', taksonomiKapisi: false,
    ortuId: 'zgOzetIceOrtu', ortuBaslik: 'Özet dosyası yükle',
    denemeDamgala: false,
    kisalt: true,
    /* v81: ontoAnahtar — AYNI dosyadaki isteğe bağlı ikinci alan (ontoloji).
       TEK dosya, TEK onay: kullanıcı iki kez dosya seçmez; önizleme özet ve
       ontoloji sayılarını AYRI gösterir. Alanı olmayan kayıt o kitabın mevcut
       ontolojisine DOKUNMAZ. tur/adTr cfg'lerinde bayrak yok — boru birebir. */
    ontoAnahtar: 'ontoloji',
    /* Sprint Q: esnek eşleştirme (id → normalize anahtar → aday) ve kayıt
       başına isteğe bağlı kaynak/durum/dogrulama alanları (k/s/d). tur/adTr
       cfg'lerinde bayrak yok → boru bayt bayt eski. */
    esnekEsleme: true,
    kaynakAlanlari: true,
    hazirla(){ return window.__ozet.hazirBekle(); },
    oku: k => window.__ozet.oku(k.id),
    sonTazele(){ durumTazele(); },
    act: { uygula: 'zg-ozet-uygula', vazgec: 'zg-ozet-vazgec' },
    metin: {
      bicimYok: 'Bu dosyada özet listesi yok — beklenen biçim: ' +
        '{ "ozet": [ {ad, yazar, ozet, ontoloji} ] } (ontoloji isteğe bağlı)',
      dolacak: ' kitapta boş özet dolacak',
      degisecek: ' kitapta mevcut özet DEĞİŞECEK',
      yalnizNot: 'Yalnız ÖZET ve ONTOLOJİ alanları yazılır; puan, notlar, durum — hiçbir başka ' +
        'alana dokunulmaz. Onaylamadan hiçbir şey yazılmaz.',
      degisecekBaslik: 'Mevcut özeti değişecekler',
      yazDugme: n => 'Özetleri yaz (' + n + ')'
      /* toastYazildi yok (v81): özet borusunun toast'ı iceUygulaOzet'te
         iki-sayılı kurulur (özet + ontoloji ayrı söylenir) */
    }
  };
  /* v98/v99: NOT DOSYASI — dördüncü içe aktarım tipi. Özet borusuyla AYNI KALIP
     (dosya seçici → ad+yazar katla eşleme → önizleme → onay → yazım) ama
     planlayıcısı AYRI (iceNotOku/iceNotOnizleCiz/iceNotUygula): boru kitap
     başına TEK değer şemalı (dolacak/değişecek; dosyada çift kayıt → ilk
     kazanır), not dosyası ise kitap başına ÇOK satır taşır. iceOku/iceOnizleCiz'e
     dal eklemek yerine kopya yol: ozetDosyaKur kararının aynısı (tur/adTr/özet
     yolları g56/g59/g79 ile kilitli). Tekil icePlan + iceUygula/iceVazgec ORTAK.
     v99 — KİTAP BAZINDA YENİLEME, yalnız içe aktarımdan gelen notlar için:
     kullanıcı dosyayı zaman zaman yeniden üretir (metin düzelir, satır eklenir);
     salt-ekleme her yüklemede eski+yeni sürümü yan yana biriktiriyordu. Ama aynı
     dizide kullanıcının ELLE girdiği, paylaşımdan ve Goodreads'ten gelen notlar
     da durur — körlemesine "kitabın notlarını sil" onun malzemesini yok ederdi.
     ÇÖZÜM: içe aktarımla yazılan her nota kaynak işareti (kayn:'dosya';
     kitapNormalize taşır, yalnız işaret varken yazılır → işaretsiz kayıtların
     parmak izi değişmez). İşaretsiz notlara ve dosyada geçmeyen kitaplara HİÇ
     dokunulmaz.
     v129 — İÇERİKLE EŞLEŞME (ölçüldü: v99 dosyada GEÇEN kitabın işaretli
     notlarının HEPSİNİ metin aynı olsa bile silip yeni id ile yeniden yaratıyordu.
     299 not × her yükleme: yıldız, fikir etiketi, tekrar ilerlemesi ve tarih
     kayboluyor; her yüklemede +299 mezar taşı (silinenNotlar) birikiyor — hiçbir
     yol düşürmüyordu, yedek ve senkron gövdesine giriyordu). Artık kitap başına:
     · dosya satırı mevcut işaretli notla katla(metin) düzeyinde eşleşiyorsa not
       OLDUĞU GİBİ kalır (id, favori, fikir, tekrar*, tarih; ng ve k.g dokunulmaz,
       mezar yazılmaz) — tip ya da ham metin (büyük harf, noktalama) farklıysa
       YERİNDE güncellenir (aynı id, ng damgası; iceNotGuncelle);
     · dosyadan ÇIKAN işaretli not kaldırılır (mezar taşı, not-sil yolunun aynısı);
     · dosyaya GİREN satır işaretli yazılır;
     · 1↔1 kuralı: kitapta tam olarak BİR işaretli not çıkıp BİR yeni satır
       geliyorsa bu bir düzeltmedir — sil+ekle değil YERİNDE güncelleme (id ve
       üst-veri korunur, mezar yok). Birden çok çıkan/giren → belirsiz, sil+ekle.
     Hiçbir şey değişmiyorsa Uygula düğmesi bile kurulmaz: aynı dosyayı on kez
     yüklemek sıfır yazım, sıfır mezar demektir.
     Önizleme beş sayı: yazılacak / yerinde güncellenecek / kaldırılacak / zaten
     güncel / elle korunacak; kitap kitap; SİLME içeriyorsa açıkça söyler.
     KURALLAR: tip yalnız 'not' | 'alinti' (katla ile; başkası → atlanır, sayılır)
     · ad/metin boş → eksik alanlı · eşleşmeyen satır yazılmaz, listelenir ·
     dosya içi tekrar ve elle girilmiş notla aynı metin (katla) → "zaten vardı"
     (yeniden yazılmaz) · yeni kayıt şeması detay not-ekle yoluyla birebir:
     {id: uid(), tip, metin, tarih: bugun(), sayfa: null, ng: Date.now()} + kayn.
     Plan not NESNESİ değil not İD'Sİ taşır: senkron `veri.kitaplar`ı yeni
     diziyle değiştirebilir, erken referans ölü nesneye yazar (kapak.js dersi). */
  const ICE_NOT_KAYN = 'dosya';
  /* TEK tanım: silme yalnız bu işaretin doğru olduğu notlarda ve yalnız
     iceNotUygula içinde (g94 kaynak kilidi bu iki gerçeği kilitler). */
  function iceNotIsareti(n){ return !!(n && n.kayn === ICE_NOT_KAYN); }
  /* Yerinde güncelleme — zengin.js'te bir notun metnine/tipine yazan TEK yer;
     işaretsiz nota ASLA yazmaz (kapı ilk satırda, g94 kilidi). Üst-veri (favori,
     fikir, tekrar*, tarih, sayfa) olduğu gibi kalır; ng senkron LWW için. */
  function iceNotGuncelle(n, y){
    if(!iceNotIsareti(n)) return false;
    n.tip = y.tip; n.metin = y.metin; n.ng = Date.now();
    return true;
  }
  const ICE_NOT = {
    anahtar: 'notlar', kaynakAnahtar: 'not',
    esnekEsleme: true,   // Sprint Q: özet borusuyla aynı üç kademeli eşleşme
    ortuId: 'zgNotIceOrtu', ortuBaslik: 'Not dosyası yükle',
    sonTazele(){ durumTazele(); },
    act: { uygula: 'zg-not-uygula', vazgec: 'zg-not-vazgec' },
    metin: {
      bicimYok: 'Bu dosyada not listesi yok — beklenen biçim: { "surum": 1, "not": [ {ad, yazar, metin, tip} ] }',
      /* plana göre dürüst: silme varsa kaç not olduğuyla söyler, yoksa "içermiyor" der */
      yalnizNot: sil => (sil
          ? 'Bu işlem SİLME içerir: dosyada geçen kitapların daha önce bu yoldan gelen (dosya işaretli) ' +
            'ama dosyadan ÇIKMIŞ ' + sil + ' notu kaldırılır. '
          : 'Bu işlem silme içermiyor. ') +
        'Dosyada aynen duran notlara dokunulmaz (yıldız, fikir etiketi, tekrar durumu korunur); metni değişen ' +
        'tek not yerinde güncellenir. Elle girdiğin, paylaşımdan ya da Goodreads\'ten gelen not ve alıntılara ' +
        'dokunulmaz; dosyada geçmeyen kitaplara dokunulmaz. Onaylamadan hiçbir şey yazılmaz' + (sil ? ', silinmez.' : '.'),
      yazDugme: (n, m, g) => {
        const p = [];
        if(n) p.push(n + ' yaz'); if(g) p.push(g + ' güncelle'); if(m) p.push(m + ' sil');
        return 'Uygula (' + p.join(', ') + ')';
      },
      toastYazildi: (n, m, kitap, g, a) => {
        const p = [];
        if(n) p.push(n + ' not dosyadan yazıldı'); if(g) p.push(g + ' not yerinde güncellendi');
        if(m) p.push(m + ' eski içe aktarım notu kaldırıldı'); if(a) p.push(a + ' not zaten günceldi');
        return p.join(', ') + ' (' + kitap + ' kitap)';
      }
    }
  };
  const NOT_TIPLERI = { not: 'not', alinti: 'alinti' };
  let icePlan = null;   // tekil: uygula/vazgec daima SON okunan plana işler

  /* ========== Sprint Q (v131) — ESNEK EŞLEŞTİRME (özet + not boruları) ==========
     SIRA: (1) kayıtta "id" varsa ve kütüphanede o id yaşıyorsa → kitap id'si;
     (2) normalize anahtar esAnahtar(ad)|esAnahtar(yazar) (çekirdek: TR
     küçültme + aksan düşürme + tire/nokta/kesme/boşluk atma) → birebir;
     (3) ADAY: esAnahtar(ad) kütüphanede TEK kitapla eşleşiyor VE yazar
     translitere-toleranslı benzer (yazarBenzer: "Alexander Pushkin" ≈
     "Alexandr Puškin") ya da dosyada yazar boş → aday. Aday OTOMATİK
     UYGULANMAZ: önizlemede onay kutusu, varsayılan İŞARETSİZ ("onay bekliyor"
     sözleşmesi); Uygula yalnız işaretlileri yazar. Aynı adı taşıyan birden çok
     kitap → aday YOK (yanlış-pozitif kapısı: hangisi olduğu bilinemez).
     tur/adTr boruları cfg.esnekEsleme taşımadığı için eski katla eşlemesinde
     kalır (g56/g59 kilitleri). ÖLÇÜM (23 Eylül 2026 özet içe aktarımı): 16
     kayıt eşleşmedi ve kullanıcıya hiçbir şey söylenmedi — 15 Puşkin (yazar
     yazımı: sh/š) + 1 Sartre (tire). Yeni eşlemeyle 1'i birebir (tire),
     15'i aday. */
  function kitapDizini(esnek){
    const anah = esnek ? esAnahtar : katla;
    const d = { esnek, anah, idler: new Map(), tam: new Map(), ad: new Map() };
    (veri.kitaplar || []).forEach(k => {
      if(!k) return;
      d.idler.set(String(k.id), k);
      const t = anah(k.ad) + '|' + anah(k.yazar || '');
      if(!d.tam.has(t)) d.tam.set(t, []);
      d.tam.get(t).push(k);
      if(esnek){
        const a = anah(k.ad);
        if(!d.ad.has(a)) d.ad.set(a, []);
        d.ad.get(a).push(k);
      }
    });
    return d;
  }
  /* Dönüş: { kitaplar: [k…] | null, tur: 'id' | 'tam' | 'aday' | null } */
  function kitapEslestir(r, d){
    if(!r) return { kitaplar: null, tur: null };
    if(d.esnek && r.id !== undefined && r.id !== null && String(r.id) !== '' && d.idler.has(String(r.id)))
      return { kitaplar: [d.idler.get(String(r.id))], tur: 'id' };
    const tam = d.tam.get(d.anah(r.ad) + '|' + d.anah(r.yazar || ''));
    if(tam) return { kitaplar: tam, tur: 'tam' };
    if(!d.esnek) return { kitaplar: null, tur: null };
    const adlar = d.ad.get(d.anah(r.ad));
    if(adlar && adlar.length === 1){
      const yazar = String(r.yazar || '').trim();
      if(!yazar || yazarBenzer(yazar, adlar[0].yazar || '')) return { kitaplar: adlar, tur: 'aday' };
    }
    return { kitaplar: null, tur: null };
  }
  /* Q3a — kayıt başına isteğe bağlı kaynak / durum / dogrulama. Alan YOKSA
     undefined (mevcut korunur); VARSA doğrulanıp yazılır: durum yalnız
     dogru | duzeltildi | bulamadim (katla ile, "doğru" da geçer), dogrulama
     YYYY-AA-GG (ISO'nun ilk 10 karakteri, gerçek tarih). Tanınmayan değer
     sessizce yazılmaz, sayılır (plan.kaynakBozuk). */
  function kaynakAlanlariOku(r, plan){
    const ek = {};
    let var_ = false;
    if(typeof r.kaynak === 'string'){ ek.k = r.kaynak.trim().slice(0, 200); var_ = true; }
    if(r.durum !== undefined && r.durum !== null){
      const s = katla(r.durum).replace(/[^a-z]/g, '');
      if(window.__ozet.DURUMLAR.indexOf(s) >= 0){ ek.s = s; var_ = true; }
      else if(plan) plan.kaynakBozuk++;
    }
    if(r.dogrulama !== undefined && r.dogrulama !== null){
      const t = String(r.dogrulama).trim().slice(0, 10);
      if(/^\d{4}-\d{2}-\d{2}$/.test(t) && !isNaN(Date.parse(t))){ ek.d = t; var_ = true; }
      else if(plan) plan.kaynakBozuk++;
    }
    return var_ ? ek : null;
  }
  function kaynakDegisir(id, ek){
    if(!ek) return false;
    const m = window.__ozet.okuKaynak(id);
    return (ek.k !== undefined && ek.k !== m.k) || (ek.s !== undefined && ek.s !== m.s)
      || (ek.d !== undefined && ek.d !== m.d);
  }
  /* Aday satırı — iki boruda ortak çizim. i = plan.adaylar dizini. */
  function adayHtml(a, i){
    return '<label class="zg-onizle-satir zg-aday-satir">' +
      '<input type="checkbox" class="zg-aday-kutu" data-act="zg-aday" data-i="' + i + '"' + (a.onay ? ' checked' : '') + '>' +
      '<div class="zg-onizle-ic"><span class="zg-onizle-ad">' + esc(a.ad) + ' <span class="zg-aday-yazar">— ' + esc(a.yazar || 'yazarsız') + '</span></span>' +
      '<span class="zg-onizle-alan">raftaki: ' + esc(a.kitap.ad) + ' — ' + esc(a.kitap.yazar || 'yazarsız') +
      (a.satir ? ' · ' + a.satir + ' satır' : '') + '</span></div></label>';
  }
  function adayBlokHtml(plan){
    const adaylar = plan.adaylar || [];
    if(!adaylar.length) return '';
    const onayli = adaylar.filter(a => a.onay).length;
    return '<details class="zg-katla" open><summary>Onay bekleyen adaylar (' + adaylar.length + ')' +
      (onayli ? ' — ' + onayli + ' onaylandı' : '') + '</summary>' +
      '<div class="zg-onizle-liste">' +
      '<p class="zg-not zg-aday-not">Ad birebir tutuyor, yazar yazımı farklı (ör. "Pushkin" / "Puškin"). ' +
        'İşaretlemediğin aday YAZILMAZ. <button class="zg-aday-tum" data-act="zg-aday-tum">' +
        (onayli === adaylar.length ? 'Tümünün onayını kaldır' : 'Tümünü onayla') + '</button></p>' +
      adaylar.map(adayHtml).join('') + '</div></details>';
  }
  function adayDegistir(i, deger){
    const plan = icePlan;
    if(!plan || !plan.adaylar) return;
    if(i === 'tum'){ const hepsi = plan.adaylar.every(a => a.onay); plan.adaylar.forEach(a => { a.onay = !hepsi; }); }
    else if(plan.adaylar[i]) plan.adaylar[i].onay = !!deger;
    if(plan.cfg === ICE_NOT){ iceNotPlanla(plan); iceNotOnizleCiz(); }
    else { iceOzetPlanla(plan); iceOnizleCiz(); }
  }
  /* v80 kancalar: varsayılanlar eski davranışla BİREBİR (tur/adTr değişmez) */
  function iceDegerOku(cfg, k){
    return cfg.oku ? cfg.oku(k) : k[cfg.anahtar];
  }
  function iceYazHam(cfg, k, deger){
    if(cfg.yazHam){ cfg.yazHam(k, deger); return; }
    k[cfg.anahtar] = deger;
    k.g = Date.now();          // kullanıcı eylemi — senkron damgası
  }
  /* dosya: File YA DA fetch Response — yalnız .text() kullanılır (v70: yerleşik
     liste aynı borudan Response ile girer; boru tek, kopya mantık yok). */
  async function iceOku(cfg, dosya){
    let govde;
    try{ govde = JSON.parse(await dosya.text()); }
    catch(e){ bildir('Dosya okunamadı — geçerli bir JSON değil'); return; }
    const kayitlar = govde && Array.isArray(govde[cfg.kaynakAnahtar]) ? govde[cfg.kaynakAnahtar] : null;
    if(!kayitlar || !kayitlar.length){
      bildir(cfg.metin.bicimYok);
      return;
    }
    if(cfg.taksonomiKapisi){
      if(!taksonomi){
        try{ taksonomi = await window.__ara.turler(); }
        catch(e){ taksonomi = null; }
      }
      if(!Array.isArray(taksonomi) || !taksonomi.length){
        bildir('Tür düzeni doğrulanamadı (internet gerekli) — hiçbir şey yazılmadı, sonra yeniden dene');
        return;
      }
    }
    /* v80 opsiyonel hazirla kancası (özet): bellek dizini açılışta async dolar,
       dolmadan oku '' verir — mevcut özet "dolacak" sanılır, DEĞİŞECEK uyarısı
       kaçardı. Hata yutulur: dizin yoksa yazım da zaten başarısız sayılacak. */
    if(cfg.hazirla){ try{ await cfg.hazirla(); }catch(e){} }
    /* Sprint Q: eşleştirme (kitapDizini/kitapEslestir) ile planlama
       (iceOzetPlanla) AYRILDI — aday onayı değişince plan dosya yeniden
       okunmadan kurulur. tur/adTr: esnekEsleme yok → katla anahtarı, aday yok,
       davranış eski. */
    const dizin = kitapDizini(!!cfg.esnekEsleme);
    const plan = { cfg, girdiler: [], adaylar: [], dolacak: [], degisecek: [], onto: [], kaynak: [],
      ayni: 0, gecersiz: 0, eslesmeyen: [], taksonomiDisi: [], eslesen: 0, idIle: 0, kaynakBozuk: 0 };
    for(const r of kayitlar){
      /* v81 ontoloji (yalnız cfg.ontoAnahtar'lı boruda): kayıttaki isteğe
         bağlı ikinci alan. null = alan yok/boş → o kitabın ontolojisine
         DOKUNULMAZ (içe aktarım ontoloji SİLMEZ). tur/adTr'de ontoAnahtar
         yok → ontoHam hep null, kapı ve döngü bayt bayt eski davranış. */
      const ontoHam = (cfg.ontoAnahtar && r && typeof r[cfg.ontoAnahtar] === 'string'
        && r[cfg.ontoAnahtar].trim()) ? r[cfg.ontoAnahtar].trim() : null;
      const anaVar = !!(r && String(r[cfg.kaynakAnahtar] || '').trim());
      /* Q3a: yalnız kaynak bilgisi taşıyan kayıt da geçerlidir (metin aynı,
         kaynak/doğrulama güncellenir) */
      const kaynakEk = (cfg.kaynakAlanlari && r) ? kaynakAlanlariOku(r, plan) : null;
      if(!r || !String(r.ad || '').trim() || (!anaVar && !ontoHam && !kaynakEk)){ plan.gecersiz++; continue; }
      let yeniDeger = '';
      if(anaVar){
        if(cfg.taksonomiKapisi){
          const hedef = taksonomi.find(x =>
            katla(x.ad) === katla(r[cfg.kaynakAnahtar]) || katla(x.seo) === katla(r[cfg.kaynakAnahtar]));
          if(!hedef){ plan.taksonomiDisi.push(r); continue; }
          yeniDeger = hedef.ad;   // yazılan değer her zaman taksonominin KENDİ adı
        }else{
          yeniDeger = String(r[cfg.kaynakAnahtar]).trim();   // serbest metin alanı
        }
      }
      const es = kitapEslestir(r, dizin);
      if(!es.kitaplar){ plan.eslesmeyen.push(r); continue; }
      const girdi = { r, kitaplar: es.kitaplar, tur: es.tur, anaVar, yeniDeger, ontoHam, kaynakEk };
      if(es.tur === 'aday'){
        plan.adaylar.push({ ad: r.ad, yazar: r.yazar || '', kitap: es.kitaplar[0], onay: false, girdi });
        continue;
      }
      plan.eslesen++;
      if(es.tur === 'id') plan.idIle++;
      plan.girdiler.push(girdi);
    }
    iceOzetPlanla(plan);
    // başka akışın önizlemesi açıksa kapat: paylaşılan tekil plan yanlış
    // pencereden yazılamasın
    if(icePlan && icePlan.cfg !== cfg) kapat(icePlan.cfg.ortuId);
    icePlan = plan;
    ortuKur(cfg.ortuId, cfg.ortuBaslik);
    iceOnizleCiz();
    ac(cfg.ortuId);
  }
  /* PLAN KURUCU (Sprint Q'da iceOku'dan ayrıldı; gövde iceOku'nun eski döngüsü):
     birebir/id eşleşen girdiler + ONAYLI adaylar → dolacak / degisecek / onto /
     kaynak / ayni. Hiçbir şey yazmaz; her çağrıda sıfırdan kurulur. */
  function iceOzetPlanla(plan){
    const cfg = plan.cfg;
    plan.dolacak = []; plan.degisecek = []; plan.onto = []; plan.kaynak = []; plan.ayni = 0;
    const planli = new Set();   // dosyada çift kayıt: İLK kayıt kazanır
    const girdiler = plan.girdiler.concat(plan.adaylar.filter(a => a.onay).map(a => a.girdi));
    for(const gi of girdiler){
      for(const k of gi.kitaplar){
        if(planli.has(k.id)) continue;
        planli.add(k.id);
        /* v80: mevcut değer cfg.oku kancasından — varsayılan k[cfg.anahtar],
           boşluk sınaması alanBos'un metin dalıyla BİREBİR aynı */
        const mevcut = iceDegerOku(cfg, k);
        let ontoSatir = null;
        if(gi.ontoHam !== null){
          const mevcutO = window.__ozet.okuOnto(k.id);
          if(mevcutO !== gi.ontoHam) ontoSatir = { id: k.id, ad: k.ad, eski: mevcutO, yeni: gi.ontoHam };
        }
        const anaYaz = gi.anaVar && mevcut !== gi.yeniDeger;
        const kaynakYaz = kaynakDegisir(k.id, gi.kaynakEk);
        if(!anaYaz && !ontoSatir && !kaynakYaz){ plan.ayni++; continue; }
        if(ontoSatir) plan.onto.push(ontoSatir);
        if(kaynakYaz) plan.kaynak.push({ id: k.id, ad: k.ad, ek: gi.kaynakEk });
        if(anaYaz) ((mevcut && String(mevcut).trim()) ? plan.degisecek : plan.dolacak)
          .push({ id: k.id, ad: k.ad, eski: mevcut, yeni: gi.yeniDeger });
      }
    }
  }
  function iceOnizleCiz(){
    const plan = icePlan;
    if(!plan) return;
    const cfg = plan.cfg;
    const g = document.getElementById(cfg.ortuId + 'Govde');
    if(!g) return;
    /* v81: yazılacak = KİTAP sayısı (özet ∪ ontoloji) — aynı kitapta ikisi de
       değişse tek sayılır. tur/adTr'de plan.onto yok → eski toplamla birebir. */
    const yazIdler = new Set(plan.dolacak.concat(plan.degisecek).map(y => y.id));
    (plan.onto || []).forEach(y => yazIdler.add(y.id));
    (plan.kaynak || []).forEach(y => yazIdler.add(y.id));
    const yazilacak = yazIdler.size;
    const ozet = [];
    /* Sprint Q RAPOR KARTI (Q1b) — yalnız esnek borularda: eşleşen (id ile N) ·
       değişecek / zaten aynı · aday (onay bekleyen) · eşleşmeyen. Hiçbir şey
       yazılmadan önce; Uygula'ya kadar IDB'ye ve senkrona tek bayt gitmez. */
    const adaylar = plan.adaylar || [];
    if(cfg.esnekEsleme) ozet.push('<b>' + plan.eslesen + '</b> kayıt eşleşti' + (plan.idIle ? ' (' + plan.idIle + ' id ile)' : ''));
    if(plan.dolacak.length) ozet.push('<b>' + plan.dolacak.length + '</b>' + cfg.metin.dolacak);
    if(plan.degisecek.length) ozet.push('<b>' + plan.degisecek.length + '</b>' + cfg.metin.degisecek);
    if((plan.onto || []).length) ozet.push('<b>' + plan.onto.length + '</b> kitapta ontoloji yazılacak');
    if((plan.kaynak || []).length) ozet.push('<b>' + plan.kaynak.length + '</b> kitapta kaynak/doğrulama bilgisi yazılacak');
    if(plan.ayni) ozet.push(plan.ayni + ' kitap zaten aynı');
    if(adaylar.length) ozet.push('<b>' + adaylar.filter(a => !a.onay).length + '</b> aday onay bekliyor' +
      (adaylar.some(a => a.onay) ? ' (' + adaylar.filter(a => a.onay).length + ' onaylandı)' : ''));
    if(plan.eslesmeyen.length) ozet.push(plan.eslesmeyen.length + ' kayıt kütüphanede bulunamadı');
    if(plan.taksonomiDisi.length) ozet.push(plan.taksonomiDisi.length + ' kayıt taksonomi dışı (atlanacak)');
    if(plan.gecersiz) ozet.push(plan.gecersiz + ' kayıt eksik alanlı (atlanacak)');
    if(plan.kaynakBozuk) ozet.push(plan.kaynakBozuk + ' kaynak alanı tanınmadı (yazılmayacak)');
    const katla_ = (baslik, satirlar) => satirlar.length
      ? '<details class="zg-katla"><summary>' + baslik + ' (' + satirlar.length + ')</summary>' +
        '<div class="zg-onizle-liste">' + satirlar.join('') + '</div></details>'
      : '';
    /* v80: kisalt bayraklı cfg'de (özet) eski→yeni metinler 60 karakterde
       kırpılır; bayraksız (tur/adTr) kirp KİMLİK — çıktı bayt bayt eski. */
    const kirp = cfg.kisalt
      ? (s => { s = String(s == null ? '' : s); return s.length > 60 ? s.slice(0, 60) + '…' : s; })
      : (s => s);
    g.innerHTML =
      '<div class="zg-ozet">' + (ozet.join(' · ') || 'Dosyada işlenecek kayıt yok.') + '</div>' +
      '<p class="zg-not">' + cfg.metin.yalnizNot + '</p>' +
      katla_(cfg.metin.degisecekBaslik, plan.degisecek.map(y =>
        '<div class="zg-onizle-satir"><div class="zg-onizle-ic">' +
        '<span class="zg-onizle-ad">' + esc(y.ad) + '</span>' +
        '<span class="zg-onizle-alan">' + esc(kirp(y.eski)) + ' → ' + esc(kirp(y.yeni)) + '</span></div></div>')) +
      katla_('Ontolojisi yazılacaklar', (plan.onto || []).map(y =>
        '<div class="zg-onizle-satir"><div class="zg-onizle-ic">' +
        '<span class="zg-onizle-ad">' + esc(y.ad) + '</span>' +
        '<span class="zg-onizle-alan">' + esc(kirp(y.eski)) + ' → ' + esc(kirp(y.yeni)) + '</span></div></div>')) +
      adayBlokHtml(plan) +
      katla_('Kütüphanede bulunamayanlar', plan.eslesmeyen.map(r =>
        '<div class="zg-onizle-satir"><div class="zg-onizle-ic">' +
        '<span class="zg-onizle-ad">' + esc(r.ad) + '</span>' +
        '<span class="zg-onizle-alan">' + esc(r.yazar || '') + '</span></div></div>')) +
      katla_('Taksonomi dışı türler', plan.taksonomiDisi.map(r =>
        '<div class="zg-onizle-satir"><div class="zg-onizle-ic">' +
        '<span class="zg-onizle-ad">' + esc(r.ad) + '</span>' +
        '<span class="zg-onizle-alan">tanınmayan tür: ' + esc(r.tur) + '</span></div></div>')) +
      '<div class="form-alt">' +
        '<button class="btn btn-cerceve" data-act="' + cfg.act.vazgec + '" style="flex:1">Vazgeç</button>' +
        (yazilacak
          ? '<button class="btn btn-cerceve" data-act="' + cfg.act.uygula + '" style="flex:2">' +
            cfg.metin.yazDugme(yazilacak) + '</button>'
          : '') +
      '</div>';
  }
  function iceUygula(){
    const plan = icePlan;
    if(!plan) return;
    window.__otoYedek && window.__otoYedek.islemOncesi('toplu düzeltme (dosyadan)');   // v137: yazımdan ÖNCE yerel kopya (eşzamanlı yakalar)
    /* v80: özet planı AYRI async dala — tur/adTr yolu aşağıda BİREBİR eski
       senkron gövde (g56 toast zamanlaması değişmesin) */
    if(plan.cfg === ICE_OZET){ iceUygulaOzet(plan); return; }
    if(plan.cfg === ICE_NOT){ iceNotUygula(plan); return; }   // v98: not planı AYRI dal
    const cfg = plan.cfg;
    const deneme = cfg.denemeDamgala ? defterOku(OTO_DENEME_ANAHTAR) : null;
    let n = 0;
    for(const y of plan.dolacak.concat(plan.degisecek)){
      const k = (veri.kitaplar || []).find(x => x.id === y.id);
      if(!k) continue;
      iceYazHam(cfg, k, y.yeni);   // v80 kanca — varsayılan: k[anahtar]=yeni + k.g damgası
      if(deneme) deneme[k.id] = Date.now(); // açılış taraması bu kitabı yeniden sormasın
      n++;
    }
    if(deneme) defterYaz(OTO_DENEME_ANAHTAR, deneme);
    icePlan = null;
    if(typeof depoKaydet === 'function') depoKaydet();
    kapat(cfg.ortuId);
    bildir(cfg.metin.toastYazildi(n));
    if(typeof hepsiniCiz === 'function') hepsiniCiz();
    cfg.sonTazele();
  }
  /* v80: özet planının PARÇALI async yazımı. 2 MB'lık dosyada arayüz
     KİLİTLENMESİN diye 25'lik dilimler; her dilim sonunda ilerleme satırı
     güncellenir ve setTimeout(0) ile kare bırakılır. __ozet.kaydetHam verilen
     damgayla IDB'ye yazar + kitap işaretlerini (ozetVar/ozetUzunluk/ozetG)
     günceller ama depoKaydet YAPMAZ — döngü SONUNDA TEK depoKaydet.
     k.g BASILMAZ (v80 kararı: özet ayrı kanal). Yazılamayan kayıt sayılır
     ve toast'ta belirtilir. */
  async function iceUygulaOzet(plan){
    const cfg = plan.cfg;
    icePlan = null;   // yeniden giriş kilidi: koşum boyunca plan yalnız burada
    /* v81: kitap başına TEK yazım — özet ve ontoloji AYNI kayda gider (damga
       tek, ikisini kapsar). m: null = özet değişmiyor (mevcut korunur);
       o: undefined = ontoloji değişmiyor (kaydetHam korur). */
    const isler = new Map();   // id -> { m: yeniÖzet | null, o: yeniOntoloji | undefined, ek: {k,s,d} | undefined }
    for(const y of plan.dolacak.concat(plan.degisecek)) isler.set(y.id, { m: y.yeni });
    for(const y of (plan.onto || [])){
      const v = isler.get(y.id) || { m: null };
      v.o = y.yeni; isler.set(y.id, v);
    }
    /* Q3a: kaynak/durum/doğrulama — kaydetHam'ın 5. parametresi; verilmeyen
       alan korunur. Yalnız kaynağı değişen kitap da yazılır (m: null → mevcut). */
    for(const y of (plan.kaynak || [])){
      const v = isler.get(y.id) || { m: null };
      v.ek = y.ek; isler.set(y.id, v);
    }
    const hepsi = Array.from(isler.entries());
    const g = document.getElementById(cfg.ortuId + 'Govde');
    if(g) g.innerHTML = '<div class="zg-ozet" id="zgOzetIceIlerleme">0 / ' +
      hepsi.length + ' yazıldı…</div>';
    let nOzet = 0, nOnto = 0, nKaynak = 0, olmadi = 0, islenen = 0;
    for(let i = 0; i < hepsi.length; i += 25){
      for(const [id, y] of hepsi.slice(i, i + 25)){
        islenen++;
        const k = (veri.kitaplar || []).find(x => x.id === id);
        if(!k){ olmadi++; continue; }
        const m = (y.m === null) ? window.__ozet.oku(k.id) : y.m;   // özet değişmiyorsa mevcut korunur
        let tamam = false;
        /* ustune: dosya eski metni BİLEREK değiştiriyor → eski metnin izi (öbür
           cihazın değişmemiş kopyası sahte çakışma doğurmasın) */
        try{ tamam = await window.__ozet.kaydetHam(k.id, m, Date.now(), y.o, { ...(y.ek || {}), ustune: true }); }
        catch(e){ window._iz && window._iz('zenginKaydetHam', e); }
        if(tamam){ if(y.m !== null) nOzet++; if(y.o !== undefined) nOnto++; if(y.ek) nKaynak++; }
        else olmadi++;
      }
      const il = document.getElementById('zgOzetIceIlerleme');
      if(il) il.textContent = islenen + ' / ' + hepsi.length + ' yazıldı…';
      await new Promise(r => setTimeout(r, 0));   // kareyi bırak — arayüz nefes alsın
    }
    if(typeof depoKaydet === 'function') depoKaydet();   // toplu iş: sonda TEK kayıt
    kapat(cfg.ortuId);
    /* toast iki sayıyı ayrı söyler; ontosuz dosyada metin ESKİSİYLE birebir */
    const par = [];
    if(nOzet) par.push(nOzet + ' kitabın özeti');
    if(nOnto) par.push(nOnto + ' kitabın ontolojisi');
    if(nKaynak) par.push(nKaynak + ' kitabın kaynak bilgisi');
    bildir((par.length ? par.join(' ve ') + ' dosyadan yazıldı' : 'Hiçbir kayıt yazılamadı')
      + (olmadi ? ' — ' + olmadi + ' kayıt yazılamadı' : ''));
    if(typeof hepsiniCiz === 'function') hepsiniCiz();
    cfg.sonTazele();
  }
  function iceVazgec(){
    const cfg = icePlan && icePlan.cfg;
    icePlan = null;
    if(cfg) kapat(cfg.ortuId);
    bildir('Vazgeçildi — hiçbir şey yazılmadı');
  }
  /* YERLEŞİK liste (v70): uygulamayla gelen liste (sw ASSETS'te — çevrimdışı da
     okunur) dosya seçiciyle AYNI borudan Response ile girer. KARAR: düğme
     tekrar uygulanabilir kalır — iş idempotent, "uygulandı" durumunu önizleme
     özeti zaten taşır; kütüphane değiştikçe yeniden uygulamak değerli (v67). */
  async function iceHazirYukle(cfg){
    let y = null;
    try{ y = await fetch(window.__surumluYol ? window.__surumluYol(cfg.hazirYol) : cfg.hazirYol); }catch(e){ /* ağ hatası hemen altta ele alınıyor (!y dalı) — kasıtlı */ }
    if(!y || !y.ok){
      bildir('Hazır liste okunamadı — uygulamanın güncel sürümü ve bir kez internet gerekli');
      return;
    }
    iceOku(cfg, y);
  }
  /* v109: turDosyaKur / ozetDosyaKur / notDosyaKur / kyDosyaKur — DÖRT
     neredeyse birebir kopyaydı (kyDosyaKur'un yorumu bunu zaten söylüyordu).
     Hepsi tek `dyDosyaKur`'a indi; dosyanın hangi boruya gideceğini artık
     düğme değil DOSYANIN KENDİSİ söylüyor (dy- modülü, aşağıda). */

  /* ---------- NOT DOSYASI içe aktarımı (v98 → v99 kitap bazında yenileme → v129 içerikle eşleşme) ---------- */
  async function iceNotOku(dosya){
    const cfg = ICE_NOT;
    let govde;
    try{ govde = JSON.parse(await dosya.text()); }
    catch(e){ bildir('Dosya okunamadı — geçerli bir JSON değil'); return; }
    const kayitlar = govde && Array.isArray(govde[cfg.kaynakAnahtar]) ? govde[cfg.kaynakAnahtar] : null;
    /* boş "not" dizisi = işlenecek kayıt yok → dürüst mesaj, hiçbir kitap
       "dosyada geçen" sayılmaz, HİÇBİR ŞEY silinmez */
    if(!kayitlar || !kayitlar.length){ bildir(cfg.metin.bicimYok); return; }
    /* Sprint Q: eşleme özet borusuyla AYNI üç kademe (id → esAnahtar → aday);
       satırlar bir kez ayrıştırılıp eşleştirilir (plan.satirlar), kitap bazlı
       plan iceNotPlanla'da kurulur — aday onayı değişince dosya yeniden
       okunmadan yeniden kurulur. Aday = dosyadaki (ad|yazar) → raftaki kitap
       çifti; o çiftin TÜM satırları birlikte onaylanır (satır satır onay
       anlamsız: hepsi aynı kitaba gider). */
    const dizin = kitapDizini(!!cfg.esnekEsleme);
    const plan = { cfg, kitaplar: new Map(), satirlar: [], adaylar: [], zatenVardi: 0, tipBozuk: 0,
      gecersiz: 0, eslesmeyen: [], eslesen: 0, idIle: 0 };
    const adayAnah = new Map();   // esAnahtar(ad)|esAnahtar(yazar) → plan.adaylar dizini
    for(const r of kayitlar){
      const metin = r ? String(r.metin == null ? '' : r.metin).trim() : '';
      if(!r || !String(r.ad || '').trim() || !metin){ plan.gecersiz++; continue; }
      const tip = NOT_TIPLERI[katla(r.tip)];
      if(!tip){ plan.tipBozuk++; continue; }
      const es = kitapEslestir(r, dizin);
      if(!es.kitaplar){ plan.eslesmeyen.push(r); continue; }
      const satir = { tip, metin, kitaplar: es.kitaplar, tur: es.tur, aday: -1 };
      if(es.tur === 'aday'){
        const a = dizin.anah(r.ad) + '|' + dizin.anah(r.yazar || '');
        if(!adayAnah.has(a)){
          adayAnah.set(a, plan.adaylar.length);
          plan.adaylar.push({ ad: r.ad, yazar: r.yazar || '', kitap: es.kitaplar[0], onay: false, satir: 0 });
        }
        satir.aday = adayAnah.get(a);
        plan.adaylar[satir.aday].satir++;
      }else{
        plan.eslesen++;
        if(es.tur === 'id') plan.idIle++;
      }
      plan.satirlar.push(satir);
    }
    iceNotPlanla(plan);
    if(icePlan && icePlan.cfg !== cfg) kapat(icePlan.cfg.ortuId);
    icePlan = plan;
    ortuKur(cfg.ortuId, cfg.ortuBaslik);
    iceNotOnizleCiz();
    ac(cfg.ortuId);
  }
  /* KİTAP BAZLI PLAN (v129 içerikle eşleşme gövdesi, Sprint Q'da ayrı fonksiyon):
     plan.kitaplar: dosyada GEÇEN kitaplar (≥1 geçerli eşleşen satır). Her giriş
     id listeleri taşır (nesne değil — senkron diziyi değiştirebilir):
     yazilacak [{tip,metin}] · guncellenecek [{id,tip,metin,eski}] · silinecek [id]
     · ayni [id] · korunacak (sayı, işaretsiz). Onaysız aday satırları plana
     GİRMEZ — o kitap "dosyada geçen" sayılmaz, hiçbir notu silinmez. */
  function iceNotPlanla(plan){
    plan.kitaplar = new Map(); plan.zatenVardi = 0;
    const girdi = k => {
      let e = plan.kitaplar.get(k.id);
      if(!e){
        const notlar = k.notlar || [];
        e = { id: k.id, ad: k.ad, yazilacak: [], guncellenecek: [], silinecek: [], ayni: [],
          korunacak: notlar.filter(n => n && !iceNotIsareti(n)).length,   // elle/paylaşım/Goodreads
          /* bekleyen: henüz dosya satırıyla eşleşmemiş işaretli notlar
             (katla(metin) → [not, …]; eski yüklemelerden kalma eş-metinli kopyalar
             da listede — ilki eşleşir, kalanı ÇIKAN sayılır, mükerrer yaşamaz);
             döngü sonunda kalanlar dosyadan ÇIKMIŞ demektir */
          bekleyen: new Map(),
          /* tekrar seti işaretsiz notlardan: elle nota eş satır "zaten vardı" */
          gorulen: new Set(notlar.filter(n => n && !iceNotIsareti(n)).map(n => katla(n.metin))) };
        for(const n of notlar) if(iceNotIsareti(n)){
          const a = katla(n.metin);
          if(!e.bekleyen.has(a)) e.bekleyen.set(a, []);
          e.bekleyen.get(a).push(n);
        }
        plan.kitaplar.set(k.id, e);
      }
      return e;
    };
    for(const s of plan.satirlar){
      if(s.aday >= 0 && !(plan.adaylar[s.aday] && plan.adaylar[s.aday].onay)) continue;   // onaysız aday: plana girmez
      const tip = s.tip, metin = s.metin;
      for(const k of s.kitaplar){
        const e = girdi(k), anah = katla(metin);
        if(e.gorulen.has(anah)){ plan.zatenVardi++; continue; }
        e.gorulen.add(anah);
        const liste = e.bekleyen.get(anah);
        if(liste && liste.length){
          const n = liste.shift();
          if(n.tip === tip && n.metin === metin) e.ayni.push(n.id);
          else e.guncellenecek.push({ id: n.id, tip, metin, eski: n.metin });
          continue;
        }
        e.yazilacak.push({ tip, metin });
      }
    }
    /* Döngü sonu: bekleyende kalan işaretli notlar dosyadan çıkmış. 1↔1 kuralı:
       tam bir çıkan + tam bir giren = düzeltme → yerinde güncelleme. */
    for(const e of plan.kitaplar.values()){
      const cikan = [].concat(...Array.from(e.bekleyen.values()));
      e.bekleyen = null;
      if(cikan.length === 1 && e.yazilacak.length === 1){
        const y = e.yazilacak.pop();
        e.guncellenecek.push({ id: cikan[0].id, tip: y.tip, metin: y.metin, eski: cikan[0].metin });
      }else{
        e.silinecek = cikan.map(n => n.id);
      }
    }
  }
  function iceNotToplam(plan){
    let yaz = 0, guncelle = 0, sil = 0, ayni = 0, koru = 0;
    for(const e of plan.kitaplar.values()){
      yaz += e.yazilacak.length; guncelle += e.guncellenecek.length; sil += e.silinecek.length;
      ayni += e.ayni.length; koru += e.korunacak;
    }
    return { yaz, guncelle, sil, ayni, koru, kitap: plan.kitaplar.size, degisim: yaz + guncelle + sil };
  }
  function iceNotOnizleCiz(){
    const plan = icePlan;
    if(!plan || plan.cfg !== ICE_NOT) return;
    const cfg = plan.cfg;
    const g = document.getElementById(cfg.ortuId + 'Govde');
    if(!g) return;
    const t = iceNotToplam(plan);
    const ozet = [];
    if(t.kitap){
      ozet.push('<b>' + t.yaz + '</b> satır yazılacak');
      ozet.push('<b>' + t.guncelle + '</b> not yerinde güncellenecek');
      ozet.push('<b>' + t.sil + '</b> içe aktarım notu kaldırılacak');
      ozet.push('<b>' + t.ayni + '</b> not zaten güncel');
      ozet.push('<b>' + t.koru + '</b> elle girilmiş not korunacak');
    }
    if(plan.zatenVardi) ozet.push(plan.zatenVardi + ' satır zaten vardı');
    /* Sprint Q rapor kartı: eşleşen satır / aday (onay bekleyen) */
    ozet.push('<b>' + plan.eslesen + '</b> satır eşleşti' + (plan.idIle ? ' (' + plan.idIle + ' id ile)' : ''));
    if((plan.adaylar || []).length) ozet.push('<b>' + plan.adaylar.filter(a => !a.onay).length + '</b> aday onay bekliyor' +
      (plan.adaylar.some(a => a.onay) ? ' (' + plan.adaylar.filter(a => a.onay).length + ' onaylandı)' : ''));
    if(plan.eslesmeyen.length) ozet.push(plan.eslesmeyen.length + ' satır eşleşmedi');
    if(plan.tipBozuk) ozet.push(plan.tipBozuk + ' satır tip alanı bozuk (atlanacak)');
    if(plan.gecersiz) ozet.push(plan.gecersiz + ' satır eksik alanlı (atlanacak)');
    const katla_ = (baslik, satirlar) => satirlar.length
      ? '<details class="zg-katla"><summary>' + baslik + ' (' + satirlar.length + ')</summary>' +
        '<div class="zg-onizle-liste">' + satirlar.join('') + '</div></details>'
      : '';
    const kirp = s => { s = String(s == null ? '' : s); return s.length > 60 ? s.slice(0, 60) + '…' : s; };
    const satir = (ad, alan) => '<div class="zg-onizle-satir"><div class="zg-onizle-ic">' +
      '<span class="zg-onizle-ad">' + esc(ad) + '</span>' +
      '<span class="zg-onizle-alan">' + alan + '</span></div></div>';
    const kitaplar = Array.from(plan.kitaplar.values());
    const yazSatirlari = [], guncelleSatirlari = [];
    for(const e of kitaplar){
      for(const y of e.yazilacak)
        yazSatirlari.push(satir(e.ad, (y.tip === 'alinti' ? 'alıntı' : 'not') + ': ' + esc(kirp(y.metin))));
      for(const y of e.guncellenecek)
        guncelleSatirlari.push(satir(e.ad, esc(kirp(y.eski)) + ' → ' + esc(kirp(y.metin))));
    }
    /* değişim yoksa (hepsi zaten güncel) düğme kurulmaz: aynı dosyayı yeniden
       yüklemek sıfır yazım, sıfır mezar demektir */
    const degisimYok = t.kitap && !t.degisim;
    g.innerHTML =
      '<div class="zg-ozet">' + (ozet.join(' · ') || 'Dosyada işlenecek kayıt yok.') + '</div>' +
      (degisimYok ? '<p class="zg-not">Dosya ile raf zaten aynı — yazılacak, güncellenecek ya da kaldırılacak bir şey yok.</p>'
                  : '<p class="zg-not">' + cfg.metin.yalnizNot(t.sil) + '</p>') +
      katla_('Kitap kitap', kitaplar.map(e => satir(e.ad,
        e.yazilacak.length + ' yazılacak · ' + e.guncellenecek.length + ' güncellenecek · ' +
        e.silinecek.length + ' kaldırılacak · ' + e.ayni.length + ' aynı · ' + e.korunacak + ' korunacak'))) +
      katla_('Yazılacak satırlar', yazSatirlari) +
      katla_('Yerinde güncellenecek', guncelleSatirlari) +
      adayBlokHtml(plan) +
      katla_('Eşleşmeyen satırlar', plan.eslesmeyen.map(r => satir(r.ad, esc(r.yazar || '')))) +
      '<div class="form-alt">' +
        '<button class="btn btn-cerceve" data-act="' + cfg.act.vazgec + '" style="flex:1">Vazgeç</button>' +
        (t.degisim
          ? '<button class="btn btn-cerceve" data-act="' + cfg.act.uygula + '" style="flex:2">' +
            cfg.metin.yazDugme(t.yaz, t.sil, t.guncelle) + '</button>'
          : '') +
      '</div>';
  }
  /* Yazım — dosyada GEÇEN her kitap için: (1) dosyadan ÇIKAN işaretli notlar
     (plan.silinecek id'leri) kaldırılır, her biri için silinenNotlar mezarı
     (index.html not-sil yolunun aynısı — karşı cihazın kopyası dirilmesin);
     (2) yerinde güncellenecekler iceNotGuncelle ile aynı id üzerinde yazılır
     (not o arada kaybolduysa yeni satır olarak eklenir); (3) yeni satırlar
     işaretli yazılır. "Aynı" notlara ve işaretsiz nota dokunulmaz; değişim
     olmayan kitaba k.g damgası basılmaz. Bu fonksiyon zengin.js'te notlar
     dizisini değiştiren TEK yerdir; silme TEK satırdır ve yalnız iceNotIsareti +
     plan id'sine dayanır (g94 kilidi). */
  function iceNotUygula(plan){
    const cfg = plan.cfg;
    icePlan = null;
    let nYaz = 0, nSil = 0, nGuncelle = 0, nAyni = 0, nKitap = 0;
    for(const e of plan.kitaplar.values()){
      const k = (veri.kitaplar || []).find(x => x.id === e.id);
      if(!k) continue;
      k.notlar = k.notlar || [];
      nAyni += e.ayni.length;
      const silIdler = new Set(e.silinecek);
      const eski = k.notlar.filter(n => iceNotIsareti(n) && silIdler.has(n.id));
      if(eski.length){
        k.silinenNotlar = k.silinenNotlar || {};
        for(const n of eski) k.silinenNotlar[n.id] = Date.now();
        k.notlar = k.notlar.filter(n => !(iceNotIsareti(n) && silIdler.has(n.id)));
        nSil += eski.length;
      }
      const yeni = e.yazilacak.slice();
      for(const y of e.guncellenecek){
        const n = k.notlar.find(x => x && x.id === y.id);
        if(n && iceNotGuncelle(n, y)) nGuncelle++;
        else yeni.push({ tip: y.tip, metin: y.metin });   // arada kaybolmuş: yeni satır
      }
      for(const y of yeni){
        k.notlar.push({ id: uid(), tip: y.tip, metin: y.metin, tarih: bugun(), sayfa: null, ng: Date.now(), kayn: ICE_NOT_KAYN });
        nYaz++;
      }
      if(eski.length || e.guncellenecek.length || yeni.length){ k.g = Date.now(); nKitap++; }
    }
    if(typeof depoKaydet === 'function') depoKaydet();
    kapat(cfg.ortuId);
    bildir(cfg.metin.toastYazildi(nYaz, nSil, nKitap, nGuncelle, nAyni));
    if(typeof hepsiniCiz === 'function') hepsiniCiz();
    cfg.sonTazele();
  }

  /* ========== KÜTÜPHANE DOSYASI (v100) — TAM DEĞİŞTİRME geri yükleme ==========
     Ayarlar ▸ İçe/dışa aktarım ▸ "Kütüphane dosyası". Uygulamanın kendi JSON
     yedeğini (disaAktar biçimi: surum, tarih, kitaplar, hedef + hedefG,
     hedefSayfa + hedefSayfaG, silinenler, kesfetGizli + kesfetGizliGeri,
     turRed + turRedGeri, ozetler) kütüphanenin YENİ HÂLİ sayar. Çekirdek
     iceAktar BİRLEŞTİRİR (ad+yazar mükerreri atlar, hiç silmez) — dışarıda
     toplu düzeltilmiş bir dosya (ad/künye düzeltmesi, silme, ekleme) o yoldan
     uygulanamıyordu. Bu yol id-bazlı tam değiştirmedir.
     AKIŞ: dosya → DOĞRULAMA (JSON · kitaplar dizisi · her kayıtta ad+yazar ·
     surum === YEDEK_SURUM · id tekrarı yok · boş dizi değil; biri düşerse HİÇ
     yazılmaz, nedenleri pencerede) → PLAN (id eşlemesi: eklenecek /
     güncellenecek / silinecek / aynı) → ONAY penceresi (sayılar + TAM
     DEĞİŞTİRME uyarısı + listeler; onaysız tek bayt yok) → yazımdan HEMEN ÖNCE
     anlık kopya (IndexedDB kk_geri_v1, tek kayıt 'son': veri + özetler) →
     yazım → liste tazelenir, sayılar toast'ta.
     SENKRON UYUMU: silinen kayıt için silinenler mezarı (gorunum.js toplu-sil
     yolunun aynısı: veri.silinenler[id] = t); güncellenen/eklenen kayıt k.g = t
     (LWW'de bu cihaz kazanır); AYNI kalan kayıt mevcut nesnesiyle kalır (damga
     ve parmak izi dokunulmaz); mezarı olan bir id dosyada varsa g = t + mezar
     düşer (zombi engeli). Tercih haritaları (kesfetGizli/turRed + geri) ve
     mezarlar öz-damgalı UNION'dur — senkrondan dirileceği için değiştirme
     değil en-yeni-damga birleşimi. Hedefler dosyadan; değeri değişen yıl
     damgalanır. Özet işaretleri (ozetVar/ozetUzunluk/ozetG) yerel IDB'den
     yeniden türetilir — dosyadaki bayat işaret yerelle çelişmesin.
     ÖZETLER (Kaan kararı, 2026-09-04): DAMGA KAPILI — dosyadaki özet yalnız
     damgası yereldekinden YENİYSE yazılır (iceAktar kuralı); yalnız yeni
     kütüphanede yaşayan kitaplar için (yetim üretmez).
     GERİ AL: kk_geri_v1'deki son anlık kopya AYNI boruya "dosya" olarak girer
     (yapısal doğrulama → önizleme → onay → yazım); yazım yine anlık kopya alır →
     geri almanın kendisi de bir adım geri alınabilir. Yüklemenin yazdığı özet
     id'leri kopyada tutulur; geri almada bunlar damga kapısı OLMADAN (taze
     damgayla) kopyadaki hâline döner — kapı olsaydı yüklemenin taze damgası
     geri almayı yenerdi.
     KAPSAM DIŞI: kapak fotoğrafları (cihaz-yerel blob, yedekte yok) — silinen
     kitabın fotoğrafına DOKUNULMAZ; açılış yetim süpürücüsü (kapak.js) sonraki
     yüklemede toplar; geri alma fotoğrafı geri getiremez.
     AD ALANI: ky- (sınıf / data-act), ky (id). */
  const KY_DB_AD = 'kk_geri_v1', KY_MAGAZA = 'anlik', KY_ANAHTAR = 'son';
  const KY_HATA_TAVAN = 8;   // pencerede listelenen en çok hata; kalanı sayıyla
  let kyDbSoz = null;
  let kyPlan = null;   // tekil: uygula/vazgeç daima SON kurulan plana işler
  function kyYedekSurum(){ return (typeof YEDEK_SURUM === 'number') ? YEDEK_SURUM : 2; }
  function kyDbAc(){
    if(kyDbSoz) return kyDbSoz;
    kyDbSoz = new Promise((cozul, kir) => {
      let istek;
      try{ istek = indexedDB.open(KY_DB_AD, 1); }
      catch(e){ kir(e); return; }
      istek.onupgradeneeded = () => {
        const db = istek.result;
        if(!db.objectStoreNames.contains(KY_MAGAZA)) db.createObjectStore(KY_MAGAZA);
      };
      istek.onsuccess = () => {
        const db = istek.result;
        db.onclose = () => { kyDbSoz = null; };
        db.onversionchange = () => { try{ db.close(); }catch(e){} kyDbSoz = null; };
        cozul(db);
      };
      istek.onerror = () => kir(istek.error || new Error('IDB açılamadı'));
      istek.onblocked = () => kir(new Error('IDB engellendi'));
    });
    kyDbSoz.catch(() => { kyDbSoz = null; });
    return kyDbSoz;
  }
  function kyIslem(mod, gorev){
    return kyDbAc().then(db => new Promise((cozul, kir) => {
      let sonuc, tx;
      try{ tx = db.transaction(KY_MAGAZA, mod); sonuc = gorev(tx.objectStore(KY_MAGAZA)); }
      catch(e){ kyDbSoz = null; kir(e); return; }
      tx.oncomplete = () => cozul(sonuc ? sonuc.result : undefined);
      tx.onerror = () => kir(tx.error || new Error('işlem hatası'));
      tx.onabort = () => kir(tx.error || new Error('işlem iptal'));
    }));
  }
  function kyAnlikOku(){
    return kyIslem('readonly', st => st.get(KY_ANAHTAR)).catch(() => null)
      .then(k => (k && typeof k === 'object') ? k : null);
  }
  function kyAnlikYaz(kayit){ return kyIslem('readwrite', st => st.put(kayit, KY_ANAHTAR)); }

  /* DOĞRULAMA — dönüş: hata dizisi (boş = geçerli). Hiçbir şey yazmaz.
     gevsek: anlık kopya (uygulamanın kendi verisi) — kayıt-düzeyi ad/yazar
     kapısı uygulanmaz (form yazarı zorunlu tutmaz; kopyada yazarsız kitap
     olabilir, geri alma bu yüzden kilitlenmemeli). Yapısal kapılar aynen. */
  function kyDogrula(y, gevsek){
    const h = [];
    if(!y || typeof y !== 'object' || Array.isArray(y)){
      h.push('Dosyanın üst düzeyi bir nesne değil — Pinakes kütüphane yedeği değil.'); return h; }
    if(!Array.isArray(y.kitaplar)){
      h.push('Dosyada "kitaplar" dizisi yok — Pinakes kütüphane yedeği değil.'); return h; }
    const beklenen = kyYedekSurum();
    if(y.surum === undefined || y.surum === null) h.push('Dosyada "surum" alanı yok; uygulama ' + beklenen + ' bekliyor.');
    else if(y.surum !== beklenen) h.push('Yedek sürümü uyumsuz: dosyada ' + esc(String(y.surum)) + ', uygulama ' + beklenen + ' bekliyor.');
    if(!y.kitaplar.length) h.push('Dosyada hiç kitap yok — tam değiştirme kütüphaneyi boşaltırdı. Boşaltmak için Tehlikeli bölge\'yi kullan.');
    const idler = new Set(); let fazla = 0;
    const ekle = m => { if(h.length < KY_HATA_TAVAN) h.push(m); else fazla++; };
    y.kitaplar.forEach((k, i) => {
      const n = i + 1;
      if(!k || typeof k !== 'object' || Array.isArray(k)){ ekle(n + '. kayıt bir nesne değil.'); return; }
      if(!gevsek){
        const ad = String(k.ad == null ? '' : k.ad).trim(), yazar = String(k.yazar == null ? '' : k.yazar).trim();
        if(!ad) ekle(n + '. kayıt: ad alanı boş' + (yazar ? ' (yazar: ' + esc(yazar) + ')' : '') + '.');
        if(!yazar) ekle(n + '. kayıt: yazar alanı boş' + (ad ? ' (ad: ' + esc(ad) + ')' : '') + '.');
      }
      if(k.id != null && k.id !== ''){
        const id = String(k.id);
        if(idler.has(id)) ekle(n + '. kayıt: id tekrar ediyor (' + esc(id) + ').');
        idler.add(id);
      }
    });
    if(fazla) h.push('… ve ' + fazla + ' hata daha.');
    return h;
  }
  /* Karşılaştırma izi: senkron.js kitapParmak'ın aynası — g, ozet* ve notların
     tekrar* alanları DIŞARIDA (türetilmiş / ayrı kanal; onların farkı
     "güncelleme" sayılmaz). İki taraf da kitapNormalize'dan geçer ki alan
     sırası ve şekli birebir olsun. */
  function kyIz(k){
    const c = kitapNormalize(k); delete c.g;
    delete c.ozet; delete c.ozetVar; delete c.ozetUzunluk; delete c.ozetG;
    /* Notların tekrar* alanları da iz DIŞI (tekrar.js'in ayrı kanalı). Dizi
       YERİNDE değiştirilmez: iz nesnesi kopyadan kurulur — g94 kaynak kilidi
       zengin.js'te iceNotUygula dışında notlar dizisine yazım aramaz ve burada
       gerçekten yazım yok. Spread `notlar`ı yerinde tutar → anahtar sırası,
       dolayısıyla iz dizgesi, kayıtlar arasında karşılaştırılabilir kalır. */
    if(Array.isArray(c.notlar)){
      const temizNotlar = c.notlar.map(n => {
        const t = { ...n };
        delete t.tekrarSonraki; delete t.tekrarAralik; delete t.tekrarSayisi; delete t.tekrarDurum;
        return t;
      });
      return JSON.stringify({ ...c, notlar: temizNotlar });
    }
    return JSON.stringify(c);
  }
  const KY_ALAN_AD = { ad: 'ad', adTr: 'Türkçe ad', yazar: 'yazar', yayinevi: 'yayınevi', yil: 'yıl',
    sayfa: 'sayfa', tur: 'tür', isbn: 'ISBN', durum: 'durum', puan: 'puan', puanYok: 'puan yok işareti',
    etiketler: 'etiketler', notlar: 'notlar', cevirmen: 'çevirmen', dil: 'dil', seri: 'seri', ciltNo: 'cilt',
    raf: 'raf', sahiplik: 'sahiplik', kapak: 'kapak', kapakYerel: 'kapak fotoğrafı işareti',
    baslamaTarihi: 'başlama tarihi', bitisTarihi: 'bitiş tarihi', ertelemeTarihi: 'erteleme',
    guncelSayfa: 'güncel sayfa', gsG: 'ilerleme damgası', okumalar: 'okumalar', seanslar: 'seanslar',
    oturumlar: 'oturumlar', odunc: 'ödünç', eklenme: 'eklenme', silinenNotlar: 'not mezarları' };
  function kyDegisenAlanlar(eski, yeni){
    const a = JSON.parse(kyIz(eski)), b = JSON.parse(kyIz(yeni));
    const alanlar = [];
    for(const anah of new Set(Object.keys(a).concat(Object.keys(b))))
      if(JSON.stringify(a[anah]) !== JSON.stringify(b[anah])) alanlar.push(KY_ALAN_AD[anah] || anah);
    return alanlar;
  }
  function kyDamgaBirlestir(a, b){   // öz-damgalı harita UNION'u: anahtar başına en yeni damga
    const c = {};
    for(const kaynak of [a, b]){
      if(!kaynak || typeof kaynak !== 'object' || Array.isArray(kaynak)) continue;
      for(const [k, v] of Object.entries(kaynak)){
        const n = Number(v);
        if(Number.isFinite(n) && n > 0 && !(c[k] >= n)) c[k] = n;
      }
    }
    return c;
  }
  function kyHedefDegisirMi(eski, yeni){
    if(!yeni || typeof yeni !== 'object' || Array.isArray(yeni)) return false;
    const e = eski || {};
    for(const a of new Set(Object.keys(e).concat(Object.keys(yeni))))
      if(String(e[a] == null ? '' : e[a]) !== String(yeni[a] == null ? '' : yeni[a])) return true;
    return false;
  }
  /* DAMGA KAPILI özet girişleri → [id, {m,g,o}, zorla]. Yalnız yeni
     kütüphanede yaşayan id'ler; dosya damgası > yerel damga. zorla: geri
     almada yüklemenin yazdığı id'ler — kapısız, kopyadaki hâline (kopyada
     hiç yoksa MEZAR: boş metin) taze damgayla döner. */
  function kyOzetGirisleri(y, canliIdler, zorla){
    if(!window.__ozet || !y.ozetler || typeof y.ozetler !== 'object' || Array.isArray(y.ozetler)) return [];
    const zorlaSet = new Set((zorla || []).map(String));
    const cikti = [];
    for(const [id, o] of Object.entries(y.ozetler)){
      if(!canliIdler.has(String(id))) continue;
      const kayit = (o && typeof o === 'object') ? o : null;
      if(zorlaSet.has(String(id))){ cikti.push([String(id), kayit || { m: '', g: 0, o: '' }, true]); continue; }
      if(!kayit || typeof kayit.m !== 'string') continue;
      if((parseInt(kayit.g) || 0) > window.__ozet.damga(id)) cikti.push([String(id), kayit, false]);
    }
    for(const id of zorlaSet)
      if(canliIdler.has(id) && !Object.prototype.hasOwnProperty.call(y.ozetler, id))
        cikti.push([id, { m: '', g: 0, o: '' }, true]);
    return cikti;
  }
  /* PLAN — dosya (normalize edilmiş kayıtlar) ↔ MEVCUT veri, id eşlemesi.
     Hiçbir şey yazmaz; uygulama anında YENİDEN kurulur (önizleme açıkken
     senkron veri.kitaplar'ı değiştirmiş olabilir). */
  function kyPlanKur(y, zorla){
    const mevcut = new Map((veri.kitaplar || []).map(k => [String(k.id), k]));
    const dosyaIdler = new Set();
    const plan = { y, ekle: [], guncelle: [], sil: [], ayni: 0,
      dosyaSayi: y.kitaplar.length, mevcutSayi: mevcut.size,
      hedefDegisir: false, ozetYazilacak: 0, ozetToplam: 0, idDegisen: 0 };
    for(const r of y.kitaplar){
      const id = String(r.id); dosyaIdler.add(id);
      const m = mevcut.get(id);
      if(!m) plan.ekle.push({ id, ad: r.ad, yazar: r.yazar });
      else if(kyIz(m) === kyIz(r)) plan.ayni++;
      else plan.guncelle.push({ id, ad: r.ad, yazar: r.yazar, alanlar: kyDegisenAlanlar(m, r) });
    }
    for(const [id, m] of mevcut) if(!dosyaIdler.has(id)) plan.sil.push({ id, ad: m.ad, yazar: m.yazar });
    /* ad + yazar aynı ama id farklı: silinip yeniden eklenecek çift — dosyanın
       id'leri yeniden üretilmişse kullanıcı önizlemede fark etsin (bilgi satırı) */
    const anah = k => katla(k.ad) + '|' + katla(k.yazar || '');
    const silAnah = new Set(plan.sil.map(anah));
    plan.idDegisen = plan.ekle.filter(e => silAnah.has(anah(e))).length;
    plan.hedefDegisir = kyHedefDegisirMi(veri.hedef, y.hedef) || kyHedefDegisirMi(veri.hedefSayfa, y.hedefSayfa);
    /* v126: dosyadaki tarihsiz bitmişler ONAYDAN ÖNCE sayılır. Tam değiştirme
       kütüphaneyi dosyadaki hâle getiriyor; dosya 70 tarihsiz kayıt taşıyorsa
       yıl sayımlarının bir bölümü o an sessizce kayboluyordu. Tarih
       UYDURULMAZ, yalnız kaç tane olduğu önizlemede yazılır. */
    plan.tarihsiz = y.kitaplar.filter(r => r && r.durum === 'bitti' && !r.bitisTarihi).length;
    if(y.ozetler && typeof y.ozetler === 'object' && !Array.isArray(y.ozetler)){
      plan.ozetToplam = Object.keys(y.ozetler).length;
      plan.ozetYazilacak = kyOzetGirisleri(y, dosyaIdler, zorla).length;
    }
    return plan;
  }
  function kyHedefUygula(alan, damgaAlan, y, t){
    if(!y[alan] || typeof y[alan] !== 'object' || Array.isArray(y[alan])) return;   // dosyada yoksa dokunma
    const eski = veri[alan] || {};
    const damga = kyDamgaBirlestir(veri[damgaAlan], y[damgaAlan]);
    const yeni = {};
    for(const [yil, v] of Object.entries(y[alan])){
      const n = Number(v);
      if(!Number.isFinite(n) || n <= 0) continue;
      yeni[yil] = n;
      if(String(eski[yil] == null ? '' : eski[yil]) !== String(n)) damga[yil] = t;   // değeri değişen yıl: bu cihaz kazanır
    }
    veri[alan] = yeni; veri[damgaAlan] = damga;
  }
  /* özet işaretleri yerel depodan (doğruluk kaynağı IDB) — depo hazır değilse
     dokunma (boş okuma tüm işaretleri söndürürdü) */
  function kyOzetIsaretleriTazele(kitaplar){
    if(!window.__ozet || !window.__ozet.hazir) return;
    for(const k of kitaplar){
      const m = window.__ozet.oku(k.id) || '', g = window.__ozet.damga(k.id);
      if(k.ozetVar !== !!m || k.ozetUzunluk !== m.length || (k.ozetG || 0) !== g){
        k.ozetVar = !!m; k.ozetUzunluk = m.length; k.ozetG = g;
      }
    }
  }
  function kyTarih(t){
    try{ return new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch(e){ return String(t); }
  }
  function kyBaslikYaz(metin){
    const b = document.querySelector('#kyOrtu .sheet-baslik');
    if(b) b.textContent = metin;
  }
  async function kyOku(dosya){
    let govde;
    try{ govde = JSON.parse(await dosya.text()); }
    catch(e){ kyHataCiz(['Dosya okunamadı — geçerli bir JSON değil.'], dosya.name); return; }
    if(window.__ozet && window.__ozet.hazirBekle) await window.__ozet.hazirBekle();   // özet damgaları için
    kyBaslat(govde, { kaynak: 'dosya', dosyaAdi: dosya.name || '' });
  }
  function kyBaslat(govde, ek){
    const hatalar = kyDogrula(govde, ek.kaynak === 'geri');
    if(hatalar.length){ kyHataCiz(hatalar, ek.dosyaAdi); return; }
    const y = { ...govde, kitaplar: govde.kitaplar.map(kitapNormalize) };   // id'siz kayıt burada id alır (plan ve yazım aynı id)
    const plan = Object.assign(kyPlanKur(y, ek.ozetZorla), ek);
    kyPlan = plan;
    kyOnizleCiz(plan);
  }
  /* v139 DIŞA AKTARMA ÖN DENETİMİ: uygulamanın ürettiği dosya uygulamanın
     KENDİ içe aktarmasından (Tam değiştir = kyDogrula, katı) geçmeli. İndirme
     öncesi denetlenir; geçmiyorsa sorunlu kayıtlar ADIYLA gösterilir, kullanıcı
     "Yine de indir" ya da "Vazgeç" der. Yedek alma ENGELLENMEZ (yedeksiz kalmak
     daha kötü) ama sessiz de geçilmez. */
  let kyDisaBekleyen = null;
  function kyDisaDenetle(govde, indir){
    /* Boş kütüphanenin yedeği meşrudur: "hiç kitap yok" yalnız Tam değiştir'in
       boşaltma korumasıdır, dosyanın bozukluğu değil — ön denetimde sayılmaz. */
    const h = kyDogrula(govde, false).filter(m => m.indexOf('hiç kitap yok') === -1);
    if(!h.length){ indir(); return true; }
    kyDisaBekleyen = indir;
    ortuKur('kyDisaOrtu', 'İndirmeden önce — doğrulama');
    const g = document.getElementById('kyDisaOrtuGovde');
    if(g) g.innerHTML =
      '<div class="ky-ozet">Bu dosya Pinakes\'in kendi içe aktarmasından (<b>Tam değiştir</b>) <b>geçmez</b>:</div>' +
      '<ul class="ky-hata">' + h.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
      '<p class="ky-uyari">Kaydı aç, yazarını ekle (bilinmiyorsa "Anonim"), sonra yeniden indir. Yine de indirirsen ' +
        'dosya Tam değiştir ile yüklenemez; Birleştir yalnız geçerli kayıtları alır.</p>' +
      '<div class="form-alt"><button class="btn btn-cerceve" data-act="ky-disa-vazgec" style="flex:1">Vazgeç</button>' +
        '<button class="btn btn-cerceve" data-act="ky-disa-indir" style="flex:1">Yine de indir</button></div>';
    ac('kyDisaOrtu');
    return false;
  }
  function kyHataCiz(hatalar, dosyaAdi){
    kyPlan = null;
    ortuKur('kyOrtu', 'Kütüphane dosyası yükle');
    kyBaslikYaz('Kütüphane dosyası yükle');
    const g = document.getElementById('kyOrtuGovde');
    if(!g) return;
    g.innerHTML =
      '<div class="ky-ozet">' + (dosyaAdi ? esc(dosyaAdi) + ' — ' : '') + 'dosya <b>doğrulamadan geçemedi</b>, hiçbir şey yazılmadı.</div>' +
      '<ul class="ky-hata">' + hatalar.map(h => '<li>' + h + '</li>').join('') + '</ul>' +
      '<p class="ky-uyari">Dosyayı düzeltip yeniden seçebilirsin. Beklenen biçim: uygulamanın "JSON indir" çıktısı ' +
        '(surum ' + kyYedekSurum() + ', "kitaplar" dizisi, her kayıtta ad + yazar).</p>' +
      '<div class="form-alt"><button class="btn btn-cerceve" data-act="ky-vazgec" style="flex:1">Kapat</button></div>';
    ac('kyOrtu');
  }
  function kyOnizleCiz(plan){
    ortuKur('kyOrtu', 'Kütüphane dosyası yükle');
    const geri = plan.kaynak === 'geri';
    kyBaslikYaz(geri ? 'Geri al — önceki duruma dön' : 'Kütüphane dosyası yükle');
    const g = document.getElementById('kyOrtuGovde');
    if(!g) return;
    const satir = (ad, alan) => '<div class="ky-satir"><span class="ky-ad">' + esc(ad) + '</span>' +
      '<span class="ky-alan">' + alan + '</span></div>';
    const katla_ = (baslik, satirlar) => satirlar.length
      ? '<details class="ky-katla"><summary>' + baslik + ' (' + satirlar.length + ')</summary>' +
        '<div class="ky-liste">' + satirlar.join('') + '</div></details>'
      : '';
    const ozet1 = (geri ? 'Anlık kopyada' : 'Dosyada') + ' <b>' + plan.dosyaSayi + '</b> kayıt · mevcut <b>' + plan.mevcutSayi + '</b> kayıt';
    const ozet2 = ['<b>' + plan.ekle.length + '</b> eklenecek', '<b>' + plan.guncelle.length + '</b> güncellenecek',
      '<b>' + plan.sil.length + '</b> silinecek', plan.ayni + ' aynı kalacak'];
    if(plan.idDegisen) ozet2.push(plan.idDegisen + ' kayıt ad + yazar aynı ama id farklı (silinip yeniden eklenecek)');
    if(plan.tarihsiz) ozet2.push('<b id="kyTarihsiz">' + plan.tarihsiz
      + '</b> bitmiş kayıtta bitiş tarihi yok — yıl sayımlarına ve yıl raporuna girmezler');
    if(plan.hedefDegisir) ozet2.push('yıl hedefleri ' + (geri ? 'kopyadaki' : 'dosyadaki') + ' değerlerle değişecek');
    if(plan.ozetToplam) ozet2.push(plan.ozetYazilacak
      ? '<b>' + plan.ozetYazilacak + '</b> özet ' + (geri ? 'kopyadan geri gelecek' : 'dosyadan yazılacak (damgası yereldekinden yeni)')
      : (geri ? 'özetlerde değişiklik yok' : 'dosyadaki ' + plan.ozetToplam + ' özetin hiçbiri yereldekinden yeni değil — özetlere dokunulmayacak'));
    const uyari = geri
      ? 'Önceki duruma dönüş: ' + esc(kyTarih(plan.kopyaTarihi)) + ' tarihli anlık kopya kütüphanenin yeni hâli olur — ' +
        'kopyada olmayan <b>' + plan.sil.length + '</b> kayıt <b>SİLİNİR</b>. Bu geri alma da bir adım geri alınabilir: yazımdan ' +
        'hemen önce şimdiki durumun anlık kopyası alınır. Onaylamadan hiçbir şey değişmez.'
      : 'Bu işlem <b>TAM DEĞİŞTİRME</b>dir, birleştirme değil: kütüphane dosyadaki hâle getirilir. Dosyada olmayan ' +
        '<b>' + plan.sil.length + '</b> kayıt — notları, alıntıları ve oturumlarıyla — <b>SİLİNİR</b>. Yazmadan hemen önce ' +
        'mevcut durumun anlık kopyası alınır; Ayarlar ▸ Kütüphane dosyası altındaki <b>Geri al</b> ile tek adım geri ' +
        'dönebilirsin. Onaylamadan hiçbir şey değişmez.';
    const dugme = (plan.ekle.length + plan.guncelle.length + plan.sil.length)
      ? 'Uygula (' + plan.ekle.length + ' ekle, ' + plan.guncelle.length + ' güncelle, ' + plan.sil.length + ' sil)'
      : 'Uygula (kayıt değişikliği yok)';
    g.innerHTML =
      '<div class="ky-ozet">' + ozet1 + '</div>' +
      '<div class="ky-ozet">' + ozet2.join(' · ') + '</div>' +
      '<p class="ky-uyari">' + uyari + '</p>' +
      katla_('Silinecekler', plan.sil.map(s => satir(s.ad, esc(s.yazar || '')))) +
      katla_('Eklenecekler', plan.ekle.map(s => satir(s.ad, esc(s.yazar || '')))) +
      katla_('Güncellenecekler', plan.guncelle.map(s => satir(s.ad,
        esc(s.yazar || '') + (s.alanlar.length ? ' — değişen: ' + esc(s.alanlar.join(', ')) : '')))) +
      '<div class="form-alt">' +
        '<button class="btn btn-cerceve" data-act="ky-vazgec" style="flex:1">Vazgeç</button>' +
        '<button class="btn btn-cerceve" data-act="ky-uygula" style="flex:2">' + dugme + '</button>' +
      '</div>';
    ac('kyOrtu');
  }
  function kyVazgec(){
    const vardi = !!kyPlan;
    kyPlan = null;
    kapat('kyOrtu');
    if(vardi) bildir('Vazgeçildi — hiçbir şey yazılmadı');
  }
  /* YAZIM — sıra: (1) anlık kopya IDB'ye (alınamazsa HİÇ yazılmaz), (2) plan
     uygulama anında yeniden kurulur, bellek değişir, depoKaydet (senkron
     sarmalı: damgala + iz + planla), liste tazelenir, (3) özetler damga
     kapılı, (4) toast sayılarla. */
  async function kyUygula(){
    const plan = kyPlan;
    if(!plan || plan.calisiyor) return;
    plan.calisiyor = true;
    const y = plan.y;
    const geri = plan.kaynak === 'geri';
    /* v137: otomatik yerel yedek (otoyedek.js) — kk_geri_v1 anlık kopyasından
       AYRI ve ona EK: kopya eşzamanlı yakalanır (await YOK → bu yolun zamanlaması
       ve kk_geri_v1 davranışı birebir eski), IDB yazımı arkada sürer. */
    window.__otoYedek && window.__otoYedek.islemOncesi(geri ? 'geri alma / yedekten yükleme' : 'tam değiştirme');
    const taze = kyPlanKur(y, geri ? plan.ozetZorla : null);
    const canli = new Set(y.kitaplar.map(r => String(r.id)));
    const ozetGirisler = kyOzetGirisleri(y, canli, geri ? plan.ozetZorla : null);
    const kopya = { tarih: Date.now(), kaynak: plan.kaynak, dosyaAdi: plan.dosyaAdi || '', surum: kyYedekSurum(),
      veri: JSON.parse(JSON.stringify(veri)),
      ozetler: (window.__ozet && window.__ozet.hepsiDisa) ? window.__ozet.hepsiDisa() : {},
      kitapSayi: (veri.kitaplar || []).length,
      ozetYazilan: ozetGirisler.map(g => g[0]),
      sonuc: { ekle: taze.ekle.length, guncelle: taze.guncelle.length, sil: taze.sil.length } };
    try{ await kyAnlikYaz(kopya); }
    catch(e){
      plan.calisiyor = false;
      window._iz && window._iz('kyAnlikYaz', e);
      bildir('Anlık kopya alınamadı — hiçbir şey yazılmadı');
      return;
    }
    const t = Date.now();
    const mevcut = new Map((veri.kitaplar || []).map(k => [String(k.id), k]));
    const yeni = [], eklenen = [];
    for(const r of y.kitaplar){
      const m = mevcut.get(String(r.id));
      if(m && kyIz(m) === kyIz(r)){ yeni.push(m); continue; }   // AYNI: mevcut nesne, damga korunur
      const k = kitapNormalize(r); k.g = t;                      // güncellenen / eklenen: bu cihaz LWW'de kazanır
      if(!m) eklenen.push(k.id);
      yeni.push(k);
    }
    const silinenler = kyDamgaBirlestir(veri.silinenler, y.silinenler);
    for(const s of taze.sil) silinenler[s.id] = t;              // toplu-sil yolunun mezarı
    for(const k of yeni) if(silinenler[k.id]){                   // zombi engeli: mezarlı id dosyada yaşıyorsa
      if(silinenler[k.id] >= (k.g || 0)) k.g = t;
      delete silinenler[k.id];
    }
    veri.kitaplar = yeni;
    veri.silinenler = silinenler;
    kyHedefUygula('hedef', 'hedefG', y, t);
    kyHedefUygula('hedefSayfa', 'hedefSayfaG', y, t);
    for(const a of ['kesfetGizli', 'kesfetGizliGeri', 'turRed', 'turRedGeri']) veri[a] = kyDamgaBirlestir(veri[a], y[a]);
    kyOzetIsaretleriTazele(yeni);
    const depoTamam = (typeof depoKaydet === 'function') ? depoKaydet() : true;
    kyPlan = null;
    kapat('kyOrtu');
    if(typeof hepsiniCiz === 'function') hepsiniCiz();
    let ozetYazildi = 0;
    if(ozetGirisler.length){
      const sonuclar = await Promise.all(ozetGirisler.map(([id, o, zor]) => {
        const g = zor ? Math.max(parseInt(o.g) || 0, Date.now()) : o.g;
        const onto = (o.o === undefined || o.o === null) ? (zor ? '' : undefined) : o.o;
        /* Sprint Q: dosyadaki c/k/s/d da yazılır (alan yoksa undefined → korunur) */
        return Promise.resolve(window.__ozet.kaydetHam(id, o.m, g, onto, { c: o.c, k: o.k, s: o.s, d: o.d, cx: o.cx })).catch(() => false);
      }));
      ozetYazildi = sonuclar.filter(Boolean).length;
      if(ozetYazildi){
        kyOzetIsaretleriTazele(veri.kitaplar);
        if(typeof depoKaydet === 'function') depoKaydet();
        if(typeof listeCiz === 'function') listeCiz();
      }
    }
    if(typeof taslakAday === 'function') eklenen.forEach(id => taslakAday(id));
    durumTazele();
    kyGeriKartTazele();
    bildir((geri ? 'Geri alındı' : 'Kütüphane dosyadan yüklendi') + ' — ' + yeni.length + ' kayıt işlendi: ' +
      taze.ekle.length + ' eklendi, ' + taze.guncelle.length + ' güncellendi, ' + taze.sil.length + ' silindi' +
      (ozetYazildi ? ', ' + ozetYazildi + ' özet yazıldı' : '') +
      (depoTamam === false ? ' — DİKKAT: depo yazılamadı (kota)' : ''));
  }
  async function kyGeriKartTazele(){
    const kart = document.getElementById('kyGeriKart');
    if(!kart) return;
    const kopya = await kyAnlikOku();
    if(!kopya || !kopya.veri || !Array.isArray(kopya.veri.kitaplar)){ kart.hidden = true; kart.innerHTML = ''; return; }
    const ne = kopya.kaynak === 'geri' ? 'geri alma'
      : 'kütüphane dosyası yüklemesi' + (kopya.dosyaAdi ? ' (' + esc(kopya.dosyaAdi) + ')' : '');
    const s = kopya.sonuc || {};
    kart.innerHTML =
      '<b>Geri alınabilir:</b> ' + esc(kyTarih(kopya.tarih)) + ' — ' + ne + ' öncesi durum, <b>' +
      kopya.veri.kitaplar.length + '</b> kayıt' +
      ((s.ekle || s.guncelle || s.sil)
        ? ' (o işlem: ' + (s.ekle || 0) + ' ekleme, ' + (s.guncelle || 0) + ' güncelleme, ' + (s.sil || 0) + ' silme)' : '') +
      '. Anlık kopya bu cihazda, tarayıcının IndexedDB deposunda (' + KY_DB_AD + ') durur; yalnız son işlem ' +
      'saklanır, senkrona ve yedeğe girmez. Geri alma da bir adım geri alınabilir.' +
      '<div><button class="btn btn-cerceve" data-act="ky-geri">Geri al</button></div>';
    kart.hidden = false;
  }
  async function kyGeriBaslat(){
    const kopya = await kyAnlikOku();
    if(!kopya || !kopya.veri || !Array.isArray(kopya.veri.kitaplar)){ bildir('Geri alınacak anlık kopya yok'); return; }
    if(window.__ozet && window.__ozet.hazirBekle) await window.__ozet.hazirBekle();
    const govde = { surum: kopya.surum || kyYedekSurum(), ...kopya.veri, ozetler: kopya.ozetler || {} };
    kyBaslat(govde, { kaynak: 'geri', dosyaAdi: '', kopyaTarihi: kopya.tarih,
      ozetZorla: Array.isArray(kopya.ozetYazilan) ? kopya.ozetYazilan : [] });
  }

  /* v137 — OTOMATİK YEDEKTEN GERİ YÜKLEME (otoyedek.js çağırır).
     Yeni boru YOK: yedek gövdesi "Geri al" ile AYNI yoldan girer (gevşek
     doğrulama → önizleme: eklenecek / güncellenecek / silinecek → onay →
     kk_geri_v1 anlık kopyası → yazım). Önizlemesiz yazım yolu yoktur.
     ÖZETLER: yedek "o tarihteki hâl"dir — yedekte KAYDI OLAN ve bugünkünden
     FARKLI özetler zorla listesine girer; yedekten sonra yazılmış (yedekte
     kaydı olmayan) özete dokunulmaz (damga kapısı olsaydı
     bugünkü taze damga yedeği yenerdi, özet geri dönmezdi). Yazımdan önce
     alınan kk_geri_v1 kopyası bugünkü özetleri de taşır → "Geri al" döndürür.
     EMNİYET: yedekte "ozetler" alanı hiç yoksa zorla listesi BOŞ kalır (eksik
     alan, "özet yok" diye okunup yerel özetleri söndürmesin). */
  function kyOzetFarki(govde){
    if(!window.__ozet || !window.__ozet.hepsiDisa) return [];
    const yo = govde.ozetler;
    if(!yo || typeof yo !== 'object' || Array.isArray(yo)) return [];
    const yerel = window.__ozet.hepsiDisa();
    const canli = new Set((govde.kitaplar || []).map(k => String(k && k.id)));
    const cek = o => JSON.stringify(Object.keys(o || {}).filter(a => a !== 'g').sort().map(a => [a, o[a]]));   // damga hariç içerik
    const fark = [];
    for(const id of new Set(Object.keys(yo).concat(Object.keys(yerel)))){
      if(!canli.has(String(id))) continue;
      /* Yedekte HİÇ kaydı olmayan özet (yedekten SONRA yazılmış) zorlanmaz:
         zorlansaydı boş metinle söndürülürdü. Geri yükleme özet SİLMEZ. */
      if(!Object.prototype.hasOwnProperty.call(yo, id)) continue;
      /* Yedekteki kayıt BOŞSA (silinmiş özetin mezarı) da zorlanmaz: zorlansaydı
         sonradan yazılan özet boş metinle söndürülür, önizleme de bunu "geri
         gelecek" diye sunardı (doğrulayıcı bulgusu, v137). */
      if(!(yo[id] && (yo[id].m || yo[id].o))) continue;
      if(Object.prototype.hasOwnProperty.call(yerel, id) && cek(yo[id]) === cek(yerel[id])) continue;
      fark.push(String(id));
    }
    return fark;
  }
  async function kyYedektenBaslat(govde, tarih){
    if(!govde || typeof govde !== 'object' || !Array.isArray(govde.kitaplar)){ bildir('Yedek okunamadı — hiçbir şey yazılmadı'); return false; }
    if(window.__ozet && window.__ozet.hazirBekle) await window.__ozet.hazirBekle();
    const g = { ...govde, surum: govde.surum || kyYedekSurum() };
    const ozetVar = g.ozetler && typeof g.ozetler === 'object' && !Array.isArray(g.ozetler);
    if(!ozetVar) delete g.ozetler;
    kyBaslat(g, { kaynak: 'geri', dosyaAdi: '', kopyaTarihi: tarih, ozetZorla: kyOzetFarki(g) });
    return true;
  }

  /* ---------- v128 M4: ÖLÜ KAPAK DENETİMİ (zgo- ad alanı) ----------
     SÖZLEŞME:
     · Yalnız OpenLibrary kapakları sorulur — ölçüm (14 Eylül, 253 canlı kapak
       URL'si): ölü 24, HEPSİ covers.openlibrary.org (OL kapaklarının %12,5'i);
       books.google/1k-cdn/gr-assets tarafında 0 ölü. Kütüphanenin kapaklarının
       %76'sı OL olduğu için bu oran zamanla BÜYÜR.
     · Plasebolar ağ sorulmadan zaten ölü sayılır (oluKapakIdler) — denetim
       onları saymak için koşmak zorunda değil.
     · Denetim TEK BAŞINA HİÇBİR KAYDI DEĞİŞTİRMEZ: bulgusunu cihaz-yerel
       deftere yazar, kitap verisine ve senkrona dokunmaz. Kapağı silmek
       cazip görünüyordu ama YANLIŞ olurdu: ölü kapaklı 24 kaydın 6'sında
       ISBN yalnız kapak URL'sinin içinde duruyor (sorguIsbn onu oradan okur) —
       silmek, tazelemenin tek sorgu anahtarını yok ederdi.
     · Google kotası HARCANMAZ: bunlar HEAD istekleri, arama değil. */
  let zgoKosuyor = false, zgoDurdur = false;
  let zgoSon = null;   // { toplam, bakilan, olu, bilinmiyor, bitti }
  async function olKapakDurumu(u){
    /* olKapakOluMu yalnız "kesin ölü mü" der (yazım yolunda doğru davranış:
       emniyet yönü geçerli kapağı korumaktır). Denetim kullanıcıya SAYI
       gösterecek; "ölçülemedi"yi "canlı" diye saymak sayıyı sessizce iyimser
       yapardı — üçüncü bir durum ayrı sayılır ve ekranda ayrı yazılır. */
    const src = window.kapakSrc ? window.kapakSrc(u) : u;
    try{
      const r = await fetch(src, { method: 'HEAD', referrerPolicy: 'no-referrer' });
      return r.status === 404 ? 'olu' : (r.ok ? 'canli' : 'bilinmiyor');
    }catch(e){ return 'bilinmiyor'; }
  }
  function zgoAdaylar(){
    return (veri.kitaplar || []).filter(k => k && k.kapak
      && String(k.kapak).indexOf('covers.openlibrary.org') >= 0
      && !plaseboKapak(k.kapak));
  }
  async function oluKapakDenetle(){
    if(zgoKosuyor) return;
    zgoKosuyor = true; zgoDurdur = false;
    const adaylar = zgoAdaylar();
    const d = oluKapakOku();
    zgoSon = { toplam: adaylar.length, bakilan: 0, olu: 0, bilinmiyor: 0, bitti: false };
    zgoCiz();
    try{
      for(const k of adaylar){
        if(zgoDurdur) break;
        const s = await olKapakDurumu(k.kapak);
        if(s === 'olu'){ d[k.id] = k.kapak; zgoSon.olu++; }
        else if(s === 'bilinmiyor'){ zgoSon.bilinmiyor++; }
        else if(d[k.id]){ delete d[k.id]; }   // dirildi: eski bulgu düşer
        zgoSon.bakilan++;
        oluKapakYaz(d);
        zgoCiz();
        await bekle(120);
      }
      zgoSon.bitti = !zgoDurdur;
    }finally{
      zgoKosuyor = false;
      zgoCiz(); durumTazele();
    }
  }
  function zgoCiz(){
    const g = document.getElementById('zgoDenetimGovde');
    if(!g || !zgoSon) return;
    const s = zgoSon;
    const yuzde = s.toplam ? Math.round(s.bakilan * 100 / s.toplam) : 100;
    const plasebo = (veri.kitaplar || []).filter(k => k && plaseboKapak(k.kapak)).length;
    const toplamOlu = oluKapakIdler().size;
    if(zgoKosuyor){
      g.innerHTML =
        '<div class="zgo-satir">' + s.bakilan + ' / ' + s.toplam + ' kapak denetlendi · ' +
          s.olu + ' ölü bulundu</div>' +
        '<div class="ilerleme"><div style="width:' + yuzde + '%"></div></div>' +
        '<p class="zgo-not">Her kapak adresine tek bir HEAD isteği gidiyor — Google arama ' +
          'kotası harcanmıyor. Hiçbir kayıt değişmiyor.</p>' +
        '<div class="form-alt"><button class="btn btn-cerceve" data-act="zgo-durdur" style="flex:1">Duraklat</button></div>';
      return;
    }
    const parcalar = [s.bakilan + ' / ' + s.toplam + ' OpenLibrary kapağı denetlendi',
      s.olu + ' ölü (HTTP 404)'];
    if(plasebo) parcalar.push(plasebo + ' "kapak yok" plasebosu');
    if(s.bilinmiyor) parcalar.push(s.bilinmiyor + ' ölçülemedi (ağ) — canlı sayılmadı, ölü de sayılmadı');
    g.innerHTML =
      '<div class="zgo-satir">' + parcalar.join(' · ') +
        (s.bitti ? '' : ' (yarım — sürdürebilirsin)') + '.</div>' +
      (toplamOlu
        ? '<p class="zgo-not">Bu ' + toplamOlu + ' kayıt ekranda kapaksız görünüyor ama ' +
            '<b>kapak alanları dolu</b>: eksik sayacı onları göremiyordu ve altı alanı da dolu ' +
            'olanlar tarama kuyruğuna hiç giremiyordu. Artık girecekler.</p>'
        : '<p class="zgo-not">Ölü kapak bulunamadı — kayıtlı kapakların hepsi yükleniyor.</p>') +
      '<div class="form-alt">' +
      (s.bitti ? '' : '<button class="btn btn-cerceve" data-act="zgo-denetle" style="flex:1">Sürdür</button>') +
      (toplamOlu
        ? '<button class="btn btn-cerceve" data-act="zgo-tara" style="flex:2">Taramayı başlat</button>'
        : '') +
      '<button class="btn btn-cerceve" data-act="zg-kapat" data-ortu="zgoDenetim" style="flex:1">Kapat</button></div>';
  }

  /* ---------- tarama döngüsü ---------- */
  async function taramaBaslat(){
    if(calisiyor) return;
    let kdurum = kuyrukYukle();
    if(!kdurum || kdurum.bitti){
      /* v128 M4: ölü kapaklı kayıtlar da kuyruğa girer. Eski süzgeç yalnız
         "altı alandan biri BOŞ" diyordu; ölü kapaklı 24 kaydın 18'inin altı
         alanı da dolu görünüyordu (ölçüm) — o 18 kayıt kuyruğa hiç giremiyor,
         kaç kez taranırsa taransın düzelmiyordu. kitapSorgula'daki v74 ölü
         kontrolü zaten yerinde; eksik olan tek şey kitabın oraya ULAŞMASIYDI. */
      const olu = oluKapakIdler();
      kdurum = { sira: (veri.kitaplar || [])
          .filter(k => ALANLAR.some(a => alanBos(k, a)) || olu.has(k.id)).map(k => k.id),
        islenen: {}, bulunan: {}, red: {}, hata: {}, turSec: {}, turAtlanan: {}, bitti: false };
    }
    if(!kdurum.red) kdurum.red = {};   // v102 öncesi yarım kalmış kuyruk durumu
    if(!kdurum.turSec) kdurum.turSec = {};         // v130 öncesi kuyruk
    if(!kdurum.turAtlanan) kdurum.turAtlanan = {};
    kuyrukKaydet(kdurum);
    calisiyor = true; durdur = false;
    ortuKur('zgTarama', 'Kütüphaneyi zenginleştir');
    ac('zgTarama');
    taramaCiz(kdurum);
    try{
      if(!taksonomi){
        try{ taksonomi = await window.__ara.turler(); }
        catch(e){ taksonomi = null; }   // taksonomi yoksa tür eşlenmez (boş kalır), diğer alanlar sürer
      }
      const kalanlar = kdurum.sira.filter(id => !kdurum.islenen[id]);
      let ardArdaHata = 0;
      for(const id of kalanlar){
        if(durdur) break;
        const k = (veri.kitaplar || []).find(x => x.id === id);
        if(k){
          try{
            /* v102: dönüş {b, red} — red = kaynak bütünlüğü / doğrulama
               kapılarının reddettiği alanların gerekçeleri (md.5 "işaretle"),
               önizlemede görünür; hiçbir alan sessizce boş kalmaz. */
            const s = await kitapSorgula(k);
            if(s && s.b) kdurum.bulunan[id] = s.b;
            if(s && s.red && s.red.length) kdurum.red[id] = s.red;
            if(s && s.turAtlandi) kdurum.turAtlanan[id] = 1;
            else delete kdurum.turAtlanan[id];
            delete kdurum.hata[id];   // v128: başarı, önceki denemelerin sayacını siler
            ardArdaHata = 0;
          }catch(e){
            kdurum.hata[id] = (kdurum.hata[id] || 0) + 1;   // v128 M2: sayaç (eskiden sabit 1)
            ardArdaHata++;
            if(ardArdaHata >= 5){
              /* ağ ya da kota düşmüş: dürüst mesaj + duraklat — yarım veri yazılmaz,
                 kuyruk durumu duruyor, "Devam et" kaldığı yerden sürer */
              durdur = true;
              bildir('Kaynağa ulaşılamıyor — tarama duraklatıldı, sonra kaldığı yerden sürdürebilirsin');
            }
          }
        }
        /* v128 M2 — HATA ALAN KİTAP "İŞLENDİ" SAYILMAZ.
           Eski kodda bu damga catch'ten SONRA koşulsuz basılıyordu: kaynak
           hatası alan kitap işlenmiş sayılıyor, "Devam et" onu bir daha
           denemiyor, kuyruk "bitti" diyordu — tarama bitmiş görünürken
           kitapların %40,6'sı (ölçüm) hiç sorulmamış oluyordu.
           TAVAN: kalıcı arıza sonsuz döngüye dönmesin diye HATA_TAVAN
           denemeden sonra kitap işlenmiş sayılır ve kuyruk kapanabilir. */
        if(!k || !kdurum.hata[id] || kdurum.hata[id] >= HATA_TAVAN) kdurum.islenen[id] = 1;
        kuyrukKaydet(kdurum);
        taramaCiz(kdurum);
        if(!durdur) await bekle(ARALIK_MS);
      }
      if(kdurum.sira.every(id => kdurum.islenen[id])) kdurum.bitti = true;
      kuyrukKaydet(kdurum);
    }finally{
      calisiyor = false;
    }
    onizlemeCiz(kdurum);
  }

  /* ---------- ÖNİZLEME + UYGULAMA ---------- */
  function onizlemeOzet(kdurum){
    const alanSayi = {};
    ALANLAR.forEach(a => { alanSayi[a] = 0; });
    let kitapSayi = 0, turListeSayi = 0, turSecSayi = 0;
    const sec = kdurum.turSec || {};
    Object.entries(kdurum.bulunan).forEach(([id, b]) => {
      kitapSayi++;
      ALANLAR.forEach(a => { if(b[a] !== undefined) alanSayi[a]++; });
      /* v130: liste gelen kitapta tür bir ALAN değil, bekleyen bir SEÇİM —
         alanSayi.tur'a girmez (oraya girse "tür bulundu" der, oysa henüz
         hiçbir şey yazılacak değil). Ayrı sayılır, ayrı gösterilir. */
      if(Array.isArray(b.__turListe) && b.__turListe.length){
        turListeSayi++;
        if(sec[id] && b.__turListe.indexOf(sec[id]) >= 0) turSecSayi++;
      }
    });
    return { alanSayi, kitapSayi, turListeSayi, turSecSayi };
  }
  /* v130 — TÜR SEÇİM BLOĞU (zgt- ad alanı).
     KAAN KARARI, üç madde ve üçü de burada zorlanıyor:
     (1) hiçbiri ÖNCEDEN SEÇİLİ değil — `sec` boş başlar, çip 'secili' sınıfını
         yalnız kullanıcı dokununca alır;
     (2) seçilmeyen kitaba HİÇBİR ŞEY yazılmaz — kapı uygula()'da, burada değil
         (çizim kapı olamaz: kullanıcı paneli hiç açmadan "Uygula"ya basabilir);
     (3) BİRDEN ÇOK tür seçilemez — kayıtta tek `tur` alanı var; seçim
         üzerine YAZILIR (dizi değil skaler), seçiliye tekrar dokunmak kaldırır. */
  function turSecimHtml(kdurum){
    const kayitlar = Object.entries(kdurum.bulunan)
      .filter(([, b]) => Array.isArray(b.__turListe) && b.__turListe.length);
    if(!kayitlar.length) return '';
    const sec = kdurum.turSec || {};
    const satirlar = kayitlar.map(([id, b]) => {
      const k = (veri.kitaplar || []).find(x => x.id === id);
      if(!k) return '';
      const s0 = sec[id] || '';
      const cipler = b.__turListe.map(t =>
        '<button type="button" class="zgt-cip' + (t === s0 ? ' secili' : '') + '" ' +
          'data-act="zgt-sec" data-kid="' + escAttr(id) + '" data-tur="' + escAttr(t) + '" ' +
          'aria-pressed="' + (t === s0 ? 'true' : 'false') + '">' + esc(t) + '</button>').join('');
      return '<div class="zgt-satir" data-kid="' + escAttr(id) + '">' +
        '<div class="zgt-ad">' + esc(k.ad) + '</div>' +
        '<div class="zgt-cipler">' + cipler + '</div></div>';
    }).join('');
    const { turListeSayi, turSecSayi } = onizlemeOzet(kdurum);
    /* "Uygula" kuyruğu TEMİZLER (kuyrukTemizle) — seçilmemiş listeler de gider.
       Bu gerçek bir friksiyon: kullanıcı kararı VERMEDEN önce bilmeli, sonra
       "listem nerede" diye aramasın. Yeniden tarama ücretsiz değil (kaynak
       istekleri), ama tür hâlâ boş olduğu için kitaplar kuyruğa geri girer. */
    const kalan = turListeSayi - turSecSayi;
    return '<div class="zgt-blok">' +
      '<div class="zgt-basi">Tür seçimi — <b>' + turSecSayi + '</b> / ' + turListeSayi + ' kitapta seçtin</div>' +
      (kalan ? '<div class="zgt-kalan">Seçmediğin <b>' + kalan + '</b> kitabın türü boş kalacak; ' +
        '"Bulunanları uygula" bu listeyi kapatır, onları yeniden taraman gerekir.</div>' : '') +
      '<p class="zgt-not">Türler 1000Kitap\'ın kendi listesinden geliyor, uydurulmuyor. ' +
        'Hiçbiri önceden seçili değil: <b>seçmediğin kitaba tür yazılmaz.</b> ' +
        'Bir kitaba tek tür seçilir; seçiliye tekrar dokunursan seçim kalkar.</p>' +
      '<div class="zgt-liste">' + satirlar + '</div></div>';
  }
  /* v130 — TAKSONOMİ DÜŞTÜ, TÜR ADIMI ATLANDI.
     Eskiden bu durum SESSİZDİ: turCevir taksonomisiz '' döndürüyor, tarama
     diğer alanları dolduruyor, kullanıcı "tür bulunamadı" sanıyordu. */
  function turAtlamaHtml(kdurum){
    const n = Object.keys(kdurum.turAtlanan || {}).length;
    if(!n) return '';
    return '<div class="zgt-uyari">Tür düzeni alınamadı (1000Kitap\'a ulaşılamadı) — ' +
      '<b>' + n + '</b> kitapta tür adımı ATLANDI. Bu koşuda o kitaplara tür hiç sorulmadı; ' +
      'diğer alanlar tarandı. Bağlantı düzelince yeniden tara, bu kitaplar yeniden sorulur.</div>';
  }
  /* UYGULA: yalnız hâlâ BOŞ olan alana yazar — dolu alan (bu arada elle
     doldurulmuş olsa bile) KORUNUR; çelişen değer yazılmaz.
     v74 TEK İSTİSNA — ÖLÜ KAPAK: kapak alanı dolu görünse de OpenLibrary o
     ISBN için kapak tutmuyorsa (sorgu anında ?default=false → HTTP 404 ölçüldü)
     yeni kapak YAZILIR. Bu istisna olmadan tazeleme, asıl hedefi olan 37 kitapta
     kapağı bulup sessizce yazmadan geçerdi. İstisna YALNIZ kapak alanına ve
     YALNIZ ölü damgası taşıyan kayda uygulanır; geçerli kapak asla ezilmez. */
  function uygula(kdurum){
    window.__otoYedek && window.__otoYedek.islemOncesi('zenginleştirme taraması');   // v137
    let kitapN = 0, alanN = 0;
    Object.entries(kdurum.bulunan).forEach(([id, b]) => {
      const k = (veri.kitaplar || []).find(x => x.id === id);
      if(!k) return;
      let yazildi = false;
      ALANLAR.forEach(a => {
        /* v130 TÜR SEÇİMİ KAPISI: 1000Kitap listesi gelen kitapta tür
           OTOMATİK DEĞİL, kullanıcının seçimidir. Seçilmemiş kitaba hiçbir
           şey yazılmaz; seçim listede yoksa (bayat kuyruk) yine yazılmaz. */
        if(a === 'tur' && b.__turListe !== undefined){
          const sec = (kdurum.turSec || {})[id];
          if(!sec || b.__turListe.indexOf(sec) < 0) return;
          if(!alanBos(k, 'tur')) return;
          k.tur = sec;
          yazildi = true; alanN++;
          return;
        }
        if(b[a] === undefined) return;
        const oluKapakIstisnasi = (a === 'kapak' && b.__kapakOlu === true);
        if(!alanBos(k, a) && !oluKapakIstisnasi) return;   // DOLU ALANA DOKUNMA
        k[a] = b[a];
        yazildi = true; alanN++;
      });
      if(yazildi) kitapN++;
    });
    if(typeof depoKaydet === 'function') depoKaydet();   // parmak izi değişti → damga
    kuyrukTemizle();
    kapat('zgTarama');
    bildir(kitapN + ' kitapta ' + alanN + ' alan dolduruldu');
    if(typeof hepsiniCiz === 'function') hepsiniCiz();
    durumTazele();
  }

  /* ---------- pencereler (eklenti-enjekte, katalog.js ortuEkle deseni) ---------- */
  function ortuKur(id, baslik){
    if(document.getElementById(id)) return;
    const o = document.createElement('div');
    o.className = 'ortu'; o.id = id;
    o.innerHTML = '<div class="sheet">' +
      '<div class="tutamac"></div>' +
      '<button class="sheet-kapat" data-act="zg-kapat" data-ortu="' + id + '" aria-label="Kapat">✕</button>' +
      '<div class="sheet-baslik">' + baslik + '</div>' +
      '<div class="zg-govde" id="' + id + 'Govde"></div>' +
    '</div>';
    document.body.appendChild(o);
    // v73 onarımı (taze-göz): ortuKapat bu modülde TANIMSIZDI — fon tıklaması
    // v63'ten beri ReferenceError atıyor, zengin pencereleri fonla kapanmıyordu
    o.addEventListener('click', e => { if(e.target === o) kapat(id); });
  }
  function ac(id){
    const o = document.getElementById(id);
    if(!o) return;
    o.classList.add('acik');
    if(typeof ortuAriaKur === 'function') ortuAriaKur(o);
  }
  function kapat(id){
    const o = document.getElementById(id);
    if(o) o.classList.remove('acik');
  }

  function taramaCiz(kdurum){
    const g = document.getElementById('zgTaramaGovde');
    if(!g) return;
    const toplam = kdurum.sira.length;
    const islenen = Object.keys(kdurum.islenen).length;
    const yuzde = toplam ? Math.round(islenen * 100 / toplam) : 100;
    const { kitapSayi } = onizlemeOzet(kdurum);
    g.innerHTML =
      '<div class="zg-satir">' + islenen + ' / ' + toplam + ' kitap tarandı · ' +
        kitapSayi + ' kitapta yeni bilgi bulundu</div>' +
      '<div class="ilerleme"><div style="width:' + yuzde + '%"></div></div>' +
      '<p class="zg-not">Kaynaklara aralıklı sorulur (kota nezaketi). Durdurabilirsin — ' +
        'kaldığı yerden devam eder. Hiçbir şey şu anda YAZILMIYOR; bitince önce önizleme göreceksin.</p>' +
      '<div class="form-alt"><button class="btn btn-cerceve" data-act="zg-durdur" style="flex:1">' +
        (calisiyor ? 'Duraklat' : 'Kapat') + '</button></div>';
  }
  /* v102: kaynak bütünlüğü / doğrulama kapılarının REDDETTİĞİ alanlar.
     "Sessizce boş kalma" kusurunun panzehiri: hangi kitapta neyin neden
     yazılmadığı önizlemede yazılı durur. */
  function redBlokHtml(kdurum){
    const girisler = Object.entries(kdurum.red || {});
    if(!girisler.length) return '';
    const satirlar = girisler.map(([id, nedenler]) => {
      const k = (veri.kitaplar || []).find(x => x.id === id);
      if(!k) return '';
      return '<div class="zg-red-satir"><span class="zg-onizle-ad">' + esc(k.ad) + '</span>' +
        '<span class="zg-onizle-alan">' + nedenler.map(n => esc(n)).join(' · ') + '</span></div>';
    }).filter(Boolean).join('');
    if(!satirlar) return '';
    /* KENDİ sınıfı (zg-red-katla) — mevcut .zg-katla'yı yeniden kullanmak
       testlerin genel ".zg-katla summary" seçicisini gölgeliyordu (projenin
       "yeni UI = yeni önek" kuralı; g53 kırmızısıyla yakalandı). */
    return '<details class="zg-red-katla"><summary>Yazılmayan alanlar (' + girisler.length +
      ' kitap) — kaynak kaydın baskısı tutmadı</summary><div class="zg-red-liste">' +
      satirlar + '</div></details>';
  }
  function onizlemeCiz(kdurum){
    const g = document.getElementById('zgTaramaGovde');
    if(!g) return;
    const { alanSayi, kitapSayi } = onizlemeOzet(kdurum);
    const toplam = kdurum.sira.length;
    const islenen = Object.keys(kdurum.islenen).length;
    const hataN = Object.keys(kdurum.hata).length;
    /* v128 M2: hatalı kitapların bir kısmı HENÜZ bitmedi — "Devam et" onları
       yeniden dener. Sayıyı yazıp ne olacağını söylememek, kullanıcıya
       "bu kitaplar kayboldu" dedirtiyordu. */
    const hataMetin = hataN
      ? ' · ' + hataN + ' kitapta kaynak hatası' +
        (kdurum.bitti ? ' (yeniden denendi, kaynak vermedi)' : ' — "Devam et" onları yeniden dener')
      : '';
    if(!kitapSayi){
      g.innerHTML = '<div class="zg-satir">' + islenen + ' / ' + toplam + ' kitap tarandı' +
        (kdurum.bitti ? ' — yazılacak yeni bilgi bulunamadı' : ' (yarım — devam edebilirsin)') +
        hataMetin + '.</div>' +
        turAtlamaHtml(kdurum) +
        redBlokHtml(kdurum) +
        '<div class="form-alt">' +
        (kdurum.bitti ? '' : '<button class="btn btn-cerceve" data-act="zg-tara" style="flex:1">Devam et</button>') +
        '<button class="btn btn-cerceve" data-act="zg-kapat" data-ortu="zgTarama" style="flex:1">Kapat</button></div>';
      if(kdurum.bitti) kuyrukTemizle();
      return;
    }
    const { turListeSayi, turSecSayi } = onizlemeOzet(kdurum);
    const ozetler = ALANLAR.filter(a => alanSayi[a])
      .map(a => ALAN_AD[a] + ': <b>' + alanSayi[a] + '</b> kitap')
      .concat(turListeSayi ? ['Tür seçimi: <b>' + turSecSayi + '</b>/' + turListeSayi + ' kitap'] : [])
      .join(' · ');
    const satirlar = Object.entries(kdurum.bulunan).map(([id, b]) => {
      const k = (veri.kitaplar || []).find(x => x.id === id);
      if(!k) return '';
      const parcalar = ALANLAR.filter(a => b[a] !== undefined)
        .map(a => ALAN_AD[a] + ': ' + esc(String(b[a]).length > 34 ? String(b[a]).slice(0, 33) + '…' : b[a]));
      return '<div class="zg-onizle-satir" data-kid="' + escAttr(id) + '">' +
        '<div class="zg-onizle-ic"><span class="zg-onizle-ad">' + esc(k.ad) + '</span>' +
        '<span class="zg-onizle-alan">' + parcalar.join(' · ') + '</span></div>' +
        '<button class="zg-cikar" data-act="zg-cikar" data-kid="' + escAttr(id) + '" ' +
          'aria-label="Bu kitabı listeden çıkar">✕</button></div>';
    }).join('');
    g.innerHTML =
      '<div class="zg-satir">' + islenen + ' / ' + toplam + ' kitap tarandı' +
        (kdurum.bitti ? '' : ' (yarım — devam edebilirsin)') +
        hataMetin + '</div>' +
      '<div class="zg-ozet">' + kitapSayi + ' kitapta yeni bilgi: ' + ozetler + '</div>' +
      turAtlamaHtml(kdurum) +
      turSecimHtml(kdurum) +
      redBlokHtml(kdurum) +
      '<p class="zg-not">Yalnız BOŞ alanlar doldurulur; elle girdiğin hiçbir değere dokunulmaz. ' +
        'Tür, listesi gelen kitapta yukarıdan SEÇİLİR; liste gelmeyen kitapta Google kategorisi ' +
        '1000Kitap taksonomisine eşlenemezse boş bırakılır — uydurma tür yazılmaz.</p>' +
      '<details class="zg-katla"><summary>Tek tek gör (' + kitapSayi + ' kitap)</summary>' +
        '<div class="zg-onizle-liste">' + satirlar + '</div></details>' +
      '<div class="form-alt">' +
        (kdurum.bitti ? '' : '<button class="btn btn-cerceve" data-act="zg-tara" style="flex:1">Devam et</button>') +
        '<button class="btn btn-cerceve" data-act="zg-vazgec" style="flex:1">Vazgeç</button>' +
        '<button class="btn btn-cerceve" data-act="zg-uygula" style="flex:2">Bulunanları uygula</button>' +
      '</div>';
  }

  /* ---------- Ayarlar bölümü durumu ---------- */
  function durumTazele(){
    const el = document.getElementById('zgDurum');
    if(!el) return;
    const s = eksikSayim();
    const parcalar = ALANLAR.filter(a => s[a])
      .map(a => s[a] + ' kitapta ' + ALAN_AD[a].toLowerCase());
    /* v128 M4 — SAYAÇ ARTIK ÖLÜ KAPAKLARI DA SÖYLÜYOR.
       eksikSayim eşzamanlı koşar, ölülük ise ağ isteği ister (v74'ten beri
       yazılı "BİLİNEN SINIR"). Ölçüm (8 Eylül yedeği): sayaç "46 kitapta kapak
       eksik" diyordu, ekranda kapağı görünmeyen GERÇEK sayı 69'du — aradaki 24
       kapak alanı dolu ama adresi 404. Sayıyı burada tahmin ETMİYORUZ:
       denetimin ölçtüğü + ağsız kesin olan plasebolar ekleniyor, denetim hiç
       koşmadıysa bunu açıkça söylüyoruz. */
    const oluN = oluKapakIdler().size;
    const temel = s.toplam
      ? (parcalar.length
        ? s.toplam + ' kitabın: ' + parcalar.join(', ') + ' eksik.'
        : 'Tüm kitapların temel alanları dolu görünüyor.')
      : 'Kütüphanen boş.';
    const denetimKostu = zgoSon && zgoSon.bakilan > 0;
    el.textContent = temel + (s.toplam
      ? (oluN
          ? ' Ayrıca ' + oluN + ' kitapta kapak adresi dolu ama görsel yüklenmiyor.'
          : (denetimKostu ? '' : ' Kapak adreslerinin gerçekten yüklendiği denetlenmedi.'))
      : '');
    const dugme = document.querySelector('#ayBolumZengin [data-act="zg-tara"]');
    if(dugme){
      const kdurum = kuyrukYukle();
      dugme.textContent = (kdurum && !kdurum.bitti && Object.keys(kdurum.islenen).length)
        ? 'Taramaya devam et'
        : (kdurum && kdurum.bitti && Object.keys(kdurum.bulunan).length)
          ? 'Bulunanları gözden geçir'
          : 'Taramayı başlat';
    }
  }

  /* ---------- M2: hızlı puanlama ---------- */
  /* v72 akış revizyonu (canlı ölçüm, 412px, 195 puansız kütüphane):
     · Otomatik geçiş zaten vardı ama GÖRSEL ONAY yoktu ("geçmedi" algısı) →
       üstte SATIR İÇİ onay ("✓ Ad → 8 · Geri") — toast değil, akışın içinde.
     · GERİ salt konum hareketi: puan SİLİNMEZ (yanlış basışta panel kapansa
       bile kayıp olmaz); önceki kitabın bu-oturum puanı VURGULU gösterilir,
       yeni basış üzerine yazar. Üzerine yazma yalnız bu oturumda BENİM
       yazdıklarımda (puanYazdigim kapısı) — dışarıdan gelen puan ezilmez.
     · KAPAK: ktPlate 'iz-plate zg-pkapak' — ızgara karosu dalı; kapak yoksa
       plateKapakYedek'in mevcut AD-KAROSU yedeği. Üretici + yedek TEK yol.
     · "HATIRLAMIYORUM" = kitapta puanYok işareti (kitapNormalize, senkronlu):
       kuyruktan KALICI düşer, bitti ekranındaki listeden geri alınabilir.
       ATLA GEÇİCİ: bu turda ilerler, puan yazılmaz → sonraki açılışta döner.
     · Puan şeridi TEK SATIR: bitişik segment (gap 0, kenar dolgusuna taşan
       negatif margin) — 412px'te düğme başına >=40px dokunma hedefi. Ayrık
       10 düğme + aralıklar 412'ye 40px hedefle SIĞMAZDI (ölçüm: 8+2
       kırılıyordu); bitişik segmentte şeridin TÜM genişliği dokunma alanıdır. */
  function puanlanacaklar(){
    return (veri.kitaplar || []).filter(k => k.durum === 'bitti' && !k.puan && !k.puanYok)
      .sort((a, b) => String(b.bitisTarihi || '').localeCompare(String(a.bitisTarihi || '')));
  }
  function puanYoklular(){
    return (veri.kitaplar || []).filter(k => k.durum === 'bitti' && k.puanYok);
  }
  let puanYazdigim = new Set();   // bu oturumda yazdıklarım — geri dönüşte üzerine yazma izni
  function puanBaslat(){
    puanKuyruk = puanlanacaklar();
    puanSira = 0; puanBasi = puanKuyruk.length;
    puanYazdigim = new Set();
    // kuyruk boş ama "hatırlamıyorum" işaretli kitap varsa panel yine açılır:
    // geri alma yüzeyi kaybolmasın (bitti ekranı listeyi taşır)
    if(!puanBasi && !puanYoklular().length){ bildir('Puansız bitmiş kitap kalmadı'); return; }
    ortuKur('zgPuanOrtu', 'Hızlı puanlama');
    puanCiz_();
    ac('zgPuanOrtu');
  }
  function puanOnayHtml_(){
    if(!puanSira) return '';
    const onceki = puanKuyruk[puanSira - 1];
    const canli = (veri.kitaplar || []).find(x => x.id === onceki.id) || onceki;
    const sonuc = canli.puanYok ? 'hatırlamıyorum'
      : (canli.puan && puanYazdigim.has(canli.id)) ? String(canli.puan) : 'atlandı';
    return '<div class="zg-onay"><span class="zg-onay-metin">' +
      (sonuc === 'atlandı' ? '' : '✓ ') + esc(canli.ad) + ' → ' + sonuc + '</span>' +
      '<button class="d-link" data-act="zg-puan-geri">Geri</button></div>';
  }
  function puanCiz_(){
    const g = document.getElementById('zgPuanOrtuGovde');
    if(!g) return;
    if(puanSira >= puanKuyruk.length){
      const yoklar = puanYoklular();
      g.innerHTML = puanOnayHtml_() +
        '<div class="zg-satir">' + (puanBasi
          ? 'Bitti — ' + puanBasi + ' kitabın tümü gözden geçirildi.'
          : 'Puansız bitmiş kitap kalmadı.') + '</div>' +
        (yoklar.length
          ? '<details class="zg-katla"><summary>Hatırlamıyorum dediklerin (' + yoklar.length + ')</summary>' +
            '<div class="zg-onizle-liste">' + yoklar.map(k =>
              '<div class="zg-onizle-satir"><div class="zg-onizle-ic">' +
              '<span class="zg-onizle-ad">' + esc(k.ad) + '</span></div>' +
              '<button class="zg-cikar" data-act="zg-puanyok-geri" data-id="' + escAttr(k.id) + '">Geri al</button>' +
              '</div>').join('') + '</div></details>'
          : '') +
        '<div class="form-alt"><button class="btn btn-cerceve" data-act="zg-kapat" data-ortu="zgPuanOrtu" style="flex:1">Kapat</button></div>';
      return;
    }
    const k = puanKuyruk[puanSira];
    const canli = (veri.kitaplar || []).find(x => x.id === k.id) || k;
    const mevcutPuan = puanYazdigim.has(k.id) ? canli.puan : null;
    // yardımcı bilgi: yıl + sayfa + tür — yıllar önce okunan kitabı hatırlatır
    const alt = [
      k.bitisTarihi ? String(k.bitisTarihi).slice(0, 4) + ' yılında bitti' : '',
      k.sayfa > 0 ? k.sayfa + ' sayfa' : '',
      k.tur ? turGoster(k.tur) : ''
    ].filter(Boolean).join(' · ');
    g.innerHTML = puanOnayHtml_() +
      '<div class="zg-sayac-satir"><span class="zg-sayac">' + (puanSira + 1) + ' / ' + puanBasi + '</span>' +
        '<span class="zg-kalan">kalan ' + (puanKuyruk.length - puanSira) + '</span></div>' +
      '<div class="zg-kitap">' + (typeof ktPlate === 'function' ? ktPlate(k, 'iz-plate zg-pkapak') : '') +
        '<div class="zg-kitap-ic"><span class="zg-kitap-ad">' + esc(k.ad) + '</span>' +
        (k.yazar ? '<span class="zg-kitap-yazar">' + esc(k.yazar) + '</span>' : '') +
        (alt ? '<span class="zg-kitap-alt">' + esc(alt) + '</span>' : '') +
        '</div></div>' +
      '<div class="zg-puan-secim">' + Array.from({ length: 10 }, (_, i) =>
        '<button class="zg-puan-btn' + (mevcutPuan === i + 1 ? ' zg-secili' : '') +
        '" data-act="zg-puan" data-v="' + (i + 1) + '"' +
        ' aria-pressed="' + (mevcutPuan === i + 1 ? 'true' : 'false') + '"' +
        '>' + (i + 1) + '</button>').join('') + '</div>' +
      '<div class="zg-eylem"><button class="zg-sessiz" data-act="zg-atla">Atla</button>' +
        '<button class="zg-sessiz' + (canli.puanYok ? ' zg-secili-metin' : '') +
        '" data-act="zg-puan-yok">Hatırlamıyorum</button></div>';
    if(typeof ktPlateHata === 'function') ktPlateHata(g);
  }
  function puanVer(p){
    const k = puanKuyruk && puanKuyruk[puanSira];
    if(!k) return;
    const canli = (veri.kitaplar || []).find(x => x.id === k.id);
    // üzerine yazma yalnız BU oturumda benim yazdığım puanda (geri → düzeltme);
    // dışarıdan (detay, başka cihaz) gelen puan ezilmez — bayat-kuyruk koruması
    if(canli && p >= 1 && p <= 10 && (!canli.puan || puanYazdigim.has(canli.id))){
      canli.puan = p;
      canli.puanYok = false;   // puan verildiyse "hatırlamıyorum" işareti düşer
      canli.g = Date.now();    // kullanıcı eylemi — açık damga (d-puan ile aynı kalıp)
      puanYazdigim.add(canli.id);
      if(typeof depoKaydet === 'function') depoKaydet();
    }
    puanSira++;
    puanCiz_();
  }
  function puanYokVer(){
    const k = puanKuyruk && puanKuyruk[puanSira];
    if(!k) return;
    const canli = (veri.kitaplar || []).find(x => x.id === k.id);
    if(canli && (!canli.puan || puanYazdigim.has(canli.id))){
      canli.puan = null;       // geri dönülüp fikir değişmişse bu-oturum puanı düşer
      canli.puanYok = true;
      canli.g = Date.now();
      if(typeof depoKaydet === 'function') depoKaydet();
    }
    puanSira++;
    puanCiz_();
  }
  function puanGeri(){
    // salt konum: veri değişmez — önceki ekran mevcut işaretiyle (vurgulu) gelir
    if(puanSira > 0){ puanSira--; puanCiz_(); }
  }
  function puanYokGeri(id){
    const canli = (veri.kitaplar || []).find(x => x.id === id);
    if(canli && canli.puanYok){
      canli.puanYok = false;   // işaret kalkar; sonraki başlatmada kuyruğa döner
      canli.g = Date.now();
      if(typeof depoKaydet === 'function') depoKaydet();
    }
    puanCiz_();
  }

  /* ---------- Sırayla özet yazma (v79 M4) ----------
     Hızlı puanlamanın (v72) METİN hali. DEĞERLENDİRME: puan tek dokunuş, özet
     düşünmek + yazmak ister — aynı RİTİM kurulamaz; ama akışın değeri ritim
     değil GEZİNME maliyetini sıfırlamak: 239 bitmiş kitapta "listeden kitap
     seç + detay aç + bölüme in + kapat" döngüsü asıl işkence. Burada kitap
     kartı + tek metin kutusu + "Kaydet ve sonraki". Bu yüzden KURULDU.
     Farklar: 1-10 şeridi yerine textarea; "Hatırlamıyorum" muadili YOK —
     kalıcı "özet yazmayacağım" işareti kanıtlanmamış ihtiyaç, Atla geçicidir
     (kitap sonraki oturumda kuyruğa döner). Sınıflar zg- ailesinde: aynı
     eklentinin kardeş ekranı; zgOzetOrtu tembel kurulur (ortuKur), puan
     paneli açık değilken DOM'da yoktur — test seçicileri çakışmaz.
     v80: özet METNİ artık kitap kaydında değil — IndexedDB + bellek dizini
     (window.__ozet). Kitapta yalnız işaret: ozetVar/ozetUzunluk/ozetG.
     Okuma __ozet.oku(id) (senkron, bellekten), yazma __ozet.kaydet(id, metin)
     (async; işaretleri + depoKaydet'i KENDİ basar, k.g BASILMAZ — özet ayrı
     kanal). */
  let ozKuyruk = null, ozSira = 0, ozBasi = 0;
  let ozYazdigim = new Set();   // bu oturumda yazdıklarım — geri dönüşte düzeltme izni
  function ozetsizler(){
    return (veri.kitaplar || []).filter(k => k.durum === 'bitti' && !k.ozetVar)
      .sort((a, b) => String(b.bitisTarihi || '').localeCompare(String(a.bitisTarihi || '')));
  }
  function ozetBaslat(){
    ozKuyruk = ozetsizler();
    ozSira = 0; ozBasi = ozKuyruk.length;
    ozYazdigim = new Set();
    if(!ozBasi){ bildir('Özetsiz bitmiş kitap kalmadı'); return; }
    ortuKur('zgOzetOrtu', 'Sırayla özet');
    ozetCiz_();
    ac('zgOzetOrtu');
  }
  function ozetOnayHtml_(){
    if(!ozSira) return '';
    const onceki = ozKuyruk[ozSira - 1];
    const canli = (veri.kitaplar || []).find(x => x.id === onceki.id) || onceki;
    const yazdim = canli.ozetVar && ozYazdigim.has(canli.id);
    return '<div class="zg-onay"><span class="zg-onay-metin">' +
      (yazdim ? '✓ ' : '') + esc(canli.ad) + ' → ' + (yazdim ? 'kaydedildi' : 'atlandı') + '</span>' +
      '<button class="d-link" data-act="zg-oz-geri">Geri</button></div>';
  }
  function ozetCiz_(){
    const g = document.getElementById('zgOzetOrtuGovde');
    if(!g) return;
    if(ozSira >= ozKuyruk.length){
      g.innerHTML = ozetOnayHtml_() +
        '<div class="zg-satir">Bitti — bu oturumda ' + ozBasi + ' kitap gözden geçirildi.</div>' +
        '<div class="form-alt"><button class="btn btn-cerceve" data-act="zg-kapat" data-ortu="zgOzetOrtu" style="flex:1">Kapat</button></div>';
      return;
    }
    const k = ozKuyruk[ozSira];
    const alt = [
      k.bitisTarihi ? String(k.bitisTarihi).slice(0, 4) + ' yılında bitti' : '',
      k.sayfa > 0 ? k.sayfa + ' sayfa' : '',
      k.tur ? turGoster(k.tur) : ''
    ].filter(Boolean).join(' · ');
    g.innerHTML = ozetOnayHtml_() +
      '<div class="zg-sayac-satir"><span class="zg-sayac">' + (ozSira + 1) + ' / ' + ozBasi + '</span>' +
        '<span class="zg-kalan">kalan ' + (ozKuyruk.length - ozSira) + '</span></div>' +
      '<div class="zg-kitap">' + (typeof ktPlate === 'function' ? ktPlate(k, 'iz-plate zg-pkapak') : '') +
        '<div class="zg-kitap-ic"><span class="zg-kitap-ad">' + esc(k.ad) + '</span>' +
        (k.yazar ? '<span class="zg-kitap-yazar">' + esc(k.yazar) + '</span>' : '') +
        (alt ? '<span class="zg-kitap-alt">' + esc(alt) + '</span>' : '') +
        '</div></div>' +
      '<textarea class="zg-oz-metin" id="zgOzMetin" rows="7" maxlength="10000"' +
        ' placeholder="Bu kitap sana ne bıraktı? Ana fikri, kendi değerlendirmen…"></textarea>' +
      '<div class="zg-eylem"><button class="btn btn-cerceve btn-kucuk" data-act="zg-oz-kaydet">Kaydet ve sonraki</button>' +
        '<button class="zg-sessiz" data-act="zg-oz-atla">Atla</button></div>';
    if(typeof ktPlateHata === 'function') ktPlateHata(g);
    const ta = document.getElementById('zgOzMetin');
    if(ta){
      if(ozYazdigim.has(k.id)) ta.value = window.__ozet.oku(k.id);   // geri dönüşte düzeltme (v80: metin bellek dizininden)
      ta.focus();
    }
  }
  function ozetYaz(){
    const k = ozKuyruk && ozKuyruk[ozSira];
    if(!k) return;
    const ta = document.getElementById('zgOzMetin');
    const metin = ta ? ta.value.trim() : '';
    const canli = (veri.kitaplar || []).find(x => x.id === k.id);
    /* boş metinle "Kaydet" = Atla (yazmadan geç); üzerine yazma yalnız BU
       oturumda benim yazdığım özette — dışarıdan (detay, başka cihaz) gelen
       özet ezilmez (puanVer bayat-kuyruk koruması kalıbı).
       v80: yazım async — __ozet.kaydet işaretleri (ozetVar/ozetUzunluk/ozetG)
       + depoKaydet'i KENDİ basar; k.g BASILMAZ. BAŞARISIZSA aynı ekranda
       kalınır ki metin kaybolmasın. */
    if(canli && metin && (!canli.ozetVar || ozYazdigim.has(canli.id))){
      window.__ozet.kaydet(canli.id, metin).then(tamam => {
        if(tamam){
          ozYazdigim.add(canli.id);
          ozSira++;
          ozetCiz_();
        }else{
          bildir('Özet kaydedilemedi — cihaz depolama alanını kontrol et');
        }
      });
      return;
    }
    ozSira++;
    ozetCiz_();
  }
  function ozetGeri(){
    // salt konum: veri değişmez (puanGeri kalıbı)
    if(ozSira > 0){ ozSira--; ozetCiz_(); }
  }

  /* ---------- M3: bitiş yılı atama ---------- */
  function tarihsizler(){
    return (veri.kitaplar || []).filter(k => k.durum === 'bitti' && !k.bitisTarihi);
  }
  function tarihBaslat(){
    tarihKuyruk = tarihsizler();
    tarihSira = 0;
    if(!tarihKuyruk.length){ bildir('Bitiş tarihi eksik bitmiş kitap kalmadı'); return; }
    ortuKur('zgTarihOrtu', 'Bitiş yılı ata');
    tarihCiz_();
    ac('zgTarihOrtu');
  }
  function tarihCiz_(){
    const g = document.getElementById('zgTarihOrtuGovde');
    if(!g) return;
    if(tarihSira >= tarihKuyruk.length){
      g.innerHTML = '<div class="zg-satir">Bitti — kalan kitap yok.</div>' +
        '<div class="form-alt"><button class="btn btn-cerceve" data-act="zg-kapat" data-ortu="zgTarihOrtu" style="flex:1">Kapat</button></div>';
      return;
    }
    const k = tarihKuyruk[tarihSira];
    const buYil = new Date().getFullYear();
    g.innerHTML =
      '<div class="zg-sayac">' + (tarihSira + 1) + ' / ' + tarihKuyruk.length + '</div>' +
      '<div class="zg-kitap">' + (typeof ktPlate === 'function' ? ktPlate(k, 'p-mini') : '') +
        '<div class="zg-kitap-ic"><span class="zg-kitap-ad">' + esc(k.ad) + '</span>' +
        (k.yazar ? '<span class="zg-kitap-yazar">' + esc(k.yazar) + '</span>' : '') +
        '</div></div>' +
      '<p class="zg-not">Hangi YIL bitirdin? Gün/ay uydurulmaz — kayda yılın ilk günü yazılır, ' +
        'yıl istatistikleri ve yıl raporu doğru çalışır.</p>' +
      '<div class="zg-yil-izgara">' + Array.from({ length: YIL_SAYISI }, (_, i) => {
        const y = buYil - i;
        return '<button class="zg-yil-btn" data-act="zg-yil" data-v="' + y + '">' + y + '</button>';
      }).join('') + '</div>' +
      '<div class="zg-eylem"><button class="zg-sessiz" data-act="zg-atla-tarih">Atla</button></div>';
    if(typeof ktPlateHata === 'function') ktPlateHata(g);
  }
  function yilVer(y){
    const k = tarihKuyruk && tarihKuyruk[tarihSira];
    if(!k) return;
    const canli = (veri.kitaplar || []).find(x => x.id === k.id);
    if(canli && !canli.bitisTarihi && y >= 1900 && y <= new Date().getFullYear()){
      canli.bitisTarihi = y + '-01-01';
      canli.g = Date.now();
      if(typeof depoKaydet === 'function') depoKaydet();
    }
    tarihSira++;
    tarihCiz_();
  }

  /* ========== DOSYADAN YÜKLE (dy-, v109) — TEK GİRİŞ, YEDİ VARIŞ ==========
     Ayarlar ▸ İçe aktar'da YEDİ ayrı başlık + yedi paragraf vardı (ölçüldü:
     1737px = 2,2 ekran, 2511 karakter açıklama, 8 düğme, 5 ayrı gizli dosya
     girdisi, 4 neredeyse birebir *DosyaKur kopyası) ve hepsi AYNI cümleyi
     kuruyordu: dosya seç → ne olacağını gör → onayla.

     BİRLEŞEN ŞEY GİRİŞ; BORULAR BİRLEŞMEDİ. Önizleme pencereleri
     (zgTurIceOrtu / zgAdTrOrtu / zgOzetIceOrtu / zgNotIceOrtu / kyOrtu),
     plan kurucular, kapılar ve yazım yolları AYNEN duruyor — bu modül yalnız
     hangisinin çalışacağını seçiyor. Riski ve test maliyetini bir kata
     düşüren karar bu.

     ALGILAMA + ONAY (Kaan kararı). Dosya kendini kök anahtarından söyler,
     kullanıcı doğrular. Saf algılama YETMEZDİ: `{kitaplar}` gövdesi hem
     "birleştir" (yalnız ekler) hem "tam değiştir" (dosyada olmayanı siler)
     için geçerli ve hangisinin istendiği DOSYADAN ÇIKARILAMAZ — o kullanıcı
     niyeti. Orada algılama karar VERMEZ, sorar; yıkıcı olmayan seçenek önce
     ve birincil düğme olarak durur. Saf tür seçici de yetmezdi: yanlış türü
     seçen kullanıcı bugün ancak dosyayı verdikten sonra "bu dosyada X yok"
     duyuyordu.

     KADEME (Kaan kararı: "ekler ve düzeltir" / "değiştirir ve silebilir").
     Tek giriş olunca kademe iki düğme grubu olamaz — onay KARTININ iki
     görünümüne indi: silen borular (not dosyası, tam değiştirme) ayrı zeminli
     uyarı şeridi taşır ve neyin silineceğini onaydan önce yazar. */
  const DY_TANIM = {
    tur: { ad: 'Tür listesi', anahtar: 'tur', birim: 'kayıt', siler: false,
      dugme: 'Türleri oku',
      yazar: 'kayıtların yalnız TÜR alanını (1000Kitap düzenine göre doğrulanır)',
      dokunmaz: 'puan, sayfa, durum, not — başka hiçbir alan',
      calistir: d => iceOku(ICE_TUR, d) },
    adTr: { ad: 'Türkçe ad listesi', anahtar: 'adTr', birim: 'kayıt', siler: false,
      dugme: 'Türkçe adları oku',
      yazar: 'kayıtların yalnız TÜRKÇE AD alanını',
      dokunmaz: 'kitabın adı, türü, puanı, notları — başka hiçbir alan',
      calistir: d => iceOku(ICE_ADTR, d) },
    ozet: { ad: 'Özet dosyası', anahtar: 'ozet', birim: 'kayıt', siler: false,
      dugme: 'Özetleri oku',
      yazar: 'kayıtların ÖZET ve (varsa) ONTOLOJİ alanlarını',
      dokunmaz: 'puan, notlar, durum — başka hiçbir alan',
      calistir: d => iceOku(ICE_OZET, d) },
    not: { ad: 'Not dosyası', anahtar: 'not', birim: 'satır', siler: true, geriAl: false,
      dugme: 'Notları oku',
      yazar: 'dosyada geçen kitaplara not ve alıntı',
      dokunmaz: 'elle girdiğin, paylaşımdan ve Goodreads\'ten gelen notlar; dosyada aynen duran notlar ' +
        '(yıldız, fikir etiketi, tekrar durumu korunur)',
      silme: 'dosyada geçen kitapların daha önce BU YOLDAN gelen (dosya işaretli) ama dosyadan ÇIKMIŞ ' +
        'notları kaldırılır; metni değişen tek not yerinde güncellenir.',
      calistir: d => iceNotOku(d) },
    birlestir: { ad: 'JSON yedeği — birleştir', anahtar: 'kitaplar', birim: 'kitap', siler: false,
      dugme: 'Birleştir (yalnız ekler)',
      yazar: 'dosyadaki kitaplardan rafta OLMAYANLARI',
      dokunmaz: 'mevcut kayıtlar; aynı kitap (ad + yazar) iki kez eklenmez',
      calistir: d => window.__iceAktarma.json(d) },
    degistir: { ad: 'JSON yedeği — tam değiştir', anahtar: 'kitaplar', birim: 'kitap',
      siler: true, geriAl: true,
      dugme: 'Tam değiştir',
      yazar: 'dosyayı kütüphanenin YENİ HÂLİ sayar: dosyadaki kayıtlar yazılır',
      dokunmaz: 'yalnız damgası daha yeni olan özetler korunur',
      silme: 'dosyada OLMAYAN kayıt silinir.',
      calistir: d => kyOku(d) },
    goodreads: { ad: 'Goodreads CSV', anahtar: null, birim: '', siler: false,
      dugme: 'Goodreads kitaplarını al',
      yazar: 'rafları, puanları, tarihleri ve yorumlarıyla YENİ kitapları',
      dokunmaz: 'mevcut kayıtlar; rafta olan kitap atlanır',
      calistir: d => window.__iceAktarma.goodreads(d) }
  };
  const DY_JSON_SIRA = ['tur', 'adTr', 'ozet', 'not'];
  /* Kök anahtardan tanır. Dönüş: { bulunan: [{tip, sayi}], hata }.
     Birden çok anahtar taşıyan dosya birden çok seçenek üretir — uydurma
     öncelik sırası koymaktansa SORMAK doğru. */
  function dyTani(metin){
    const ham = String(metin || ''), ilk = ham.trim().charAt(0);
    /* "geçerli bir JSON değil" cümlesi yalnız JSON OLMAYA ÇALIŞAN dosyaya
       söylenir; noktalı virgüllü bir CSV'ye JSON'dan söz etmek yanıltıcı. */
    const jsonDenendi = ilk === '{' || ilk === '[';
    let g = null;
    try{ g = JSON.parse(ham); }catch(e){ g = null; }
    if(g && typeof g === 'object' && !Array.isArray(g)){
      const bulunan = [];
      /* Dizinin BOŞ olması tanımayı bozmaz — boş listeye ne diyeceğini borunun
         KENDİSİ biliyor ("boş not dizisi", "dosyada hiç kitap yok — tam
         değiştirme kütüphaneyi boşaltırdı"). Kapıda eleseydik o dürüst
         mesajların yerini genel bir "tanımadım" alırdı. */
      for(const t of DY_JSON_SIRA){
        const d = g[DY_TANIM[t].anahtar];
        if(Array.isArray(d)) bulunan.push({ tip: t, sayi: d.length });
      }
      /* {kitaplar} BELİRSİZ: yıkıcı olmayan seçenek ÖNCE (varsayılan birleştir) */
      if(Array.isArray(g.kitaplar)){
        bulunan.push({ tip: 'birlestir', sayi: g.kitaplar.length });
        bulunan.push({ tip: 'degistir', sayi: g.kitaplar.length });
      }
      /* v139: yazarsız kayıtlar ÖNİZLEMEDE adıyla söylenir. Birleştir onları
         EKLEMEZ, Tam değiştir dosyayı hiç kabul etmez (kyDogrula) — iki yol
         aynı kuralı uygular (13 Kasım: Birleştir kabul edip Tam değiştir
         reddediyordu). */
      const yazarsiz = Array.isArray(g.kitaplar)
        ? g.kitaplar.filter(k => k && typeof k === 'object' && String(k.ad || '').trim() && !String(k.yazar || '').trim())
            .map(k => String(k.ad).trim())
        : [];
      return { bulunan, hata: bulunan.length ? '' : 'liste-yok', yazarsiz };
    }
    /* JSON değil → Goodreads CSV mi? goodreadsAktar'ın KENDİ kapısının aynısı:
       Title + Author sütunları şart. Başlık ilk satırda; satır sonu biçimine
       bağlanmamak için başın ilk 2 KB'sine bakılır. */
    const bas = ham.slice(0, 2048);
    if(bas.indexOf('Title') >= 0 && bas.indexOf('Author') >= 0)
      return { bulunan: [{ tip: 'goodreads', sayi: 0 }], hata: '' };
    return { bulunan: [], hata: jsonDenendi ? 'json-degil' : 'liste-yok' };
  }
  let dyDosya = null;         // onay anına kadar bekleyen dosya (File)
  function dyKapat(){
    dyDosya = null;
    const k = document.getElementById('dyKarar');
    if(k){ k.hidden = true; k.innerHTML = ''; }
  }
  function dyKararCiz(dosyaAdi, sonuc){
    const k = document.getElementById('dyKarar');
    if(!k) return;
    k.hidden = false;
    if(!sonuc.bulunan.length){
      /* Mesaj METNİ değişmedi: bozuk JSON aynı cümleyi duyurur (g56 kilidi). */
      bildir(sonuc.hata === 'json-degil'
        ? 'Dosya okunamadı — geçerli bir JSON değil'
        : 'Bu dosyada tanıdığım bir liste yok');
      k.innerHTML =
        '<div class="dy-tani">' + esc(dosyaAdi) + ' — <b>tanıyamadım</b>. Hiçbir şey yazılmadı.</div>' +
        '<div class="dy-ne">Beklenen biçimler: <b>{ "tur": [...] }</b> · <b>{ "adTr": [...] }</b> · ' +
        '<b>{ "ozet": [...] }</b> · <b>{ "not": [...] }</b> · <b>{ "kitaplar": [...] }</b> (uygulamanın ' +
        'JSON yedeği) · Goodreads dışa aktarımının CSV\'si (Title + Author sütunlu).</div>' +
        '<div class="ay-eylem"><button class="btn btn-cerceve" data-act="dy-vazgec">Kapat</button></div>';
      return;
    }
    const cok = sonuc.bulunan.length > 1;
    const ilk = DY_TANIM[sonuc.bulunan[0].tip];
    const sayi = sonuc.bulunan[0].sayi;
    k.innerHTML =
      '<div class="dy-tani">' + esc(dosyaAdi) + ' — ' +
        (cok
          ? '<b>' + esc(sayi) + ' kitaplık JSON yedeği</b>. İki şey yapabilirim, hangisi?'
          : '<b>' + esc(ilk.ad) + '</b> tanıdım' +
            (sayi ? ' — ' + esc(sayi) + ' ' + esc(ilk.birim) + '.' : '.')) +
      '</div>' +
      sonuc.bulunan.map(b => {
        const t = DY_TANIM[b.tip];
        return '<div class="dy-secenek' + (t.siler ? ' dy-siler' : '') + '">' +
          (cok ? '<div class="dy-ad">' + esc(t.ad) + '</div>' : '') +
          '<div class="dy-ne"><b>Yazar:</b> ' + esc(t.yazar) + '<br><b>Dokunmaz:</b> ' + esc(t.dokunmaz) + '</div>' +
          (t.siler
            ? '<div class="dy-uyari">Bu işlem SİLME içerir — ' + esc(t.silme) + ' ' +
              (t.geriAl ? 'Yazımdan hemen önce anlık kopya alınır, tek adımda geri alınabilir.'
                        : 'Geri alınamaz.') + '</div>'
            : '') +
          ((b.tip === 'birlestir' || b.tip === 'degistir') && (sonuc.yazarsiz || []).length
            ? '<div class="dy-uyari dy-yazarsiz">' + esc(sonuc.yazarsiz.length) + ' kayıtta yazar yok: ' +
              esc(sonuc.yazarsiz.slice(0, 5).join(', ')) + (sonuc.yazarsiz.length > 5 ? ' …' : '') + ' — ' +
              (b.tip === 'birlestir' ? 'bu kayıtlar EKLENMEZ.' : 'tam değiştirme dosyayı kabul etmez (düğme nedenleri listeler, hiçbir şey yazmaz).') + '</div>'
            : '') +
          /* Hepsi ÇERÇEVELİ (g29/g30/g48: pencere başına TEK birincil, o da
             "JSON indir"). Zaten doğrusu bu: kart bir SORU soruyor, iki varış
             da eşit derecede geçerli. Öneri düğme dolgusuyla değil SIRAYLA
             (yıkıcı olmayan önce) ve silenin uyarı şeridiyle anlatılıyor. */
          /* v139: düğme AÇIK kalır (pasif yapmak denendi, geri alındı): basınca
             doğrulama penceresi reddin TÜM nedenlerini adlarıyla listeler (g95-a
             bu akışı sınar); önizleme uyarısı bunu önceden söyler. */
          '<button class="btn btn-cerceve" data-act="dy-calistir" data-v="'
            + b.tip + '">' + esc(t.dugme) + '</button>' +
          '</div>';
      }).join('') +
      '<div class="ay-eylem"><button class="btn btn-cerceve" data-act="dy-vazgec">Vazgeç</button></div>';
  }
  function dyDosyaKur(){
    let g = document.getElementById('dyDosya');
    if(!g){
      g = document.createElement('input');
      g.type = 'file'; g.id = 'dyDosya';
      g.accept = '.json,.csv,application/json,text/csv'; g.hidden = true;
      /* Girdi örtü ağacının DIŞINDA durur (g30 kilidi): pencere içinde kalsaydı
         üstüne ikinci pencere açılınca inert kapsayıcıya düşer, .click() yutulurdu. */
      document.body.appendChild(g);
    }
    if(!g.__zgBagli){   // dinleyici BİR kez bağlanır — her tıklamada çoğalmasın
      g.__zgBagli = true;
      g.addEventListener('change', async e => {
        const f = e.target.files && e.target.files[0];
        e.target.value = '';   // aynı dosya ikinci kez seçilebilsin
        if(!f) return;
        dyDosya = f;
        let metin = '';
        try{ metin = await f.text(); }catch(err){ metin = ''; }
        dyKararCiz(f.name || 'dosya', dyTani(metin));
      });
    }
    return g;
  }
  function dyCalistir(tip){
    const t = DY_TANIM[tip], d = dyDosya;
    if(!t || !d) return;
    dyKapat();                 // kart kapanır; sıra borunun KENDİ önizlemesinde
    t.calistir(d);
  }

  /* ---------- bağlama ---------- */
  const CSS = [
    '.dy-karar{margin-top:12px;border:1px solid var(--kontur);border-radius:var(--r-md);padding:12px 13px}',
    '.dy-tani{font-size:.88rem;color:var(--paper);line-height:1.5}',
    '.dy-tani b{font-variant-numeric:tabular-nums}',
    '.dy-secenek{margin-top:12px}',
    '.dy-secenek + .dy-secenek{border-top:1px solid var(--kontur);padding-top:12px}',
    '.dy-ad{font-size:.85rem;color:var(--paper);font-weight:600;margin-bottom:4px}',
    '.dy-ne{font-size:.8rem;color:var(--muted);line-height:1.55;margin-bottom:8px}',
    '.dy-ne b{color:var(--paper);font-weight:600}',
    /* silme kademesi: AYRI ZEMİN (Kaan kararı) — sayılar onaydan önce yazılı */
    '.dy-uyari{font-size:.8rem;color:var(--drop);line-height:1.5;margin-bottom:8px;' +
      'background:color-mix(in srgb,var(--drop) 9%,transparent);border-radius:var(--r-ic);padding:8px 10px}',
    '.dy-secenek .btn{width:100%}',
    '.zg-satir{font-size:.9rem;color:var(--paper);margin:10px 0 8px;font-variant-numeric:tabular-nums}',
    '.zg-ozet{font-size:.85rem;color:var(--muted);margin:8px 0;line-height:1.5}',
    '.zg-ozet b{color:var(--paper);font-variant-numeric:tabular-nums}',
    '.zg-not{font-size:.8rem;color:var(--muted);margin-top:10px;line-height:1.5}',
    /* zgt- (v130): tür seçim çipleri — yeni UI, yeni önek (mevcut .zg-* ve
       .vm-cip seçicileri gölgelenmesin). */
    '.zgt-blok{margin-top:12px;border:1px solid var(--kontur);border-radius:var(--r-md);padding:12px}',
    '.zgt-basi{font-size:.9rem;color:var(--paper);margin-bottom:4px}',
    '.zgt-basi b{font-variant-numeric:tabular-nums}',
    '.zgt-not{font-size:.8rem;color:var(--muted);line-height:1.55;margin:0 0 10px}',
    '.zgt-not b{color:var(--paper);font-weight:600}',
    '.zgt-liste{max-height:46vh;overflow:auto}',
    '.zgt-satir{padding:8px 0}',
    '.zgt-satir + .zgt-satir{border-top:1px solid var(--kontur)}',
    '.zgt-ad{font-size:.85rem;color:var(--paper);margin-bottom:6px}',
    '.zgt-cipler{display:flex;flex-wrap:wrap;gap:6px}',
    '.zgt-cip{min-height:40px;padding:6px 12px;font-size:.8rem;border-radius:999px;' +
      'border:1px solid var(--kontur);background:transparent;color:var(--muted);cursor:pointer}',
    '.zgt-cip.secili{background:var(--brass);border-color:var(--brass);color:var(--uzeri);font-weight:600}',
    '.zgt-kalan{font-size:.8rem;color:var(--muted);line-height:1.5;margin:0 0 8px}',
    '.zgt-kalan b{color:var(--paper);font-variant-numeric:tabular-nums}',
    '.zgt-uyari{font-size:.8rem;color:var(--drop);line-height:1.5;margin:8px 0;' +
      'background:color-mix(in srgb,var(--drop) 9%,transparent);border-radius:var(--r-ic);padding:8px 10px}',
    '.zgt-uyari b{font-variant-numeric:tabular-nums}',
    /* zgo- (v128): ölü kapak denetimi — zg- reçetesinin AYRI kopyası
       (yeni UI = yeni önek; testlerin genel .zg-* seçicileri gölgelenmesin) */
    '.zgo-satir{font-size:.9rem;color:var(--paper);margin:10px 0 8px;font-variant-numeric:tabular-nums}',
    '.zgo-not{font-size:.8rem;color:var(--muted);margin-top:10px;line-height:1.5}',
    '.zgo-not b{color:var(--paper)}',
    /* ky- (v100): kütüphane dosyası önizleme / hata / geri al kartı — zg-
       reçetesinin ayrı kopyası (yeni UI = yeni önek; testlerin genel
       seçicileri gölgelenmesin) */
    '.ky-ozet{font-size:.85rem;color:var(--muted);margin:8px 0;line-height:1.5}',
    '.ky-ozet b{color:var(--paper);font-variant-numeric:tabular-nums}',
    '.ky-uyari{font-size:.8rem;line-height:1.5;margin-top:10px;padding:10px 12px;border:1px solid var(--kontur);border-left:3px solid var(--brass);border-radius:var(--r-md);color:var(--paper)}',
    '.ky-hata{font-size:.85rem;line-height:1.5;margin:8px 0;padding-left:18px;color:var(--paper)}',
    '.ky-katla{margin-top:12px;border:1px solid var(--kontur);border-radius:var(--r-md)}',
    '.ky-katla summary{list-style:none;cursor:pointer;padding:10px 14px;font-size:.85rem;color:var(--muted)}',
    '.ky-katla summary::-webkit-details-marker{display:none}',
    '.ky-liste{padding:0 14px 10px;max-height:44vh;overflow-y:auto}',
    '.ky-satir{padding:9px 0;border-bottom:1px solid var(--cizgi)}',
    '.ky-ad{display:block;font-family:var(--serif);font-weight:600;font-size:.9rem}',
    '.ky-alan{display:block;font-size:.75rem;color:var(--muted);margin-top:2px}',
    '.ky-geri{margin-top:12px;padding:10px 12px;border:1px solid var(--kontur);border-radius:var(--r-md);font-size:.8rem;color:var(--muted);line-height:1.5}',
    '.ky-geri b{color:var(--paper)}',
    '.ky-geri .btn{margin-top:8px}',
    '.ky-geri[hidden]{display:none}',
    '.zg-katla{margin-top:12px;border:1px solid var(--kontur);border-radius:var(--r-md)}',
    '.zg-red-katla{margin-top:12px;border:1px solid var(--kontur);border-radius:var(--r-md)}',
    '.zg-red-katla summary{list-style:none;cursor:pointer;padding:10px 14px;font-size:.85rem;color:var(--muted)}',
    '.zg-red-katla summary::-webkit-details-marker{display:none}',
    '.zg-red-liste{padding:0 14px 10px;max-height:40vh;overflow-y:auto}',
    '.zg-red-satir{padding:9px 0;border-bottom:1px solid var(--cizgi)}',
    '.zg-katla summary{list-style:none;cursor:pointer;padding:10px 14px;font-size:.85rem;color:var(--muted)}',
    '.zg-katla summary::-webkit-details-marker{display:none}',
    '.zg-onizle-liste{padding:0 14px 10px;max-height:44vh;overflow-y:auto}',
    '.zg-onizle-satir{display:flex;align-items:flex-start;gap:10px;padding:9px 0;border-bottom:1px solid var(--cizgi)}',
    '.zg-onizle-ic{flex:1;min-width:0}',
    '.zg-onizle-ad{display:block;font-family:var(--serif);font-weight:600;font-size:.9rem}',
    '.zg-onizle-alan{display:block;font-size:.75rem;color:var(--muted);margin-top:2px}',
    /* Sprint Q aday satırı: onay kutusu + dosya/raf çifti; "tümünü onayla" sessiz bağlantı */
    '.zg-aday-satir{cursor:pointer;align-items:center}',
    '.zg-aday-kutu{flex:0 0 auto;width:18px;height:18px;margin:0;accent-color:var(--brass)}',
    '.zg-aday-yazar{font-weight:400;font-size:.8rem;color:var(--muted)}',
    '.zg-aday-not{margin:8px 0 4px}',
    '.zg-aday-tum{background:none;border:none;font-size:.8rem;color:var(--brass);padding:0;text-decoration:underline;text-underline-offset:3px;cursor:pointer}',
    '.zg-cikar{flex:0 0 auto;color:var(--muted2);font-size:.9rem;padding:2px 6px;background:transparent;border:none;position:relative}',
    '.zg-cikar::after{content:"";position:absolute;inset:-8px}',
    '.zg-sayac{font-size:.75rem;letter-spacing:.06em;color:var(--muted2);margin:8px 0;font-variant-numeric:tabular-nums}',
    '.zg-kitap{display:flex;gap:12px;align-items:flex-start;margin:6px 0 12px}',
    '.zg-kitap-ic{flex:1;min-width:0}',
    '.zg-kitap-ad{display:block;font-family:var(--serif);font-size:calc(1.15rem * var(--tipo-bas,1));font-weight:var(--tipo-basfw,600);line-height:1.25;letter-spacing:var(--tipo-basls,normal)}',
    '.zg-kitap-yazar{display:block;font-style:italic;font-size:.82rem;color:var(--muted);margin-top:2px}',
    '.zg-kitap-alt{display:block;font-size:.75rem;color:var(--muted2);margin-top:4px}',
    /* puan/yıl düğmeleri: .puan-btn görsel reçetesinin zg- kopyası (sınıf
       yeniden kullanılmaz — test seçici sözleşmesi) */
    '.zg-yil-izgara{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}',
    /* v72: puan şeridi TEK SATIR bitişik segment — gap 0 + panel dolgusuna
       taşan negatif kenar; 412px'te düğme başına >=40px dokunma hedefi
       (ayrık düğme + aralık bu genişliğe 40px hedefle sığmıyordu, ölçüldü).
       Kontur dili: dolgu yok, seçili durum kontur + %7 tint (gorunum-dugme
       .aktif reçetesi). */
    '.zg-puan-secim{display:flex;gap:0;flex-wrap:nowrap;margin:4px -10px 0}',
    '.zg-puan-btn{flex:1 1 0;min-width:0;height:44px;border-radius:0;border:1px solid var(--kontur);' +
      'margin-left:-1px;background:transparent;color:var(--muted);font-size:.9rem;font-variant-numeric:tabular-nums}',
    '.zg-puan-btn:first-child{margin-left:0;border-radius:var(--r-md) 0 0 var(--r-md)}',
    '.zg-puan-btn:last-child{border-radius:0 var(--r-md) var(--r-md) 0}',
    '.zg-puan-btn.zg-secili{border-color:var(--brass);color:var(--brass);font-weight:600;' +
      'position:relative;z-index:1;background:color-mix(in srgb,var(--brass) 7%,transparent)}',
    '.zg-secili-metin{color:var(--brass);font-weight:600;text-decoration-color:var(--brass)}',
    '.zg-onay{display:flex;align-items:baseline;gap:10px;justify-content:space-between;' +
      'font-size:.8rem;color:var(--muted);margin:2px 0 6px;padding-bottom:8px;border-bottom:1px solid var(--cizgi)}',
    '.zg-onay-metin{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}',
    '.zg-sayac-satir{display:flex;justify-content:space-between;align-items:baseline}',
    '.zg-kalan{font-size:.72rem;color:var(--muted2);font-variant-numeric:tabular-nums}',
    /* büyük kapak levhası: ktPlate iz-plate dalı — yedek ad-karosu (iz-yedek)
       reçetesi gorunum.js'tekiyle aynı ama o kural #liste.izgara'ya kilitli,
       ortü kapsamı için burada yinelenir (davranış üreticisi TEK: plateKapakYedek) */
    '.zg-pkapak{width:88px;height:auto;aspect-ratio:96/150;flex:0 0 auto}',
    '.zg-pkapak .iz-yedek{position:absolute;inset:0;padding:7px 8px;overflow:hidden;' +
      'font-family:var(--serif);font-size:.78rem;font-weight:600;color:var(--paper);' +
      'line-height:1.25;text-align:left;overflow-wrap:break-word}',
    '.zg-yil-btn{padding:9px 12px;border-radius:var(--r-md);border:1px solid var(--kontur);' +
      'background:transparent;color:var(--muted);font-size:.85rem;font-variant-numeric:tabular-nums}',
    '.zg-puan-btn:active,.zg-yil-btn:active{background:color-mix(in srgb,var(--brass) 12%,transparent)}',
    '.zg-eylem{display:flex;gap:16px;margin-top:14px}',
    // sırayla özet (v79): metin kutusu panel genişliğinde, dikey büyür
    '.zg-oz-metin{width:100%;min-height:150px;margin-top:12px;line-height:1.55}',
    '.zg-sessiz{font-size:.8rem;color:var(--muted);text-decoration:underline;text-underline-offset:3px;' +
      'text-decoration-color:var(--muted2);padding:2px 0;background:transparent;border:none;position:relative}',
    '.zg-sessiz::after{content:"";position:absolute;inset:-10px}'
  ].join('\n');

  function baslat(){
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-act]');
      if(!el) return;
      switch(el.dataset.act){
        case 'zg-tara': {
          ortuKur('zgTarama', 'Kütüphaneyi zenginleştir');
          const kdurum = kuyrukYukle();
          if(kdurum && kdurum.bitti && Object.keys(kdurum.bulunan).length){
            ac('zgTarama'); onizlemeCiz(kdurum);   // bitmiş tarama: doğrudan önizleme
          }else{
            taramaBaslat();
          }
          break; }
        /* v128 M4 — ölü kapak denetimi (zgo-). AYRI düğme, ayrı pencere:
           192 HEAD isteği taramanın içine gömülseydi her taramayı yavaşlatır,
           kullanıcı da neyin neden beklediğini göremezdi. */
        case 'zgo-denetle':
          ortuKur('zgoDenetim', 'Ölü kapak denetimi');
          ac('zgoDenetim');
          oluKapakDenetle();
          break;
        case 'zgo-durdur':
          zgoDurdur = true;
          break;
        case 'zgo-tara':
          kapat('zgoDenetim');
          kuyrukTemizle();          // taze kuyruk: ölü kapaklılar da içeri girsin
          ortuKur('zgTarama', 'Kütüphaneyi zenginleştir');
          taramaBaslat();
          break;
        case 'yv-denetle':
          ortuKur('yvDenetim', 'Yazar adı varyantları');
          yvCiz();
          ac('yvDenetim');
          break;
        case 'yv-birlestir': {
          const gi = parseInt(el.getAttribute('data-yv'), 10);
          const hi = parseInt(el.getAttribute('data-yv-hedef'), 10);
          const gr = yvSon[gi];
          if(!gr) break;
          const hedef = gr.adlar[hi];
          const n = yvBirlestir(hedef, gr.adlar);
          bildir(n ? (n + ' kitabın yazar adı "' + hedef + '" olarak birleştirildi')
                   : 'Değişiklik yok');
          yvCiz();
          break; }
        case 'zg-durdur':
          if(calisiyor){ durdur = true; }
          else kapat('zgTarama');
          break;
        case 'zg-vazgec':
          kuyrukTemizle(); kapat('zgTarama'); durumTazele();
          bildir('Bulunanlar silindi — hiçbir şey yazılmadı');
          break;
        case 'zg-uygula': {
          const kdurum2 = kuyrukYukle();
          if(kdurum2) uygula(kdurum2);
          break; }
        case 'zg-cikar': {
          const kdurum3 = kuyrukYukle();
          if(kdurum3 && kdurum3.bulunan[el.dataset.kid]){
            delete kdurum3.bulunan[el.dataset.kid];
            if(kdurum3.turSec) delete kdurum3.turSec[el.dataset.kid];   // v130: yetim seçim kalmasın
            kuyrukKaydet(kdurum3);
            onizlemeCiz(kdurum3);
          }
          break; }
        /* v130 TÜR ÇİPİ — TEK seçim. Seçim LİSTEYE karşı doğrulanır: bayat
           kuyruk ya da elle kurcalanmış data-tur kayda giremesin. */
        case 'zgt-sec': {
          const kd = kuyrukYukle();
          if(!kd) break;
          const kid = el.dataset.kid, t = el.dataset.tur;
          const b = kd.bulunan && kd.bulunan[kid];
          if(!b || !Array.isArray(b.__turListe) || b.__turListe.indexOf(t) < 0) break;
          if(!kd.turSec) kd.turSec = {};
          if(kd.turSec[kid] === t) delete kd.turSec[kid];   // tekrar dokunma = seçimi kaldır
          else kd.turSec[kid] = t;                          // skaler: önceki seçim EZİLİR
          kuyrukKaydet(kd);
          onizlemeCiz(kd);
          break; }
        case 'zg-kapat': kapat(el.dataset.ortu); break;
        /* v109: yedi dosya girişi TEK kapıda birleşti. Boru seçimi düğmeden
           değil dosyanın kendisinden geliyor; onay kartı dy-calistir'i çizer. */
        case 'dy-sec': dyKapat(); dyDosyaKur().click(); break;
        case 'dy-calistir': dyCalistir(el.dataset.v); break;
        case 'dy-vazgec': dyKapat(); break;
        case 'zg-tur-hazir': iceHazirYukle(ICE_TUR); break;
        case 'zg-tur-uygula': iceUygula(); break;
        case 'zg-tur-vazgec': iceVazgec(); break;
        case 'zg-adtr-hazir': iceHazirYukle(ICE_ADTR); break;
        case 'zg-adtr-uygula': iceUygula(); break;
        case 'zg-adtr-vazgec': iceVazgec(); break;
        case 'zg-ozet-uygula': iceUygula(); break;   // iceUygula özet planında async dalı seçer
        case 'zg-ozet-vazgec': iceVazgec(); break;
        case 'zg-not-uygula': iceUygula(); break;   // iceUygula not planında iceNotUygula dalını seçer
        case 'zg-not-vazgec': iceVazgec(); break;
        /* Sprint Q: aday onayı — plan yeniden kurulur, önizleme yeniden çizilir;
           hiçbir şey yazılmaz (yazım yalnız uygula'da) */
        case 'zg-aday': adayDegistir(parseInt(el.dataset.i), el.checked); break;
        case 'zg-aday-tum': adayDegistir('tum'); break;
        case 'ky-uygula': kyUygula(); break;
        case 'ky-vazgec': kyVazgec(); break;
        case 'ky-disa-indir': { const f = kyDisaBekleyen; kyDisaBekleyen = null; kapat('kyDisaOrtu'); if(f) f(); break; }
        case 'ky-disa-vazgec': kyDisaBekleyen = null; kapat('kyDisaOrtu'); break;
        case 'ky-geri': kyGeriBaslat(); break;
        case 'zg-oto-liste':
          ortuKur('zgOtoOrtu', 'Otomatik atanan türler');
          otoListeCiz(); ac('zgOtoOrtu');
          break;
        case 'zg-oto-geri': otoGeriAlTek(el.dataset.kid); break;
        case 'zg-oto-geri-tum': otoGeriAlTum(); break;
        case 'zg-red-liste':
          ortuKur('zgRedOrtu', 'Geri alınanlar');
          redListeCiz(); ac('zgRedOrtu');
          break;
        case 'zg-red-dene': redCikarTek(el.dataset.kid); break;
        case 'zg-red-temizle': redTemizle(); break;
        case 'zg-puanla': puanBaslat(); break;
        case 'zg-puan': puanVer(parseInt(el.dataset.v)); break;
        case 'zg-atla': puanSira++; puanCiz_(); break;   // GEÇİCİ: puan yazılmaz, sonraki turda döner
        case 'zg-puan-yok': puanYokVer(); break;
        case 'zg-puan-geri': puanGeri(); break;
    case 'zg-ozetle': ozetBaslat(); break;
    case 'zg-oz-kaydet': ozetYaz(); break;
    case 'zg-oz-atla': ozSira++; ozetCiz_(); break;   // geçici: yazılmaz, sonraki oturumda döner
    case 'zg-oz-geri': ozetGeri(); break;
        case 'zg-puanyok-geri': puanYokGeri(el.dataset.id); break;
        case 'zg-tarih': tarihBaslat(); break;
        case 'zg-yil': yilVer(parseInt(el.dataset.v)); break;
        case 'zg-atla-tarih': tarihSira++; tarihCiz_(); break;
        case 'ayar-ac':   // kapak/ocr/bildirim ile aynı kalıp
          durumTazele(); otoKartEkle(); otoDurumTazele();
          kyGeriKartTazele();   // v100: geri alınabilir anlık kopya varsa kartı göster
          break;
      }
    });
    durumTazele();
    otoKartEkle();
    /* Açılış taraması: KENDİLİĞİNDEN, gecikmeli — açılış çizimi ve ilk
       etkileşim ağ işinden önce biter (g55 açılış-süresi vakası). */
    setTimeout(otoTara, OTO_BASLANGIC_MS);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat);
  else baslat();

  /* test kancaları + otoTur (v65: ekleme akışlarının kayıt-anı tür motoru)
     + v66: açılış taraması / geri alma yüzeyi */
  /* ══════ v118 YAZAR ADI VARYANT DENETIMI (yv- ad alani) ══════
     NEDEN: ayni kisinin iki yazimi v116 mukerrer korumasini (katla(ad)+yazar)
     KACIRTIR — iki kayit ayri yazar sayilir, kopya uyarisi cikmaz.
     OLCUM (8 Eylul yedegi, 135 farkli yazar dizgisi): 2 gercek varyant,
     0 yanlis pozitif:
       "Jean-Paul Sartre" (11) ~ "Jean Paul Sartre" (1)   <- noktalama
       "Alexander Pushkin" (15) ~ "Alexandr Puskin" (1)   <- transliterasyon
     IKI olcut: (1) noktalama/bosluk katlamasi, (2) Levenshtein <= 2.
     OTOMATIK BIRLESTIRME YOK (karar): kutuphane buyudukce Levenshtein yanlis
     pozitif uretir ("Alexander Pushkin" ~ "Alexandra Ripley" gibi) — yanlis
     birlestirme iki yazari geri donusu zor bicimde kaynastirir. Denetim yalniz
     ONAY KARTI sunar; birlestirmeyi kullanici tek tek onaylar.
     Azinlik cogunluga katilir (kitap sayisi); esitlikte kart iki yonu de sunar. */
  const YV_LEV_ESIK = 2;
  function yvKat(s){
    return katla(String(s || '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }
  function yvLev(a, b){
    const m = a.length, n = b.length;
    if(Math.abs(m - n) > YV_LEV_ESIK) return YV_LEV_ESIK + 1;
    const d = [];
    for(let i = 0; i <= m; i++){ d[i] = [i]; }
    for(let j = 0; j <= n; j++){ d[0][j] = j; }
    for(let i = 1; i <= m; i++)
      for(let j = 1; j <= n; j++)
        d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1,
                           d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    return d[m][n];
  }
  /* Gruplar: once anahtar esitligi (olcut 1), sonra Levenshtein (olcut 2);
     ikisi de ayni birlesim-bul yapisina yazar -> zincirleme gruplar dogru birlesir. */
  function yvGruplar(){
    const say = {};
    (veri.kitaplar || []).forEach(k => {
      const y = String((k && k.yazar) || '').trim();
      if(y) say[y] = (say[y] || 0) + 1;
    });
    const adlar = Object.keys(say);
    const kok = {};
    adlar.forEach(a => { kok[a] = a; });
    function bul(x){ while(kok[x] !== x) x = kok[x]; return x; }
    function birles(x, y){ const rx = bul(x), ry = bul(y); if(rx !== ry) kok[rx] = ry; }
    const anah = adlar.map(yvKat);
    for(let i = 0; i < adlar.length; i++){
      if(!anah[i]) continue;
      for(let j = i + 1; j < adlar.length; j++){
        if(!anah[j]) continue;
        if(anah[i] === anah[j] || yvLev(anah[i], anah[j]) <= YV_LEV_ESIK) birles(adlar[i], adlar[j]);
      }
    }
    const harita = {};
    adlar.forEach(a => { const r = bul(a); (harita[r] = harita[r] || []).push(a); });
    return Object.values(harita).filter(g => g.length > 1).map(g => {
      const sirali = g.slice().sort((x, y) => say[y] - say[x] || x.localeCompare(y, 'tr'));
      return {
        adlar: sirali,
        say: sirali.map(a => say[a]),
        hedef: sirali[0],
        esitlik: say[sirali[0]] === say[sirali[1]]
      };
    });
  }
  /* Birlestirme: SECILEN hedef disindaki adlar hedefe donusur. Her degisen
     kitap k.g damgasi alir (senkron tasisin — otoGeriAl emsali). */
  function yvBirlestir(hedef, kaynaklar){
    if(!hedef || !Array.isArray(kaynaklar) || !kaynaklar.length) return 0;
    const kume = kaynaklar.filter(a => a !== hedef);
    if(!kume.length) return 0;
    window.__otoYedek && window.__otoYedek.islemOncesi('yazar adı birleştirme');   // v137
    let n = 0;
    (veri.kitaplar || []).forEach(k => {
      if(!k || !k.yazar) return;
      if(kume.indexOf(String(k.yazar).trim()) < 0) return;
      k.yazar = hedef; k.g = Date.now(); n++;
    });
    if(n){
      if(typeof depoKaydet === 'function') depoKaydet();
      if(typeof hepsiniCiz === 'function') hepsiniCiz();
    }
    return n;
  }
  let yvSon = [];
  function yvCiz(){
    const g = document.getElementById('yvDenetimGovde');
    if(!g) return;
    yvSon = yvGruplar();
    if(!yvSon.length){
      g.innerHTML = '<div class="zg-satir">Yazar adlarında varyant bulunamadı — ' +
        'kütüphanendeki her yazar tek yazımla kayıtlı.</div>';
      return;
    }
    g.innerHTML = '<div class="zg-satir">' + yvSon.length +
      ' olası varyant bulundu. Aynı kişi olduklarından eminsen birleştir; ' +
      '<b>hiçbir şey onayın olmadan değişmez</b>.</div>' +
      yvSon.map((gr, i) =>
        '<div class="zg-satir">' +
          gr.adlar.map((a, j) => '<div>' + (a === gr.hedef ? '<b>' : '') + esc(a) +
            (a === gr.hedef ? '</b>' : '') + ' <span class="ay-not">' + gr.say[j] +
            ' kitap</span></div>').join('') +
          '<div class="ay-not">' + (gr.esitlik
            ? 'Kitap sayıları eşit — hangisinin doğru yazım olduğunu sen seç.'
            : ('Birleştirilirse ' + esc(gr.adlar.slice(1).join(', ')) + ' → ' +
               esc(gr.hedef) + ' olur.')) + '</div>' +
          '<div class="ay-eylem">' +
            gr.adlar.map((a, j) =>
              '<button class="btn btn-cerceve" data-act="yv-birlestir" data-yv="' + i +
              '" data-yv-hedef="' + j + '">' + esc(a) + ' olarak birleştir</button>').join('') +
          '</div>' +
        '</div>').join('');
  }

  window.__yv = { gruplar: yvGruplar, birlestir: yvBirlestir, kat: yvKat, lev: yvLev, ESIK: YV_LEV_ESIK };
  window.__zengin = { eksikSayim, alanBos, turCevir, turCevirHam, kategoriTopla, kurguIsaret, baslikUyarlama, baslikUyar, kitapSorgula, uygula,
    kuyrukYukle, kuyrukKaydet, kuyrukTemizle, puanlanacaklar, tarihsizler, durumTazele,
    otoTur, otoAdaylar, atananGecerli, taksonomiKur: t => { taksonomi = t; },
    redAktif, redListesi,   // v91: geri alma defteri
    /* v102 kaynak bütünlüğü + metin temizliği. metinTemizle TEK giriş
       noktasıdır: kaynaktan gelen künye metnini yazan HER yol (zengin.js,
       barkod.js, arama→kayıt, form kaydı) bunu çağırır — mevcut bir kayıt da
       elle kaydedildiğinde aynı yoldan geçip temizlenir. */
    metinTemizle, metinCoz, varlikCoz, mojibakeOnar, bozukMetin,
    yazarUyar, workerKapakSessiz,   // v118 kapak yedegi kapilari (test kancasi)
    kapakIsbnIle, bekle, ARALIK: () => ARALIK_MS,   // v137: baski.js kendi-ISBN kapak tazelemesi
    /* v130 tur listesi: turListeSessiz KAPILARI kurar (hicbir seye yazmaz),
       onizlemeCiz/onizlemeOzet cizim kancasi — secim kapisi uygula'dadir. */
    turListeSessiz, onizlemeCiz, onizlemeOzet,
    /* v128: olu kapak + plasebo. oluKapakIdler HESAPLAR ve bayat girisleri
       duser — hicbir KITAP alanina yazmaz (denetim tek basina degistirmez). */
    plaseboKapak, oluKapakIdler, oluKapakOku, olKapakDurumu, gbBekleme,
    ciltGB, ciltWorker, ciltUyumsuzlugu, yayineviGecersiz, isbnGecersiz,
    isbnUlke, isbnGrup, yayineviTurkMu, beklenenDil, kunyeKatla, metinCelisir,
    ARALIK_MS, HATA_TAVAN, ALANLAR, KUNYE, KUYRUK_ANAHTAR, OTO_DENEME_ANAHTAR,
    OTO_ATANAN_ANAHTAR, OLU_KAPAK_ANAHTAR };
  /* v109: dosyadan yükle — algılama test kancası (hiçbiri yazmaz) */
  window.__dy = { tani: dyTani, TANIM: DY_TANIM };
  /* Sprint Q: eşleştirme test kancaları (hiçbiri yazmaz) + açık plan okuyucu */
  window.__ice = { kitapDizini, kitapEslestir, kaynakAlanlariOku,
    plan: () => icePlan ? { cfg: icePlan.cfg.kaynakAnahtar, eslesen: icePlan.eslesen, idIle: icePlan.idIle,
      adaylar: (icePlan.adaylar || []).map(a => ({ ad: a.ad, yazar: a.yazar, kitapId: a.kitap.id, onay: a.onay, satir: a.satir || 0 })),
      eslesmeyen: icePlan.eslesmeyen.map(r => ({ ad: r.ad, yazar: r.yazar })),
      dolacak: (icePlan.dolacak || []).length, degisecek: (icePlan.degisecek || []).length,
      onto: (icePlan.onto || []).length, kaynak: (icePlan.kaynak || []).length, ayni: icePlan.ayni,
      gecersiz: icePlan.gecersiz, kaynakBozuk: icePlan.kaynakBozuk || 0 } : null };
  /* v100: kütüphane dosyası (tam değiştirme) test kancaları — hiçbiri yazmaz */
  window.__ky = { dogrula: kyDogrula, disaDenetle: kyDisaDenetle, planKur: kyPlanKur, iz: kyIz, anlikOku: kyAnlikOku,
    ozetGirisleri: kyOzetGirisleri, DB_AD: KY_DB_AD, MAGAZA: KY_MAGAZA, ANAHTAR: KY_ANAHTAR,
    ozetFarki: kyOzetFarki };
  /* v137: otomatik yedekten geri yükleme girişi — ÖNİZLEME açar, kendisi yazmaz */
  window.__kyYedekten = kyYedektenBaslat;
})();

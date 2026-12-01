# Kitaplık Regresyon Test Paketi (Playwright)

41 grup dosyası (g1–g41); koşum sayısı için `npm test` çıktısındaki "passed"
satırı esas alınır (döngüyle üretilen vakalar kaynak `test(` sayısından fazladır).
Uygulamanın gerçek davranışını sabitler: bir değişiklik bir şeyi kırarsa bu paket
kırmızıya döner. Her sprint kendi mutasyon denetimini koşar (commit sonrası mutasyon
uygula → ilgili vakalar kırmızı → git checkout ile geri).

## Nasıl koşulur

```
npm test                                  # tüm paket
npx playwright test testler/g5_okuma_oturumu.spec.js   # tek grup
npx playwright test -g "hız hesabı"       # ada göre tek vaka
```

İlk kurulumda: `npm install` + `npx playwright install chromium`.

Koşum modeli: `playwright.config.js` yerel statik sunucuyu (`testler/sunucu.js`,
port 8124, repo kökü) kendisi başlatır. Her test **izole** bir tarayıcı bağlamında
koşar (temiz localStorage), service worker **engellidir** (`serviceWorkers:'block'`).

## Gruplar

| Dosya | Kapsam |
|---|---|
| g1_cekirdek | ekleme/düzenleme/silme, XSS kaçışlama, TR arama, filtreler, tarih doğrulama |
| g2_arama_kaynak | Google Books + kitaplik-ara worker + OpenLibrary zinciri, tekilleştirme, mod sorguları |
| g3_isbn_barkod | ISBN sağlama, elle giriş, kaynak birleşimi, kamera taklidi |
| g4_seri_tarama | katalog.js seri tarama: doğrudan ekleme, mükerrer koruması, geri al |
| g5_okuma_oturumu | oturum yaşam döngüsü, hız hesabı, 4 saat sınırı, kalıcılık |
| g6_seri_istatistik | üst üste gün serisi, ısı şeridi, yıllık hedef |
| g7_fikir_defteri | etiket ekleme/silme/filtre, TR mükerrer, kalıcılık |
| g8_senkron | `__senkron.birlestir` saf mantık + g damgası kalıcılığı (KRİTİK) |
| g9_gorunum_toplu | ızgara görünümü, çoklu seçim, toplu raf/etiket/durum/silme |
| g10_yedek_aktarim | JSON dışa/içe aktarım, Goodreads CSV, bozuk dosya |
| g11_alinti_karti | kart.js: PNG üretimi, boyutlar, taşma koruması, indirme/paylaşım |
| g12_veri_guvenlik | ızgara kapak yedeği (XSS), mezar taşı kalıcılığı, Düzenle görünürlüğü, yedek id çakışması, anlık görüntü boyutu + kota şeridi |
| g13_hizli_kazanimlar | not kimliği (data-nid/kid), raf gruplama düğmesi, ISBN ağ teşhisi, markdown dışa aktarım, paylaş hedefi |
| g14_okur_zekasi | zeka.js: tür/yazar puan analizi, bırakma analizi, oturumlardan aylık sayfa, saat dağılımı, sayfa hedefi |
| g15_veri_modeli | çevirmen/dil, elle ISBN, yeniden okuma (okumalar[]), seri+cilt, sahiplik/istek listesi, hedef damgası |
| g16_duzeltmeler | istek rozeti (liste+ızgara), kütüphaneyi boşalt üst düzey alanlar, eksik cilt boşluk mantığı |
| g17_fikir_agi | fikirag.js: eş-geçim, komşular, kesişim görünümü, fikir haritası sıralamaları, ilişki önerisi |
| g18_fikirag_duzeltme | tüm kaynaklarda kontrol karakteri taraması, kesişim alt listeyi de süzer |
| g19_dogruluk | Türkçe katlama (arama + kopya tespiti + etiket), oturumda tek sayfa kutusu |
| g20_worker_sw | worker: boş sonuç cache'lenmez, kaynak sayaçları, /saglik · sw: köken filtresi, çevrimdışı yedek |
| g21_gorunum_erisim | karanlık tema + kontrast (hesaplanmış), geniş ekran kırılımları, Esc/odak tuzağı/aria, dokunma hedefleri |
| g22_aria_rapor | tam ARIA dialog (role/aria-modal/labelledby, inert katmanları), rapor.js yıl sonu raporu + PNG |
| g23_kapak_foto | kapak.js: kendi kapak fotoğrafı — IndexedDB deposu, boyut/kalite işleme, yerel>uzak>sırt önceliği, silme kancaları, senkron/yedek dışında kalma, tembel yükleme |
| g24_oneri | oneri.js: "Ne okusam?" — açıklanabilir skorlama (yazar/tür/seri/etiket/uzunluk/bekleme), çeşitlilik kotası, "Şimdi değil" ertelemesi, az-veri dürüstlüğü, neden-veri tutarlılığı, zar regresyonu |
| g25_tekrar | tekrar.js: aralıklı alıntı tekrarı (×2.2 merdiven, günlük 10, yayılma 8/gün) |
| g26_senkron_birlesim | alan/dizi bazlı birleştirme, mezar taşları, LWW etiket/fikir, şema koruması |
| g27_senkron_guvence | TOCTOU (ETag/if-match), gsG damgası, eski istemci penceresi, PUT uçuşu koruması |
| g28_detay_durum_puan | detay hiyerarşisi, durum eylemleri, d-puan şeridi, istatistik dürüstlüğü |
| g29_birincil_eylem | birincil eylem tekliği: kapsam başına en fazla 1 görünür `.btn-brass` |
| g30_bilgi_mimarisi | Ana Sayfa · Kütüphane · Ayarlar penceresi: açılış sekmesi, ana sayfa bölümleri, boş durum, eski Yedek işlevleri, sahiplik varsayılanı, derin bağlantı, eklenti tetikleme, 500 kitap ölçümü |
| g127_baski_denetimi | baski.js (v137): ISBN öneki ↔ yayınevi (çoğunluk kullanıcının kayıtlarından; aralık tablosu veri/isbn-aralik.json), yıl ↔ ISBN dönemi, kapak ↔ ISBN; denetim kayıt değiştirmez ve ağa çıkmaz; kendi ISBN'iyle kapak tazeleme (bulunamayınca eski kapak durur) + geri al; 551/320 px |
| g128_otomatik_yedek | otoyedek.js (v137): günlük kopya, değişiklik yokken kopya yok, 7 gün + 4 hafta döndürme, işlem öncesi kopya, geri yükleme yalnız tam-değiştirme önizlemesinden, kk_geri_v1 Geri al regresyonu, persist() yalnız düğmeyle |

| g138_metin_arama | v138: metinara.js özet/ontoloji/not kelime araması (dört örnek arama, yumuşama kuralı + bilinen yanlış eşleşme "kanat→Kanada", İ/ı, tek kitap güncelleme + IDB'den yükleme, ad/yazar araması değişmedi, ilgili sekmeye gitme, açılışta yük yok, kaçış, 551/320 px) · tani.js hata kaydı (yakalama, kişisel veri yok, 200 sınırı, erken tampon, Ayarlar ▸ Tanı, dışa aktarma) · sw.js gezinme 2,5 sn sınırı (vm sandbox + GERÇEK service worker: yavaş ağ, çevrimdışı, güncelleme akışı) · rakamlı ad sıralaması · content-visibility + kaydırma çapası · senkron şeması değişmedi |

| g139_surum_ek_yazar | v139: sürüm karışması (GERÇEK service worker: eski sürümle açık sayfa + yeni sürüm kurulumu → tembel modül eski sürümden, yenileyince yeni, eski kova sonra silinir, çevrimdışı) + vm (sürümlü istek, kova saflığı) · arama işçisi (dizin ana iş parçacığında değil), ek ayıklama sınırları (kapı kapalı), dizin kapalıyken silme · hata kaydı (kayıt anında maskeleme, 2 kelimelik parça, sahipsiz özet) · yazar zorunluluğu (form, Birleştir, Goodreads, seri tarama, Keşfet, dışa aktarma ön denetimi, kendi çıktısı Tam değiştir'den geçer) |

| g140_kapak_hotlink | v140: uzak kapak `<img>`'leri `referrerpolicy="no-referrer"` (liste/ızgara/yoğun/SIRADA/Ana Sayfa/detay/Keşfet/arama sonucu/form önizleme/yerel-foto yedeği — sahte CDN'de 320×525, günlükte Referer yok) · kapak HEAD istekleri Referer'siz · sayfa geneli politika yok, Google Books isteği Referer taşır · yer tutucu kapak tespiti (BKM 512×512, OL 1×1, Google 128×170…; başka kök / gerçek kapak yakalanmaz) listede kesikli çerçeve + Baskı denetimi taraması (551/320 px) · kaynak taraması · senkron şeması değişmedi |

**Sahte CDN (v140):** `testler/sunucu.js` 8124'e ek olarak `127.0.0.1:8125`'i de dinler (ayrı köken). `/sahte-cdn/<yol>`
Referer gelirse 512×512, gelmezse 320×525 PNG verir; `/gunluk` her isteğin yolunu ve Referer'ini JSON döndürür.
`agTaklit` bu adrese giden isteği gerçek sunucuya geçirir. Görseller `testler/sahte_gorsel.js` ile üretilir (depoda ikili dosya yok).

`formYazarDoldur(page)` (v139): yazar artık zorunlu; konusu yazar olmayan form vakaları kaydetmeden önce çağırır.

`testler/g138_hata_uret.js`: g138-B'nin hatayı gerçek bir dosyadan fırlatmak için yüklediği yardımcı (uygulama yüklemez).
g138-C7 service worker güncellemesini sınarken uygulamanın kopyasını `test-results/g138/sw_kopya` altına alır
ve kendi geçici sunucusundan servis eder (Playwright SW betik güncellemesini route ile yakalayamıyor).

`agTaklit` ayarı `olKapak` (v137): `page.__agAyar.olKapak = url => 200 | 404 | 'hata'` — Open Library kapak
adresine verilecek yanıt; ayar yokken her kapak 200 döner (eski davranış).

**Yeni kitap alanı eklerken:** `kitapNormalize`'a eklemeyi unutma — yoksa alan yenilemede
sessizce silinir. Her yeni alan için "yenilemede korunur" vakası zorunlu (g15 deseni).

## Ağ taklidi — HİÇBİR test gerçek ağa çıkmaz

`yardim.js` içindeki `agTaklit` her dış isteği yakalar:

- `googleapis.com/books`, `kitaplik-ara.dessn7.workers.dev`, `openlibrary.org`,
  Firebase uçları ve kapak görselleri → sahte yanıt döner.
- **Taklit edilmeyen her dış istek abort edilir ve test HATA verir**
  (test-sonu denetimi `yardim.js`teki `test` fixture'ında).

Test içinde yanıt değiştirme:

```js
page.__agAyar.google = { totalItems: 1, items: [...] };  // sahte Google yanıtı
page.__agAyar.worker = 'hata';                           // ağ hatası taklidi
```

Sayaçlar: `page.__agSayac.google / worker / olArama / olKitap`, son Google URL'si
`page.__agSayac.sonGoogleUrl` (inauthor:/inpublisher: doğrulamada kullanılır).

Yeni bir dış kaynak eklersen: `agTaklit` içine bir `url.includes(...)` dalı ekle,
yoksa o kaynağa giden her istek testleri düşürür (bilinçli tasarım).

## Kamera taklidi

`kameraTaklit(page)` → sahte `BarcodeDetector` + `getUserMedia` kurar
(goto'dan ÖNCE çağır). Barkod okutmak: `page.evaluate(k => window.__sahteKod = k, '978...')`.
Akış kapanınca `window.__akisDurdu` true olur. `kameraYok(page)` desteksiz cihaz taklididir.

## Veri tohumlama ve açılış sekmesi

```js
const { tohumla, sahteKitap, rafAc, rafYenile, ayarlarAc } = require('./yardim');
await tohumla(page, [sahteKitap({ ad: 'X', durum: 'okunuyor' })], { kk_oturum_v1: {...} });
await rafAc(page);            // goto + Kütüphane sekmesine BAS
```

**Uygulama Ana Sayfa'da açılır** (Sprint IA). Kitap listesine bakan her vaka
`rafAc(page)` ile açar; yenilemeden sonra listeye dönüyorsa `rafYenile(page)`.
Bunlar nav düğmesine basar — `?sekme=raf` derin bağlantı kestirmesi bilinçli
olarak kullanılmaz, yoksa ürünün varsayılan sekme davranışı hiçbir vakada
sınanmamış kalırdı. **Ana Sayfa'yı SINAYAN vakalar doğrudan `page.goto('/')`
çağırır.** Eski "Yedek sekmesi" artık bir pencere: `ayarlarAc(page)`.

Tohum yalnız İLK yüklemede yazılır — reload testlerinde uygulamanın kaydettiği
veri ezilmez (`__kk_tohumlandi` bayrağı).

## Ad alanı kuralı (sprint dersi)

Yeni bir UI parçası eklerken **kendi ad alanını kullan**: yeni CSS sınıfı ve `data-act`
değerleri benzersiz önek taşısın (`zk-` gibi). Mevcut bir sınıfı (`.ol-sonuc`, `.not-kart`,
`.yedek-kart`) veya mevcut bir `data-act` değerini yeni bağlamda tekrar kullanmak,
testlerdeki genel seçicileri gölgeliyor ve alakasız vakaları kırıyor (iki kez yaşandı).
Görsel dili korumak için stilleri kopyala, seçici adlarını yenile.

**Seçiciler her zaman kapsamlı olsun:** `page.locator('#panel-alinti .fa-kart')` gibi.
Belge geneli sınıf seçicisi (`page.locator('.vm-rozet')`) bugün tek eşleşme bulsa bile,
aynı sınıf ikinci bir yerde kullanıldığı anda strict-mode ihlaliyle kırılır — üç kez yaşandı.

**Kural `data-act` için de geçerli, ve orada daha sinsi.** Ana Sayfa aynı eylemleri
yeniden kullanıyor (`yeni`, `zar`, `seri-ac`, `detay`) — kopya mantık yazmamak için
doğru karar, ama çıplak `[data-act="yeni"]` artık birden çok öğe eşliyor. `page.click`
strict değildir: DOM'daki İLK eşleşmeyi alır, o da gizli olabilir ve test "element is
not visible" ile 30 sn'de düşer (44 vaka böyle kırıldı). Bu yüzden hangi yüzeyin
kastedildiği yazılır: `.fab[data-act="yeni"]`, `.search-row [data-act="zar"]`,
`#ortuAyar [data-act="seri-ac"]`.

## Yeni vaka ekleme

1. İlgili grup dosyasına `test('açıklama', async ({ page }) => {...})` ekle
   (`require('./yardim')`teki `test`i kullan, ham `@playwright/test`i DEĞİL —
   yoksa ağ denetimi devre dışı kalır).
2. Ağ gerekiyorsa `page.__agAyar` ile sahte yanıtı kur.
3. `npm test` — tamamı geçmeden commit yok (sprint disiplini).

## Bilinen gerçek-davranış notları (testlerde belgelendi)

- **Detaydan "Düzenle"**: eskiden form detayın ALTINDA açılıyordu (iki `.ortu` da
  z-index:40). G12 M3'te düzeltildi: `duzenle` artık detay örtüsünü kapatıyor,
  kaydedince `formKaydet` detayı geri açıyor. (Bu not, düzeltilmiş davranışı belgeler.)
- **Pencere katmanları**: çekirdek her `.ortu` açılışında ARIA (role/aria-modal/
  labelledby) kurar ve arka planı `inert`+`aria-hidden` yapar; açık pencerenin
  KENDİSİ asla gizlenmez. Yeni pencere eklerken `.ortu > .sheet > .sheet-baslik`
  desenine uy, gerisi kendiliğinden çalışır.
- **TR arama**: G19 M1'den beri `katla()` hem i-ailesini hem aksanları düzleştirir;
  "HEIDEGGER", "HEİDEGGER", "heidegger" hepsi bulur. Etiket mükerrer kontrolü ise
  `iKatla()` kullanır (yalnız i-ailesi) — "saç" ile "sac" ayrı etiket kalır.
- **Senkron şema sürümü**: `kitapNormalize`'a alan eklendiğinde senkron.js
  `ANLIK_SURUM` da artmalı (yoksa tüm kütüphane yeniden damgalanır, bayat cihaz
  günceli ezer). Göç vakaları sürümü `window.__senkron.ANLIK_SURUM`'dan DİNAMİK
  okur — yeni yükseltmede test elle değişmez, ama yeni bir göç vakası (s:eski→yeni)
  eklemek zorunludur (g24'teki v4 vakası desen).
- **Kapak fotoğrafları (G23, KARAR)**: kullanıcı çekimi kapaklar IndexedDB'de
  (`kk_kapak_v1`, anahtar = kitap id) durur; **cihaz yerelidir** — senkron PUT'una ve
  JSON yedeğine bilinçli olarak girmez (senkron tüm kütüphaneyi tek gövdede gönderiyor;
  ikili veri kota + hızı çökertirdi). Kitap kaydında yalnız `kapakYerel` boolean'ı
  senkronlanır/yedeklenir. Gösterim önceliği: yerel > uzak URL > sırt. Testte IndexedDB'ye
  fixture yazmak: `page.evaluate(... window.__kapak.yaz(id, blob))` (g23'teki `blobEk`).

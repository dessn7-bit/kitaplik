# ASKIDA — çözülmemiş işler (kalıcı liste)

Her sürüm raporunun sonunda bu dosyanın güncel hâli özetlenir. Çözülen madde
**tarihiyle** "Çözülenler" bölümüne iner. Her açık madde: ne · neden askıda ·
çözmek için ne gerekiyor · insan işi gerekiyorsa tam olarak ne.

Son güncelleme: 2 Aralık 2026, v140.

---

## Açık maddeler

### A1 — Aramada ek ayıklama: ölçüm kapısından geçmedi (v139)
- **Ne:** Sorgu kelimesinden isim çekim eki ayıklayıp ("kahramanın" → "kahraman", "dönüşü" → "dönüş") kullanıcının kendi metninde bağımsız kelime olarak geçen gövdeyle de arama. Kod hazır (`metinara-dil.js` (5), `metinara-isci.js`), **varsayılan KAPALI** (`metinara.js` `EK_AYIKLAMA_VARSAYILAN`).
- **Neden askıda:** Kapı kuralı "hiçbir aramada ilk 5'teki ilgili sayısı düşmeyecek ve toplam artacak". Ölçümde (4 + 18 arama, kör işaretleme) toplam 29 → 38 arttı, ama "ölümden sonra hayat" 3 → 1 düştü.
- **Çözmek için:** gövde eşleşmesini yalnız asıl kelime o paragrafta bulunamadığında devreye sokan bir tasarım (düşen aramada gövde "ölüm" kelimesinin yalın eşleşmesi sırayı bozuyordu), ardından YENİ bir kör işaretleme turuyla kapının yeniden ölçülmesi. İki adım da otomatik yapılabilir (alt ajan işaretler).
- **İnsan işi:** yok; yalnız Kaan isterse kapı kuralını ("tek düşüş bile kapatır") gevşetme kararı.

### A2 — "babasını öldüren"de Kral Oidipus doğru parçayla gelmiyor (v138→v139)
- **Ne:** Kral Oidipus özetinde anlam var ("Babasını yol ağzında öldürmüş"), ama fiil biçimi "öldürmüş"; sorgudaki "öldüren" sıfat-fiildir. Kitap ilk 5'te çıkıyor ama gösterilen parça vebayı anlatıyor (kör işaretleme: ilgisiz).
- **Neden askıda:** Ek ayıklama kaynağı (Kayasandık, "Çekim Ekleri") yalnız İSİM çekim eklerini veriyor; fiilimsi ve fiil çekimi ekleri kaynaksız eklenmedi.
- **Çözmek için:** fiil çekimi / fiilimsi ekleri için kaynaklı bir liste + A1'deki kapı ölçümü.
- **İnsan işi:** yok.

### A3 — Yumuşama kuralının kalan yanlış eşleşmeleri (v138→v139)
- **Ne (gerçek kütüphane, 23 Eylül 2026 yedeği; "ilk 60 sonuçta yalnız varyant yüzünden gelen"):** Arap → araba (57 sonucun 50'si; ilki 6. sırada), yaşat → yaşadı (53'ün 45'i; ilki 9.), akıl → aklamak (6; ilki 55.), tanıt → tanıdık (1; 60.), oğul → oğlan / öğle (oğlu doğru eşleşmeleriyle karışık), kitap → kitabe (ilk 60'ta yok). Varyant ağırlığı düşük olduğu için asıl kelimeyle eşleşenler önde.
- **Neden askıda:** Fiil gövdesi ("anlat", "yaşat") ile adı ayırmak ve "Arap"ın yumuşamadığını bilmek SÖZCÜK TÜRÜ / sözlük bilgisi ister; kural tek başına ayıramaz.
- **Çözmek için:** kaynaklı bir sözlük listesi (ör. yumuşamayan ad listesi ya da sözcük türü) — dış veri gerekir.
- **İnsan işi:** sözlük verisinin kaynağına ve lisansına karar (ör. TDK Güncel Türkçe Sözlük verisi kullanılabilir mi).

### A4 — Tek heceli iki ünsüzle biten kelimeler yalın sorguyla ekli biçimini bulmuyor (v138→v139)
- **Ne:** kalp → kalbi, yurt → yurdu, dört → dördü, kap → kabı.
- **Neden askıda:** v139 korpus ölçümü güvenli ayrım bulamadı: "kurt" ile kurmak fiilinin "kurdu"su, "kırk" ile "kırgın / Kırgız" AYNI kitaplarda birlikte geçiyor; "kap" öneki "kabul, kabile, kabus"u yakalıyor. Kapsasaydık bu yanlışlar geri gelirdi.
- **Çözmek için:** A3'teki sözlük verisi (bu kelimelerin yumuşadığı sözlükte işaretli).
- **İnsan işi:** A3 ile aynı karar.

### A5 — Cümle başındaki özel ad, kitapta başka ipucu yoksa ortak kelime sayılıyor (v138)
- **Ne:** "Kanada büyük bir ülkedir." kitapta yalnız cümle başında geçiyorsa "kanat" araması onu bulabilir. Aynı kitapta kesmeli ya da cümle ortasında geçiyorsa sorun yok (v138 kitap içi özel ad sözlüğü).
- **Çözmek için:** özel ad listesi (yer/kişi adları) — dış veri.
- **İnsan işi:** yok (veri seçimi otomatik yapılabilir, ama kaynak lisansı denetlenmeli).

### A6 — Yazar kuralının bilinçli istisnaları: uygulamanın KENDİ verisini geri getiren yollar (v139)
- **Ne:** Başka cihazdan senkronla gelen, "silineni geri al" ile dönen, Tam değiştir'in "Geri al" anlık kopyasından ya da otomatik yedekten geri yüklenen kayıt yazarsız olabilir (eski sürümde girilmişse). Bu yollar kaydı DÜŞÜRMEZ (veri kaybı olurdu; Tam değiştir'in geri yolu bilerek gevşek doğrular — zengin.js kyDogrula `gevsek`).
- **Sonuç:** Böyle bir kayıt varsa "JSON indir" ve taşıma yedeği indirmeden önce adıyla uyarır (v139). 23 Eylül 2026 yedeğinde yazarsız kayıt 0.
- **İnsan işi:** uyarı çıkarsa Kaan'ın o kaydı açıp yazarını girmesi (bilinmiyorsa "Anonim").

### A7 — bildirim.js açılışta ≈73 ms'lik uzun kare (v139 ölçümünde görüldü, bu işin konusu değil)
- **Ne:** İşlemci 4× yavaşta `bildirim.js` IndexedDB işlem bitişinde 73 ms'lik bir kare (Long Animation Frames ölçümü). Metin araması kaynaklı 50 ms üstü kare yok.
- **Çözmek için:** bildirim özetini dilimlemek; ayrı iş.
- **İnsan işi:** yok.

### A8 — İşçi iş parçacığının süreleri 4× yavaşlatmada ölçülemedi (v139)
- **Ne:** Chrome'un işlemci yavaşlatması (CDP `Emulation.setCPUThrottlingRate`) yalnız sayfanın ana iş parçacığına uygulanıyor; dizin işçisinin kurma/kayıt süreleri (kurulum 0,6 sn, kayıt 0,16 sn, yükleme 1,6 sn) yavaşlatılmamış süredir. Ana iş parçacığındaki takılma ölçümü bundan etkilenmez (hedef oydu).
- **Çözmek için:** işçi hedefine ayrı CDP oturumuyla yavaşlatma (Playwright işçi oturumu açmıyor) ya da gerçek düşük güçlü cihazda ölçüm.
- **İnsan işi:** isteğe bağlı — Kaan'ın telefonunda bir kez ölçüm (Ayarlar'da düğme yok; geliştirici araçlarıyla).

### A9 — g87-B (detayda sekme geçişi kaydırmayı korur) yük altında kararsız (v137'den beri)
- **Ne:** v139 tam paketinde bir kez düştü: detay penceresinin kaydırması sekme geçişinde 570 → 284 (pencere ve örtü 0). Düştüğü parçada boş bellek 534 MB'a inmişti; tek başına 3/3 geçti, 4. parça yeniden koşulunca geçti.
- **Hipotez (doğrulanmadı):** ölçüm, detay penceresi açılış animasyonu / geç gelen blok (oturum.js) düzeni oturtmadan alınıyor; `ms-sekme` geçişi kaydırmayı yeniden yazarken yeni içerik daha kısaysa tarayıcı sınıra kırpıyor.
- **Çözmek için:** bellek baskısını taklit ederek (CPU 4× + paralel yük) yeniden üretmek; üretilirse önce uygulamada mı testte mi olduğunu ayırmak.
- **İnsan işi:** yok.

### A10 — GitHub'ın CDN kenar önbelleği yayından sonra birkaç dakika eski dosya verebilir (v139)
- **Ne:** Service worker sayfayı her açılışta sunucuya doğrulatıyor (`cache: 'no-cache'`), tarayıcının kendi önbelleği artık sorun değil. Ama GitHub Pages'in önündeki CDN (Fastly) yayından hemen sonra bir süre eski `index.html` verebilir; tarayıcı tarafından aşılamaz.
- **Neden zararsız sayıldı:** kurulum sayfanın sürümünü denetler — CDN eski sayfa verirse yeni sürüm KURULMAZ (g139-V3), eski sürüm kovasıyla tutarlı çalışmaya devam eder; sonraki açılışta yeniden denenir. Eski sayfa açıkken yeni SW etkinse ve eski kova silinmişse modül 504 alır (karışık sürüm yerine hata; g139-S1). **Kapsanmayan durum:** yeni SW etkinken CDN eski `index.html` verirse, sayfanın açılışta yüklediği dosyalar da ağdan gelir ve CDN'den o anda kısmen eski, kısmen yeni olabilir (doğrulayıcı bulgusu, v139).
- **Çözmek için:** ölçmek — yayından sonra iki adreste `index.html` sürümünün kaç dakika eski kaldığını izlemek. Gerekirse sayfa 504 görünce kendini bir kez yenileyebilir.
- **İnsan işi:** yok.

### A11 — Geri/ileri önbelleğinden (bfcache) dönen sayfanın sürüm denetimi test edilemedi (v139)
- **Ne:** `index.html` `pageshow` (persisted) olayında kendi sürüm kovası yoksa sayfayı yeniler. Bu dal Playwright'ta tetiklenemedi (Chromium otomasyonda bfcache'i açmadı; doğrulayıcı da tetikleyemedi).
- **Çözmek için:** bfcache'in açık olduğu gerçek tarayıcıda elle deneme ya da Chrome DevTools "Back/forward cache" testi.
- **İnsan işi:** isteğe bağlı — telefonda: uygulamayı aç, başka bir sayfaya git, geri dön (yeni sürüm yayınlandıktan sonra).

### A12 — Google "image not available" tespiti yalnız boyuta bakıyor (v140)
- **Ne:** Google Books kapak görselinde CORS yok; tarayıcı içeriği okuyamaz, yalnız boyutu görür. Ölçüt: books.google.com + 128×170 (zoom=1), 575×750 (zoom=0/2), 57×80 (zoom=5). Tam bu boyutta GERÇEK bir Google kapağı yer tutucu sayılır ve kesikli çerçeveyle gösterilir.
- **Ölçüm:** 23 Eylül yedeğindeki 63 Google kapağının 62 gerçeği arasında bu boyutta olan 0 (en yakın 128×171 ×6, 128×166 ×2).
- **Çözmek için:** içerik denetimi (CORS'lu bir ara sunucu ya da worker'da özet karşılaştırması) — yeni dış uç gerektirir.
- **İnsan işi:** yok; yanlış işaret görülürse Kaan'ın bildirmesi.

### A13 — Yer tutucu taraması Baskı denetiminde AYRI DÜĞMEYLE çalışıyor (v140, VARSAYIM)
- **Ne:** Baskı denetimi ağsız ve kendiliğinden çalışmaz (v137 sözleşmesi). Yer tutucu taraması her kapağı yüklemek zorunda (ağlı), bu yüzden denetim penceresinde "Kapakları yükleyip yer tutucu ara (N)" düğmesine bağlandı; denetim açılınca kendiliğinden başlamaz. Listedeki gösterim (kesikli çerçeve) ise düğme beklemeden her yüklemede çalışır.
- **İnsan işi:** Kaan isterse tarama denetimle birlikte kendiliğinden başlatılabilir (tek satırlık değişiklik + test).

### A14 — Kütüphanede yer tutucu kapaklı kayıtlar duruyor; kayıtlar değiştirilmedi (v140)
- **Ne:** 23 Eylül yedeğinde 1 Google kaydı yer tutucu dönüyor (id=90z_ygEACAAJ). Görev metnindeki 70 BKM kaydı (Claude ölçümü, 1 Aralık) bu sürümden sonra gerçek kapağı göstermeli; v140 kayıtların `kapak` alanına dokunmaz, yer tutucu bulguları kendi-ISBN kapak tazelemesine bağlanmadı (o yol yalnız "kapak ↔ ISBN" bulgularını tazeler).
- **Çözmek için:** yer tutucu bulgular için de "kendi ISBN'iyle yeniden ara" (mevcut tazeleme yolu, önce yedek + geri al) — ayrı iş.
- **İnsan işi:** Ayarlar ▸ Zenginleştir ▸ Baskı denetimi ▸ "Kapakları yükleyip yer tutucu ara" ile listeyi görmek.

### A15 — BKM'nin hotlink davranışı değişirse (v140)
- **Ne:** Düzeltme tarayıcının Referer göndermemesine dayanıyor; BKM ileride Referer'siz isteği de engellerse (ör. yalnız kendi alan adından gelen Referer'e izin) kapaklar yine 512×512 yer tutucuya düşer — o zaman listede kesikli çerçeve görünür (tespit çalışır), gerçek kapak görünmez.
- **Çözmek için:** kapağı kullanıcının kendi kopyası olarak saklamak (ör. içe aktarmada indirip IndexedDB'ye) — bot korumasını atlatma DEĞİL, ama depolama ve telif kararı gerektirir.
- **İnsan işi:** öyle bir durumda karar Kaan'da.

---

## Çözülenler

- **2 Aralık 2026 (v140) — BKM kapakları "HOTLINK IMAGE NOT FOUND" görünüyordu:** uzak kapak gösteren her `<img>` ve kapak HEAD isteği Referer'siz (`no-referrer`); sayfa geneli politika yok (Google Books anahtarı referrer kısıtlı). Yer tutucu görseller (BKM 512×512, Open Library 1×1, Google 128×170…) listede kesikli çerçeveye döner, Baskı denetimi düğmeyle tarar. Canlıda (iki adres, 551 / 320 px) BKM kapağı 320×525 göründü, Google araması çalıştı (doğrulayıcı, 2 Aralık).
- **2 Aralık 2026 (v140) — iki kararsız test vakası:** g139-V2 kurulum dosyaları kovaya tek tek kopyalanırken yalnız index.html'i bekliyordu (artık minisearch.js'i de bekler); g127-E listedeki kapak `<img>` GET'ini tazeleme HEAD'i sayıyordu (artık yalnız HEAD). g127-E v139 koduyla da kırmızı (doğrulayıcı ölçtü); g139-V2'nin eski hâli v140 koduyla sıralı 6/6 kırmızı, yeni hâli 6/6 yeşil (v139 koduyla temiz ölçülmedi). Uygulama kodu değişmedi.

- **13 Kasım 2026 (v139) — v138-3 Dizin kaydı takılması:** dizin Web Worker'a taşındı; kayıt sırasında ana iş parçacığında uzun görev 0 (önce: 4× yavaşta 1,7–2,8 sn kayıt ana iş parçacığında).
- **13 Kasım 2026 (v139) — v138-5 Sürüm karışma penceresi:** sayfa tembel yüklediği dosyayı kendi sürümüyle ister (`?surum=`), SW o sürümün kovasından verir; eski kova o sürümle açık sayfa kalmayınca silinir; kovaya yalnız kurulumda (ve aynı sürümün HTML'i) yazılır; kurulum dosyaları tarayıcı önbelleğini atlayarak indirir ve sayfanın sürümünü denetler; gezinmede sayfa sunucuya doğrulatılır (eski HTML tarayıcı önbelleğinden açılmaz); kovası silinmiş eski sürüme yeni dosya verilmez (504); düşen kurulum etkin kovayı silmez; eski SW yalnız kendinden KÜÇÜK sürüm kovalarını siler (kurulmakta olan yeni sürümün kovasına dokunmaz), yarıda kalmış kurulumun geçici kovası da sonraki sürümde silinir. Gerçek service worker testleriyle ve vm vakalarıyla doğrulandı (g139-V1…V4, S1–S5). Kalan: A10, A11.
- **13 Kasım 2026 (v139) — v138-6 Dizin, kitap silinince kapalıyken kalıyordu:** dizin kapalıyken de kitap silinince işçi açılıp kayıt hemen siliniyor; silinen sözcükler kayıttan önce temizleniyor (vacuum).
- **13 Kasım 2026 (v139) — v138-4 Hata kaydı kalıntıları:** maskeleme listesi not/özet kaydedildiği an tazeleniyor; 2 kelimelik parça kuralı (iki kelime de ≥ 3 harf); ilk hata ≈13–20 ms (önce 247–534 ms); sahipsiz özet metni de maskeleniyor.
- **13 Kasım 2026 (v139) — Yazar zorunluluğu tutarsızlığı (13 Kasım bildirimi):** form, Birleştir, Goodreads, seri tarama ve Keşfet yazarsız kaydı almıyor; dışa aktarma ve taşıma indirmeden önce uygulamanın kendi doğrulamasından geçiyor.

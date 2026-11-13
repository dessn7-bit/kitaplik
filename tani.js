/* ===================== tani.js — v138 =====================
   HATA KAYDI (yalnız bu cihazda) — tn- ad alanı.

   Yakalanmayan hatalar (window 'error') ve reddedilip yakalanmayan
   promise'ler ('unhandledrejection') cihazda bir halka kayda yazılır:
   son 200 kayıt. Kayıt alanları: zaman, uygulama sürümü, hata türü,
   mesaj, dosya, satır:sütun, ekran (hangi sekme / hangi pencere açık).

   GİZLİLİK (sözleşme — testle kilitli):
   - Kitap adı, yazar, özet/not metni, oda kodu, adres, e-posta YAZILMAZ.
   - Tarayıcı bazı hata mesajlarına VERİ parçası koyar (ör. JSON.parse
     hatası girdinin ilk karakterlerini tırnak içinde yazar). Bu yüzden
     mesajdaki TIRNAK İÇİ her parça "…" olur; adresler yalnız dosya adına
     iner (sorgu dizesi, kullanıcı adı, jeton, oda yolu düşer); "auth=…"
     gibi anahtar=değer jetonları ve 24+ karakterlik opak dizgiler, 4 ve daha
     uzun rakam dizileri (yıl, ISBN, zaman damgası, telefon) ve e-posta
     biçimli her şey maskelenir; ardından kütüphanedeki kitap adları/yazarlar
     ve senkron oda kodu TAM SÖZCÜK olarak geçiyorsa "‹…›", özet/ontoloji/not
     metninden birebir gelen 3+ sözcüklük parça "‹metin›" olur. Error OLMAYAN
     red gerekçesinin içeriği hiç yazılmaz (yalnız türü).
   - Yığın izi (stack) SAKLANMAZ — yalnız ilk çerçevenin dosya adı ve
     satırı (yakalanmayan red olaylarında dosya bilgisi oradan gelir).
   - Üçüncü taraf servis YOK; kayıt ağa hiç çıkmaz. Senkrona, JSON yedeğine
     ve otomatik yedeğe girmez (ayrı localStorage anahtarı kk_tani_v1 —
     yedek gövdesi yalnız veri/özet/tercih anahtarlarını okur).
   Erken hatalar: index.html <head>'indeki küçük dinleyici bu dosya
   yüklenene kadar hataları window.__taniTampon'a biriktirir. */
(function () {
  'use strict';
  const SURUM = window.__SURUM || 'v139';   // v139: sayfa sürümü index.html <head>'inde (sw.js CACHE ile aynı — g138 E1 kilitler)
  const ANAHTAR = 'kk_tani_v1';
  const TAVAN = 200;
  const ESKI_TEKRAR_MS = 5000;   // aynı hata 5 sn içinde yinelenirse yeni kayıt değil sayaç (döngüye giren hata kaydı yutmasın)

  function oku() {
    try { const v = JSON.parse(localStorage.getItem(ANAHTAR) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  function yaz(liste) {
    try { localStorage.setItem(ANAHTAR, JSON.stringify(liste.slice(-TAVAN))); return true; }
    catch (e) { return false; }   // kota dolu: tanı kaydı uygulamanın verisinden önce GELMEZ
  }
  function dosyaAdi(u) {
    const s = String(u || '');
    if (!s) return '';
    if (/^(blob:|data:)/.test(s)) return s.slice(0, s.indexOf(':'));
    try {
      const url = new URL(s, location.href);
      if (url.origin !== location.origin) return url.hostname;          // dış kaynak: yalnız alan adı
      return url.pathname.split('/').pop() || 'index.html';
    } catch (e) { return s.split(/[?#]/)[0].split('/').pop().slice(0, 60); }
  }
  /* KÜTÜPHANE METNİ KAYNAKLARI (v139). v138 her hatada (60 sn önbellekle)
     bütün metni TEK dizgiye birleştirip noktalama düzleştiriyordu: gerçek
     kütüphanede ilk hata 0,25–0,5 sn (doğrulayıcı ölçümü) ve 60 sn içinde
     yazılan not maskelenmeyebiliyordu. Şimdi:
     - birleştirme YOK: özet/ontoloji için çekirdeğin bellekte zaten tuttuğu
       katlanmış kopya (__ozet.okuKatli) doğrudan, notlar için katlanmış dizi;
     - önbellek SÜRESİZ ama not/özet kaydedildiği AN boşalır (metinDegisti —
       index.html depoKaydet ve ozBellekKoy çağırır): bayat pencere yok;
     - pencere araması önce en uzun sözcüğü düz indexOf ile arar (hızlı),
       düzenli ifadeyi yalnız aday metinlerde çalıştırır. Ölçüm: g139 raporu. */
  let notOnbellek = null;
  function metinDegisti() { notOnbellek = null; }
  function kaynaklarAl(kitaplar, kat) {
    if (!notOnbellek) {
      notOnbellek = [];
      kitaplar.forEach(k => { if (k) (k.notlar || []).forEach(n => { if (n && n.metin) notOnbellek.push(kat(n.metin)); }); });
    }
    const ozetler = [];
    /* sahipsiz özetler de (kitabı silinmiş ama bellekte duran) — katliIdler */
    const idler = (window.__ozet && window.__ozet.katliIdler) ? window.__ozet.katliIdler() : kitaplar.map(k => k && k.id);
    if (window.__ozet && window.__ozet.okuKatli) idler.forEach(id => { if (id) { const m = window.__ozet.okuKatli(id); if (m) ozetler.push(m); } });
    return notOnbellek.concat(ozetler);
  }
  const rxKac = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function pencereVar(kelimeler, kaynaklar) {
    const enUzun = kelimeler.reduce((a, b) => (b.length > a.length ? b : a));
    const re = new RegExp('(?<![\\p{L}\\p{N}])' + kelimeler.map(rxKac).join('[^\\p{L}\\p{N}]+') + '(?![\\p{L}\\p{N}])', 'u');
    for (const m of kaynaklar) if (m.indexOf(enUzun) !== -1 && re.test(m)) return true;
    return false;
  }
  /* KISA PARÇA KURALI (v139): 2 sözcüklük pencere de maskelenir, ama yalnız
     iki sözcük de ≥ KISA_EN_AZ harfse — "is not", "of null" gibi kısa
     İngilizce kalıplar ve tek harfli parçalar elenir. Eşik ölçüldü (g139
     raporu: gerçek kütüphane + uygulamanın kendi hata mesajları). */
  const KISA_EN_AZ = 3;
  /* Kişisel veri olabilecek her şeyi mesajdan ayıklar (yukarıdaki sözleşme). */
  let temizlikSayisi = 0;   // test kancası: döngüdeki hata temizliği tekrar tekrar ödememeli
  function temizle(m) {
    temizlikSayisi++;
    let s = String(m == null ? '' : m);
    s = s.replace(/https?:\/\/[^\s"'`)]+/g, u => '<' + dosyaAdi(u) + '>');
    /* Tırnak içi her parça "…" olur; YALNIZ kod adı biçimindeki (ASCII,
       harf/rakam/_/$, ≤ 40) parça kalır — "reading 'alan'" gibi tanının
       asıl bilgisi o. Tek sözcüklük kitap adı yine aşağıdaki ad katmanında düşer. */
    s = s.replace(/"[^"]*"|“[^”]*”|'[^']*'|‘[^’]*’|`[^`]*`|«[^»]*»/g,
      q => /^['"`][A-Za-z_$][\w$]{0,39}['"`]$/.test(q) ? q : '…');
    s = s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '‹e-posta›');
    /* anahtar=değer biçimindeki jeton/oda/anahtar değerleri ve uzun opak dizgiler */
    s = s.replace(/\b(auth|token|key|access_token|id_token|oda|room|code|password|sifre)\s*[=:]\s*([^\s&,;]+)/gi, '$1=‹…›');
    s = s.replace(/\b(Bearer|Basic)\s+\S+/g, '$1 ‹…›');
    /* Opak jeton: JWT (eyJ… noktalı parçalar) ve AYRAÇSIZ 16+ harf-rakam karışık
       dizgi. Ayraçlı kod adları (kk_senkron_anlik_v1, lora-italik-latin-ext.woff2,
       window.__otoYedek2) tanının asıl bilgisidir — dokunulmaz (doğrulayıcı bulgusu). */
    s = s.replace(/\beyJ[\w-]*(?:\.[\w-]+)*/g, '‹jeton›');
    s = s.replace(/[A-Za-z0-9]{16,}/g, x => /\d/.test(x) && /[A-Za-z]/.test(x) ? '‹jeton›' : x);
    /* 4 ve daha uzun rakam dizisi (yıl, ISBN, damga, telefon); harften hemen
       sonra gelen sayı (v131-545, kk_..._v1) kod adının parçasıdır, kalır. */
    s = s.replace(/(?<![A-Za-z0-9_])\d[\d\s-]{2,}\d/g, '#');
    try {
      const kat = typeof katla === 'function' ? katla : (x => String(x).toLocaleLowerCase('tr'));
      const kitaplar = (typeof veri !== 'undefined' && veri && veri.kitaplar) || [];
      /* (1) ADLAR: kitap adı, yazar, çevirmen, yayınevi, seri ve oda kodu — yalnız
         TAM SÖZCÜK olarak (öncesi/sonrası harf-rakam değil) ve en az 4 harf.
         İlk sürüm alt dizgi arıyordu: yayınevi "Can" "Cannot read…"u, kitap
         adı "İon" "function"ı bozuyordu (doğrulayıcı, gerçek yedek). */
      const adlar = [];
      kitaplar.forEach(k => { if (k) [k.ad, k.adTr, k.yazar, k.cevirmen, k.yayinevi, k.seri].forEach(x => { if (x && String(x).trim().length >= 4) adlar.push(String(x).trim()); }); });
      try { const a = JSON.parse(localStorage.getItem('kk_senkron_v1') || '{}'); if (a && a.oda) adlar.push(String(a.oda)); } catch (e) { /* ayar yok */ }
      adlar.sort((a, b) => b.length - a.length);
      const sinir = c => !c || !/[\p{L}\p{N}]/u.test(c);
      const kucuk = x => String(x).toLocaleLowerCase('tr');   // Türkçe için uzunluk korunur (İ→i, I→ı)
      for (const a of adlar) {
        const ka = kucuk(a);
        let ks = kucuk(s), i = ks.indexOf(ka), guvenlik = 0;
        while (i !== -1 && guvenlik++ < 20) {
          if (sinir(ks[i - 1]) && sinir(ks[i + ka.length])) {
            s = s.slice(0, i) + '‹…›' + s.slice(i + ka.length);
            ks = kucuk(s); i = ks.indexOf(ka);
          } else i = ks.indexOf(ka, i + 1);
        }
      }
      /* (2) METİN: özet/ontoloji/not metninden birebir gelen ardışık sözcükler
         (tırnaksız da olsa): 3'lü pencere her zaman, 2'li pencere iki sözcük de
         ≥ KISA_EN_AZ harfse. Yalnız hata anında çalışır. */
      const kel = [...s.matchAll(/[\p{L}\p{N}]+/gu)];
      if (kel.length >= 2) {
        const kaynaklar = kaynaklarAl(kitaplar, kat);
        const kk = kel.map(x => kat(x[0]));
        const maske = new Array(kel.length).fill(false);
        for (let j = 0; j + 2 < kel.length; j++) {
          const p = kk.slice(j, j + 3);
          if (p.join(' ').length >= 10 && pencereVar(p, kaynaklar)) maske[j] = maske[j + 1] = maske[j + 2] = true;
        }
        for (let j = 0; j + 1 < kel.length; j++) {
          if (maske[j] && maske[j + 1]) continue;
          const p = kk.slice(j, j + 2);
          if (p[0].length >= KISA_EN_AZ && p[1].length >= KISA_EN_AZ && pencereVar(p, kaynaklar)) maske[j] = maske[j + 1] = true;
        }
        for (let j = kel.length - 1; j >= 0; j--) {
          if (!maske[j]) continue;
          let b = j; while (b > 0 && maske[b - 1]) b--;
          const bas = kel[b].index, son = kel[j].index + kel[j][0].length;
          s = s.slice(0, bas) + '‹metin›' + s.slice(son);
          j = b;
        }
      }
    } catch (e) { /* kütüphane okunamadı: önceki katmanlar yine uygulandı */ }
    return s.slice(0, 300);
  }
  function ekran() {
    const p = [];
    try { if (typeof durum !== 'undefined' && durum && durum.sekme) p.push(String(durum.sekme)); } catch (e) { /* çekirdek henüz yok */ }
    try { document.querySelectorAll('.ortu.acik').forEach(o => { if (o.id) p.push(o.id.replace(/^ortu/, '').toLowerCase()); }); } catch (e) { /* DOM yok */ }
    return p.join(' › ') || 'açılış';
  }
  function ilkCerceve(stack) {
    const m = /(?:@|at\s.*?\(?)((?:https?|blob|file):[^\s)]+?):(\d+):(\d+)/.exec(String(stack || ''));
    return m ? { d: dosyaAdi(m[1]), l: +m[2], c: +m[3] } : null;
  }
  function kayitKur(tur, mesaj, dosya, satir, sutun, stack) {
    let d = dosyaAdi(dosya), l = satir || 0, c = sutun || 0;
    if (!d) { const f = ilkCerceve(stack); if (f) { d = f.d; l = f.l; c = f.c; } }
    return { z: new Date().toISOString(), s: SURUM, tur, m: temizle(mesaj) || '(mesajsız)', d: d || '?', l, c, e: ekran(), n: 1 };
  }
  function ekle(k) {
    const liste = oku();
    const son = liste[liste.length - 1];
    if (son && son.m === k.m && son.d === k.d && son.l === k.l && son.tur === k.tur &&
        Date.parse(k.z) - Date.parse(son.sz || son.z) < ESKI_TEKRAR_MS) {
      son.n = (son.n || 1) + 1; son.sz = k.z;
    } else liste.push(k);
    yaz(liste);
    if (document.getElementById('tnListe')) ciz();
  }
  /* HAM TEKRAR DENETİMİ — temizlikten ÖNCE: döngüye giren bir hata (kaydırma,
     animasyon) her tekrarda temizlik maliyetini ödemesin. Aynı ham mesaj +
     dosya + satır 5 sn içinde gelirse yalnız son kaydın sayacı artar. */
  let sonHam = null;
  function hamTekrar(tur, mesaj, dosya, satir) {
    const a = tur + '\u0001' + mesaj + '\u0001' + (dosya || '') + '\u0001' + (satir || 0), t = Date.now();
    if (sonHam && sonHam.a === a && t - sonHam.t < ESKI_TEKRAR_MS) {
      sonHam.t = t;
      const liste = oku(), son = liste[liste.length - 1];
      if (son) { son.n = (son.n || 1) + 1; son.sz = new Date(t).toISOString(); yaz(liste); }
      return true;
    }
    sonHam = { a, t };
    return false;
  }
  function hataOlayi(e) {
    if (!e || (e.target && e.target !== window && !e.message)) return;   // kaynak yükleme hatası (img vb.) JS hatası değil
    const err = e.error;
    const mesaj = (err && err.name ? err.name + ': ' : '') + (err && err.message != null ? err.message : e.message);
    if (hamTekrar('hata', mesaj, e.filename, e.lineno)) return;
    ekle(kayitKur('hata', mesaj, e.filename, e.lineno, e.colno, err && err.stack));
  }
  function redOlayi(e) {
    const r = e && e.reason;
    /* Error OLMAYAN red gerekçesi (düz metin, nesne) çoğu zaman VERİNİN
       kendisidir (ör. reject(kitapAdi)) — içeriği yazılmaz, yalnız türü. */
    const mesaj = (r instanceof Error || (r && typeof r.message === 'string' && typeof r.name === 'string'))
      ? (r.name + ': ' + r.message)
      : '(Error olmayan red gerekçesi: ' + (r === null ? 'null' : typeof r) + (typeof r === 'string' ? ', ' + r.length + ' karakter' : '') + ')';
    if (hamTekrar('red', mesaj, '', 0)) return;
    ekle(kayitKur('red', mesaj, '', 0, 0, r && r.stack));
  }
  /* Erken tampon: head'deki dinleyicinin biriktirdiği ham olaylar */
  const tampon = window.__taniTampon || [];
  window.__taniTampon = null;
  tampon.forEach(x => { try { x.t === 'red' ? redOlayi(x.o) : hataOlayi(x.o); } catch (e) { /* tek kayıt düşerse diğerleri yine yazılsın */ } });
  window.addEventListener('error', hataOlayi);
  window.addEventListener('unhandledrejection', redOlayi);

  /* ---------------- Ayarlar ▸ Bu cihaz ▸ Tanı ---------------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function ciz() {
    const kap = document.getElementById('tnListe');
    const sayi = document.getElementById('tnSayi');
    if (!kap) return;
    const liste = oku();
    if (sayi) sayi.textContent = liste.length ? 'Kayıtlı hata: ' + liste.length + ' (en çok ' + TAVAN + ')' : 'Kayıtlı hata yok.';
    kap.innerHTML = liste.slice(-20).reverse().map(k =>
      '<li class="tn-satir"><span class="tn-ust">' + esc(new Date(k.z).toLocaleString('tr-TR')) + ' · ' + esc(k.s) + ' · ' +
      esc(k.e) + (k.n > 1 ? ' · ×' + k.n : '') + '</span><span class="tn-mesaj">' + esc(k.m) + '</span>' +
      '<span class="tn-yer">' + esc(k.d === '?' ? 'dosya bilinmiyor' : k.d) + (k.l && k.d !== '?' ? ':' + k.l + (k.c ? ':' + k.c : '') : '') + (k.tur === 'red' ? ' · reddedilen promise' : '') + '</span></li>').join('');
    const disa = document.querySelector('#ayBolumTani [data-act="tn-disa"]');
    const sil = document.querySelector('#ayBolumTani [data-act="tn-temizle"]');
    if (disa) disa.disabled = !liste.length;
    if (sil) sil.disabled = !liste.length;
  }
  function disaAktar() {
    const liste = oku();
    const govde = { tur: 'pinakes-tani', surum: SURUM, tarih: new Date().toISOString(),
      tarayici: navigator.userAgent, kayitSayisi: liste.length, kayitlar: liste };
    const blob = new Blob([JSON.stringify(govde, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pinakes-tani-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('[data-act^="tn-"]');
    if (!el) return;
    if (el.dataset.act === 'tn-disa') disaAktar();
    else if (el.dataset.act === 'tn-temizle') {
      try { localStorage.removeItem(ANAHTAR); } catch (h) { /* özel kip */ }
      ciz();
      if (typeof toast === 'function') toast('Tanı kaydı temizlendi');
    }
  });
  const grup = document.getElementById('aygCihaz');
  if (grup) grup.addEventListener('toggle', () => { if (grup.open) ciz(); });
  ciz();

  window.__tani = { SURUM, TAVAN, oku, temizle, ciz, disaAktar, metinDegisti, _kayitKur: kayitKur, _ekle: ekle,
    get _temizlikSayisi() { return temizlikSayisi; } };
})();

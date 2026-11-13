/* g138 test yardımcısı: hatayı GERÇEK bir dosyadan fırlatır (tanı kaydının
   dosya ve satır alanları sınanabilsin). Uygulama bu dosyayı yüklemez. */
window.__g138HataUret = function (mesaj) {
  const bos = null;
  if (mesaj) throw new Error(mesaj);
  return bos.alan;   // satır 6: TypeError
};

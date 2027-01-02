# Kapalı test: adım adım

Her adım sırayla yapılır. **Sen** yazanları yalnız hesap sahibi yapabilir.

## 1. Hesap (sen)

- [ ] play.google.com/console adresinde geliştirici hesabı açılır: bir kez 25 dolar, kimlik doğrulaması.
- [ ] Ayarlar > Ödeme profili doldurulur (ad, adres, banka, vergi). Abonelik bunsuz açılmaz.

Kişisel hesapta (13 Kasım 2023'ten sonra açılan) kural: en az **12 denemeci, 14 gün aralıksız** katılmış olmalı. Ayrılıp dönenin günü baştan başlar. Payı olsun diye 15–20 kişi çağrılır.

## 2. İmza anahtarı (sen, bir kez)

Bilgisayara program kurmak gerekmez: shell.cloud.google.com açılır, şu tek satır yapıştırılır:

```bash
S=$(openssl rand -hex 12); keytool -genkeypair -keystore yukleme.jks -alias tilotalk -keyalg RSA -keysize 2048 -validity 10000 -storepass "$S" -dname "CN=TiloTalk" 2>/dev/null; echo; echo "PLAY_ANAHTAR_SIFRE:"; echo "$S"; echo; echo "PLAY_ANAHTAR:"; base64 -w0 yukleme.jks; echo
```

- [ ] GitHub'da depo > Settings > Secrets and variables > Actions > New repository secret: çıkan iki değer `PLAY_ANAHTAR_SIFRE` ve `PLAY_ANAHTAR` adlarıyla eklenir.
- [ ] İki değer bir şifre kasasında saklanır. Kimseye ve sohbete yazılmaz, depoya konmaz. Kaybolursa Play Console'dan yükleme anahtarı yenilenir.

## 3. Paket

- [ ] GitHub > Actions > Google Play sürümü > Run workflow (dal: `main`). Yaklaşık 10 dakika sürer.
- [ ] Biten çalışmanın altından `tilotalk-aab` indirilir, sıkıştırılmış dosyadan `app-release.aab` çıkarılır.

## 4. Uygulama kaydı (sen)

- [ ] Play Console > Uygulama oluştur: ad `TiloTalk: İngilizce Öğren`, dil Türkçe, uygulama, ücretsiz.
- [ ] Mağaza girişi: metinler `REHBER.md` içindedir; görseller `magaza/` klasöründedir (`simge.png`, `one-cikan.png`, `ekran-1.jpg` … `ekran-6.jpg`).

### Uygulama içeriği formları

| Form | Cevap |
| --- | --- |
| Gizlilik politikası | https://bugrahasan24.github.io/kelime-sarayi/#belge/gizlilik |
| Reklam | Yok |
| Uygulama erişimi | Kısıtlı bölüm var. Not aşağıda |
| Hedef kitle | 13–15, 16–17, 18 ve üstü (13 altı seçilmez) |
| Haber, sağlık, finans, devlet uygulaması | Hayır |
| Reklam kimliği | Kullanılmıyor |
| Hesap silme adresi | https://bugrahasan24.github.io/kelime-sarayi/#belge/hesapsil |

Erişim notu (İngilizce yazılır):

> No login is needed: open the app and continue as a guest. All main sections can be tried for free. TiloTalk Pro is a Google Play subscription with a 7-day free trial; it unlocks the remaining levels, scenes and exam practice. An account is optional and only used for sync and the weekly league.

### Veri güvenliği

Veri toplanıyor: evet. İletimde şifreli: evet. Silme istenebilir: evet. Reklam ve izleme: yok. Satış: yok.

| Veri | Toplanır | Zorunlu mu | Amaç |
| --- | --- | --- | --- |
| Ad | Evet | İsteğe bağlı | Uygulamanın çalışması, hesap yönetimi |
| E-posta | Evet | İsteğe bağlı (hesap açılırsa) | Hesap yönetimi |
| Kullanıcı kimliği | Evet | İsteğe bağlı (hesap açılırsa) | Hesap yönetimi |
| Fotoğraf | Evet | İsteğe bağlı (profil resmi) | Uygulamanın çalışması |
| Uygulama etkileşimi (ilerleme, puan) | Evet | İsteğe bağlı (hesap açılırsa) | Uygulamanın çalışması |
| Ses kaydı | Evet, geçici işlenir | İsteğe bağlı ("Tilo'yu ara", ayrıca izinle) | Uygulamanın çalışması |
| Uygulama içi mesaj (Takıldığın cümleyi getir, sınav koçu) | Evet, geçici işlenir | İsteğe bağlı (ayrıca izinle) | Uygulamanın çalışması |
| Konum | Hayır, telefondan çıkmaz | | |

### İçerik derecelendirme anketi

Kategori: başvuru, eğitim. Şiddet, cinsellik, uyuşturucu, kumar, küfür: hayır. Kullanıcılar etkileşir mi: evet (haftalık lig; mesajlaşma yok). Konum paylaşılır mı: hayır. Dijital satın alma: evet.

## 5. Kapalı test (sen)

- [ ] Test > Kapalı test > Kanal oluştur. Ülke: Türkiye.
- [ ] Denemeciler: e-posta listesi açılır, 15–20 Gmail adresi eklenir.
- [ ] Geri bildirim adresi: kendi e-posta adresin.
- [ ] `app-release.aab` yüklenir, sürüm notu yapıştırılır, incelemeye gönderilir.
- [ ] Onaydan sonra katılım bağlantısı denemecilere gönderilir. 14 gün, 12. kişi katıldığında başlar.

Sürüm notu:

> TiloTalk'un ilk deneme sürümü. Kelime dersleri, resimli sahneler, Tilo ile konuşma ve YDT, YDS, YÖKDİL çalışması. Takıldığın her şeyi bize yaz.

## 6. Abonelik (sen)

- [ ] `REHBER.md` 6. adımdaki abonelik ve üç plan açılır, etkinleştirilir.
- [ ] Ayarlar > Lisans testi: kendi adresin ve **bütün denemeciler** eklenir. Ödeme ekranında "Test kartı" görünmeli; görünmüyorsa satın alınmaz, yoksa gerçek ücret çekilir.

Test kartıyla her şey hızlandırılmıştır: ücretsiz hafta yaklaşık 3 dakika, 1 aylık dönem 5 dakika sürer ve abonelik en çok 6 kez yenilenip biter. Pro'nun kendiliğinden kapanması hata değildir. Uygulamadaki Pro hediye kodları mağaza sürümünde çalışmaz.

## 7. Denemeciye mesaj

> Merhaba! İngilizce uygulamam TiloTalk'u herkese açılmadan önce denemeni istiyorum. Yalnızca Android telefon gerekiyor.
>
> 1. Şu bağlantıyı telefonunda, Play Store'daki Gmail hesabınla aç ve "Denemeci ol"a dokun: (BAĞLANTI)
> 2. Uygulamayı Play Store'dan indir. Büyük olduğu için Wi-Fi kullan.
> 3. 14 gün boyunca uygulamayı silme ve testten ayrılma. Günde birkaç dakika açman yeterli.
> 4. Takıldığın yeri ekran görüntüsüyle bana yaz.
>
> Pro'yu denerken ödeme ekranında "Test kartı" yazmalı. Yazmıyorsa devam etme, bana haber ver. Teşekkürler!

## 8. 14 günün planı

| Gün | Denemeciden istenen |
| --- | --- |
| 1 | Kurulum, seviye testi, ilk ders, bildirim izni |
| 2–3 | Birer ders; sesler ve Türkçe açıklamalar anlaşılıyor mu |
| 4 | Özel sekmesinde bir sahne: kelime, dinle, konuş, yaz |
| 5 | Mikrofonla konuşma; Tilo doğru duyuyor mu |
| 6 | Sınav koçuna bir soru |
| 7 | Test kartıyla Pro; sonra Ayarlar'dan iptal ve "Geri yükle" |
| 8–9 | Sınav yolu ya da 10 soruluk tanı testi |
| 10 | İnternetsiz bir ders, gece görünümü |
| 11 | Hesap açma, çıkış, yeniden giriş |
| 12–13 | Güncellenen sürüm; önce yazılan sorunlar düzeldi mi |
| 14 | Kısa anket |

Anket: Ne yapmaya çalışırken takıldın? En çok neyi kullandın? Neyi gereksiz buldun? Yarın silinse üzülür müydün? Pro'ya para verir miydin, neden?

Her sorun bir satırda tutulur: tarih, kim, telefon modeli, ne oldu, ne yapıldı. Üretim erişimi formu bunu sorar. Testin ortasında en az bir düzeltilmiş sürüm yüklenir. Denemeciler uygulamayı gerçekten kullanmazsa Google testi uzatabilir.

## 9. Kendi telefonunda bakılacaklar (sen)

- [ ] Uygulama açılıyor, resimler ve sesler geliyor
- [ ] Mikrofon izni, konuşma alıştırması, Tilo'yu ara
- [ ] Bildirim zamanında geliyor ve doğru yeri açıyor
- [ ] Geri tuşu uygulamayı kapatmadan bir önceki ekrana dönüyor
- [ ] Satın alma, iptal, geri yükleme (test kartıyla)
- [ ] Klavye yazı alanını örtmüyor
- [ ] Uçak modunda ders açılıyor
- [ ] Şikâyet gönderiliyor: Sahip ayarları'ndan kurallar yeniden yayımlanır, sonra ligde bir ad şikâyet edilip Şikâyetler'de göründüğüne bakılır

## 10. Üretim erişimi

14 gün dolunca Play Console > Pano > Üretim erişimi için başvur. Denemecileri nasıl bulduğun, ne söyledikleri ve neyi değiştirdiğin sorulur; cevaplar sorun listesinden, olduğu gibi yazılır. İnceleme genelde 7 gün ya da daha kısa sürer.

## iPhone

TestFlight'ta 12 kişi ve 14 gün şartı yoktur; Apple Developer üyeliği ve `appstore/REHBER.md` 6. adımdaki dört gizli değer gerekir. Bunlar girilmediği için yükleme şu an çalışmaz.

Kaynaklar: [denemeci şartı](https://support.google.com/googleplay/android-developer/answer/14151465), [abonelik denemesi](https://developer.android.com/google/play/billing/test/subscriptions), [boyut sınırları](https://support.google.com/googleplay/android-developer/answer/9859372)

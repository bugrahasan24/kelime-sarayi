# TiloTalk'u App Store'a çıkarma

Uygulama aynı sayfadır; bu klasör onu gerçek bir iPhone uygulamasına çevirir. Eklenenler: App Store aboneliği (StoreKit 2), telefonun kendi bildirimleri, ana ekran widget'ları (kelime, seri, sınav sayacı, Tilo panosu) ve kilit ekranında seri, titreşim.

## Sıra

1. **Apple Developer üyeliği.** developer.apple.com adresinden, yıllık ücretli. Üyelik olmadan mağazaya yüklenemez.
2. **App Store Connect > Uygulamalar > +** Ad: `TiloTalk`, dil: Türkçe, paket kimliği: `com.tilotalk.app`. Kimlik doluysa başka bir ad seçilir ve bu klasörde `com.tilotalk.app` geçen her yer değiştirilir.
3. **Certificates, Identifiers & Profiles > Identifiers:** `com.tilotalk.app` ve `com.tilotalk.app.widget` için App Groups açılır, `group.com.tilotalk.app` eklenir. İlk kimlikte In-App Purchase da açık olmalıdır.
4. **Sözleşmeler, vergi ve banka bilgileri** App Store Connect > İşletme bölümünde doldurulur. Bitmeden abonelikler görünmez.
5. **Abonelikler:** tek grup, adı `TiloTalk Pro`. Üç ürün (fiyatlar kullanıcı kararı; 3 aylık `tilotalk.pro.uc` şimdilik açılmaz):

| Ürün kimliği | Süre | Fiyat | Tanıtım teklifi |
| --- | --- | --- | --- |
| `tilotalk.pro.ay` | 1 ay | 199,99 TL | 1 hafta ücretsiz |
| `tilotalk.pro.alti` | 6 ay | 799,99 TL | 1 hafta ücretsiz |
| `tilotalk.pro.yil` | 1 yıl | 999,99 TL | 1 hafta ücretsiz |

Fiyatlar uygulamadakiyle aynı girilir (Sahip ayarları > Fiyatlar). Mağaza sürümü fiyatı App Store'dan okur, elle değiştirmek gerekmez.

6. **Yükleme, Mac olmadan:** App Store Connect > Kullanıcılar ve Erişim > Entegrasyonlar bölümünde "App Manager" yetkili bir API anahtarı oluşturulur. Depoda Settings > Secrets and variables > Actions altına dört değer eklenir:
   - `APPLE_TAKIM`: takım kimliği (Membership sayfasında)
   - `ASC_ANAHTAR_NO`: anahtarın kimliği
   - `ASC_YAYINCI`: Issuer ID
   - `ASC_ANAHTAR`: indirilen .p8 dosyasının içeriği

   Sonra Actions > App Store sürümü > Run workflow, "TestFlight'a yükle" işaretlenir. İmzalama sertifikasını Apple'ın hizmeti oluşturur; bunun için anahtara "Admin" yetkisi gerekebilir.
7. **Mac ile:** `cd appstore && npm ci --ignore-scripts && npm run hazirla && cd ios && xcodegen && open TiloTalk.xcodeproj`. Satın alma, `TiloTalk.storekit` dosyasıyla para ödemeden denenir.
8. TestFlight'ta satın alma, geri yükleme, bildirim ve widget denenir, ekran görüntüleri alınır, incelemeye gönderilir. Abonelikler ilk sürümle birlikte incelemeye eklenir.

## Mağaza metinleri

- **Ad:** TiloTalk
- **Alt başlık (30):** İngilizce kelime ve cümle
- **Anahtar kelimeler (100):** `kelime,ingilizce,öğren,gramer,yds,ydt,yökdil,sınav,telaffuz,konuşma,dinleme,hikaye`
- **Tanıtım metni:** Her gün birkaç dakika. Tilo ile kelime, cümle, gramer ve konuşma.
- **Kategori:** Eğitim
- **Gizlilik politikası adresi:** https://bugrahasan24.github.io/kelime-sarayi/#belge/gizlilik
- **Kullanım koşulları adresi:** https://bugrahasan24.github.io/kelime-sarayi/#belge/kosul (açıklamanın sonunda da durur)

**Açıklama:**

> TiloTalk ile İngilizceyi sıfırdan C2'ye kadar kendi hızında öğren.
>
> • Kısa dersler: kelime, cümle, gramer, dinleme ve konuşma
> • Unutmaya başladığın kelimeyi tam zamanında karşına çıkaran akıllı tekrar
> • Yanlış yapınca nedenini açıklayan "Neden?" düğmesi
> • Söylediğini telefonunda dinleyip hangi kelimeyi düzelteceğini gösteren konuşma alıştırmaları
> • Oyunlar, haftalık lig, rozetler ve arkadaşınla ortak seri
>
> TiloTalk Pro: bütün seviyeler, sınırsız can, doğal ses, cümle ve gramer dersleri, sesli kitaplar, phrasal verb’ler ve YDT, YDS ve YÖKDİL hazırlığı.
>
> Pro bir aboneliktir. Uygun hesaplarda ve seçili planlarda 7 günlük ücretsiz deneme sunulabilir. Deneme sonunda iptal edilmemişse ekranda gösterilen ücret alınır. Dönem bitmeden en az 24 saat önce iptal edilmezse yenilenir. Abonelik App Store hesap ayarlarından yönetilir.
> Kullanım koşulları: https://bugrahasan24.github.io/kelime-sarayi/#belge/kosul
>
> TiloTalk'un sınavları düzenleyen kurumlarla bağlantısı yoktur.

## İnceleme için bilinmesi gerekenler

- Hesap isteğe bağlıdır; misafirler ücretsiz içeriğe erişebilir. Pro içeriği için etkin abonelik veya uygun bir deneme gerekir. Hesap silme: Ayarlar > Hesap.
- Ligdeki sanal rakipler uygulamada böyle adlandırılır.
- Mağaza sürümünde Pro kodu ve indirim kodu girişi yoktur, "Geri yükle" vardır. Google ile giriş gösterilmez (gösterilirse Apple ile giriş de zorunlu olur).
- **Uygulama gizliliği formu:** ad, e-posta, kullanıcı kimliği, oyun içeriği, ürün etkileşimi. Hepsi kullanıcıyla ilişkili, yalnızca uygulamanın çalışması için; izleme yok. **Ses verisi:** alıştırmalardaki ses telefonda çözülür, gönderilmez. “Tilo’yu ara” bölümünde ise kullanıcı açık rıza verirse konuştuğu ses, son cümleler ve seviyesi cevap hazırlansın diye Cloudflare’a gider, orada saklanmaz. Bu bölüm 18 yaşından küçüklere kapalıdır.
- **Diğer kullanıcı içeriği** çevrimiçi koça iletilen soruları ve son konuşma metinlerini kapsar. Kullanıcı ayrıca OpenAI seçerse konuşma metni ve seviye bilgisi Cloudflare üzerinden OpenAI’a iletilir. Sağlayıcı güvenlik kayıtları tutabilir.
- Ses ve diğer kullanıcı içeriği iOS gizlilik dosyasında uygulama işlevi için, kullanıcıyla ilişkilendirilmeden ve izleme yapılmadan beyan edildi. Göndermeden önce sunucudaki saklama sürelerini ve istek sınırı için kullanılan rastgele anahtarın hesap veya cihazla ilişkilendirilmediğini doğrulayın. App Store Connect beyanını da gerçek veri akışıyla eşleştirin.

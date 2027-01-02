# TiloTalk'u Google Play'e çıkarma

Uygulama aynı sayfadır; bu klasör onu gerçek bir Android uygulamasına çevirir (Capacitor 8, hedef Android 16 / API 36, Play Billing 9). Eklenenler: Google Play aboneliği, telefonun kendi bildirimleri, titreşim, paylaşma penceresi, geri tuşu. Android widget'ı yoktur.

Paket `.github/workflows/playstore.yml` ile GitHub'da derlenir; Android Studio gerekmez. Her derlemede uygulama iki benzetilmiş telefonda (Android 11 ve 15) açılıp denenir.

Kapalı testin adım adım listesi, form cevapları ve denemeci mesajı: `KAPALI-TEST.md`.

## Sıra

1. **Geliştirici hesabı.** play.google.com/console, bir kez 25 dolar. Kimlik doğrulaması ister. Kişisel hesapta yayından önce en az 12 denemecinin 14 gün aralıksız katıldığı bir kapalı test zorunludur; şirket hesabında (D-U-N-S numarası ister) zorunlu değildir.
2. **Ödeme profili** (Play Console > Ayarlar > Ödeme profili): ad, adres, vergi ve banka bilgisi. Bitmeden abonelik açılamaz.
3. **Uygulama oluştur:** ad `TiloTalk`, dil Türkçe, uygulama, ücretsiz. Paket adı ilk yüklemede `com.tilotalk.app` olur ve bir daha değişmez.
4. **İmza anahtarı** (yükleme anahtarı). Bir kez üretilir:
   `keytool -genkeypair -v -keystore yukleme.jks -alias tilotalk -keyalg RSA -keysize 2048 -validity 10000`
   GitHub'da Settings > Secrets and variables > Actions altına iki değer eklenir: `PLAY_ANAHTAR` (dosyanın base64 hâli) ve `PLAY_ANAHTAR_SIFRE`. Dosya ve şifre depoya konmaz. Kaybolursa Play Console'dan yenisi istenebilir.
5. **Paket:** Actions > Google Play sürümü > Run workflow. Biten çalışmadan `tilotalk-aab` indirilir, Play Console > Test > Kapalı test bölümüne yüklenir. Sürüm numarası her derlemede kendiliğinden artar.
6. **Abonelik** (Para kazanma > Abonelikler; önce bir paket yüklenmiş olmalı). Tek abonelik, kimliği `tilotalk.pro`, adı `TiloTalk Pro`. İçinde otomatik yenilenen temel planlar:

| Temel plan kimliği | Süre | Fiyat | Teklif |
| --- | --- | --- | --- |
| `ay` | 1 ay | 199,99 TL | 7 gün ücretsiz |
| `alti` | 6 ay | 799,99 TL | 7 gün ücretsiz |
| `yil` | 1 yıl | 999,99 TL | 7 gün ücretsiz |

   3 aylık plan (`uc`) kapalıdır, açılmaz (kullanıcı kararı).

   Teklif: "Yeni müşteri edinme", bu aboneliği hiç almamış olanlar, tek aşama, ücretsiz deneme, 7 gün. Başka süre girilirse uygulama onu deneme saymaz. Uygulama fiyatı Play'den okur; Play'de açılmayan plan görünmez.
7. **Lisans testi** (Ayarlar > Lisans testi): kendi Gmail adresin eklenir, satın alma ücret alınmadan denenir. Satın alma, iptal, geri yükleme, bildirim, mikrofon ve geri tuşu gerçek telefonda denenir.
8. 14 gün dolunca "Üretim erişimi" istenir, onaydan sonra yayına alınır.

Not: Çok eski “Android System WebView” sürümünde (Android 11 benzetilmiş telefondaki 83) uygulama çalışır ama ana sayfanın renkleri bozuk görünür. Play'li telefonlarda bu parça kendiliğinden güncellenir.

## Mağaza kaydı

- **Ad (30):** TiloTalk: İngilizce Öğren
- **Kısa açıklama (80):** Kısa dersler, Tilo ile konuşma ve YDT, YDS, YÖKDİL çalışması.
- **Kategori:** Eğitim
- **Gizlilik politikası:** https://bugrahasan24.github.io/kelime-sarayi/#belge/gizlilik
- **Hesap silme adresi:** https://bugrahasan24.github.io/kelime-sarayi/#belge/hesapsil
- **Simge:** 512 px, `icons/tilo-512.png`. Simge, 1024 × 500 öne çıkan görsel ve altı ekran görüntüsü `magaza/` klasöründe hazırdır.

**Uzun açıklama:**

> TiloTalk ile İngilizceyi sıfırdan C2'ye kadar kendi hızında öğren.
>
> • Kısa dersler: kelime, cümle, dil bilgisi, dinleme ve konuşma
> • Unutmaya başladığın kelimeyi zamanında karşına çıkaran tekrar
> • Resimli sahneler: otelde, havaalanında, iş görüşmesinde geçen kelimeyi öğren, dinle, konuş, yaz
> • Tilo ile İngilizce konuşma ve cümlelerinin daha doğal hâli
> • Takıldığın cümleyi getir, Tilo Türkçe açıklasın
> • YDT, YDS ve YÖKDİL için çalışma yolu ve özgün denemeler
> • Alıştırmalar, haftalık lig, rozetler ve arkadaşınla ortak seri
>
> TiloTalk Pro: bütün seviyeler, sınırsız can, doğal ses, cümle ve dil bilgisi dersleri, sesli kitaplar ve sınav yolu.
>
> Pro bir aboneliktir. İlk 7 gün ücretsizdir; iptal edilmezse seçtiğin planla yenilenir. İstediğin zaman Google Play > Abonelikler bölümünden iptal edebilirsin.
> Kullanım koşulları: https://bugrahasan24.github.io/kelime-sarayi/#belge/kosul
>
> TiloTalk'un sınavları düzenleyen kurumlarla bağlantısı yoktur ve sınav sonucu garantisi vermez.

## Formlar (Uygulama içeriği)

- **Reklam:** yok.
- **Uygulamaya erişim:** misafir olarak açılır. Pro bölümleri için inceleyiciye not: 7 günlük deneme ile açılır.
- **Hedef kitle:** Çocuk yaş grupları (13 altı) seçilirse Aileler politikası devreye girer. Karar sahibindir; öneri 13 yaş ve üstü.
- **Veri güvenliği:** ad (isteğe bağlı), e-posta, kullanıcı kimliği, uygulama etkileşimi: toplanır, hesaba bağlı, uygulamanın çalışması için, iletimde şifreli, silinebilir. Ses: "Tilo'yu ara"da ayrıca izin verilirse Cloudflare'a gider, saklanmaz (geçici işleme). Uygulama içi mesaj: "Takıldığın cümleyi getir"de yazılan cümle ve sınav koçunda yazılan soru, izin verilirse Cloudflare'a gider, saklanmaz (geçici işleme). Konum: yalnız telefonda işlenir, toplanmaz. Fotoğraf: hesap açılırsa profil resmi. Reklam ve izleme yok, satış yok.
- **Yapay zekâ içeriği:** Tilo ile konuşma cevap üretir. Uygunsuz cümle uygulamadan çıkmadan şikâyet edilir (konuşma özeti > "Tilo'nun bir cümlesini şikâyet et"; "Takıldığın cümleyi getir" cevabının altında "Açıklamayı şikâyet et").
- **Kullanıcı içeriği:** başkaları ligde yalnız ilk ad, soyadının baş harfi ve hazır karakter görür; mesajlaşma yoktur. Ad şikâyet edilebilir ve gizlenebilir. Şikâyetler: Sahip ayarları > Şikâyetler.
- **İçerik derecelendirme:** anketle doldurulur; kullanıcılar çevrimiçi etkileşir (yarış, lig), konum paylaşılmaz.

## Boyut

Paket telefona yaklaşık 540 MB iner (1 Ocak 2027; 150 MB kadarı büyük kelime resimleri, `img/kr2`). Mobil veride Play uyarı gösterir. Toplam sınır 4 GB. Play sınırı ana bölümde 200 MB olduğu için sesler, resimler ve konuşma tanıma `icerik` paketindedir (uygulamayla birlikte iner).

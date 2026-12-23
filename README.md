# TiloTalk

Tilki Tilo ile A1 Başlangıç'tan C2 Usta'ya İngilizce: 8.684 kelime ve 3.318 günlük cümle ve deyim (Oxford 3000/5000, CEFR-J ve Kelly listelerine göre doğru seviyelerinde), 48 diyalog, A1–C2 tüm gramer konuları ve 30 sesli kitap.

- **İlk açılış:** isim yazılır, bir avatar ya da kendi fotoğrafın seçilir, ardından seviye tespit sınavına girilir ya da en baştan başlanır.
- **Dersler:** kelime, cümle, diyalog ve gramer dersleri. Kartı sağa kaydır "Öğrendim", sola kaydır "Tekrar edeceğim"; ardından yaklaşık 20 soruluk test ve en fazla 30 puan. Sorular dönüşümlü gelir: eşleştirme, doğru şık, dinleme, harf dizme, boşluk doldurma, konuşma; cümle ve diyalog derslerinde bir de duyduğunu dizme. Ders sonunda yanlış yapılanlar listelenir. Uygulama kapanırsa ders kaldığı yerden sürer; çarpıya basınca üzgün Tilo "devam mı, çıkış mı" diye sorar. Bir ders bitmeden sonrakine geçilmez; ana sayfadaki "ders tamam" satırı bütün derslerin listesini açar.
- **Yanlışlarım:** derslerde ve oyunlarda yanlış yapılan sorular saklanır, ana sayfadan yeniden çözülür; doğru bilinen listeden çıkar.
- **Tekrar et:** "Tekrar edeceğim" denen kelimeler ve cümleler, hatırlandıkça açılan aralıklarla geri gelir.
- **Seviyeler:** her seviye sınavla açılır. Ayarlardaki serbest modla tüm seviyeler açılır ve can sistemi kapanır.
- **Gramer:** 97 konu, her biri 8–13 kaydırmalı sayfa: kural, tablo, bol örnek (seslendirmeli) ve sık yapılan hatalar. Sonda 20 soruluk test: boşluk doldurma, yazma ve doğru seçeneği işaretleme.
- **Puan ve lig:** puanlar derslerden, oyunlardan ve kitaplardan gelir. 30 kişilik haftalık ligler Pirinç III'ten Elmas I'e uzanır; yükselme ve düşme hatları canlı hesaplanır.
- **Konuşma ve dinleme:** "Şu an konuşamıyorum" ve "Şu an dinleyemiyorum" düğmeleri o soruyu başka bir alıştırmayla değiştirir.
- **Oyunlar:** 15 oyun, her gün farklı bir "Günün oyunu", yıldız ve rekorlar. Eş Bul ve Yıldırım 60 saniye sürer.
- **Kitaplar:** her seviyeden 5 kitap. Altı çizili kelimeye dokununca anlamı küçük bir kutuda çıkar. Kitabın sonunda 5 soru vardır; en az 3'ü ilk seferde bilinince kitap biter ve puan gelir. Yanlışta cevabı kanıtlayan cümle gösterilir, okurken bakılan kelimeler tek dokunuşla tekrar listesine eklenir.
- **Profilim:** öğrenilen kelime, cümle ve gramer sayısı, doğruluk oranı, haftalık puan grafiği, seviyeler, Tilo'nun dolabı ve rozetler (lig yükselme görevi de rozetlerin içinde); lig alt sekmede. Profil resmi kendi fotoğrafın olabilir (yalnızca cihazda saklanır).
- **Seri:** üstteki aleve basınca açılır; canlı takvim, tam hafta, seri hedefi, seri koruması ve seri sandıkları.
- **Ses:** kelimeler, cümleler, diyaloglar ve kitaplar doğal bir insan sesiyle. Telefon sessize alınsa da çalar.
- Gündüz ve gece teması. Uygulama her zaman dikey durur: telefon yan çevrilse de ekran dönmez, yakınlaştırma kapalıdır.

Telefona kurmak için yayındaki adresi açıp tarayıcı menüsünden **Ana ekrana ekle** (iPhone: Safari > Paylaş) ya da **Uygulamayı yükle** (Android: Chrome) seç. İlk açılıştan sonra internetsiz çalışır; ilerleme telefonda saklanır. Sesler ve resimler ilk kullanıldıklarında telefona kaydedilir.

- **Hesap:** Profil > Ayarlar > Hesap bölümünden e-posta ya da Google ile giriş yapılır (Firebase Authentication, `fb.js`).

- **Ücretsiz ve Pro:** A1–C1 kelimeleri, bütün oyunlar, A1'in ilk kitabı, seviye tespiti, lig ve rozetler ücretsizdir. Cümle, diyalog ve gramer dersleri, C2, bütün kitaplar ve Birlikte oyna Pro sürümündedir. Satın alma henüz açık değildir, ödeme alınmaz.

- **Rakip bul:** Ana sayfanın en altı > Birlikte oyna > Rakip bul. Aynı seviyeyi seçen çevrimiçi biriyle bire bir eşleşilir; ikisi de aynı 10 şıklı soruyu (kelime, cümle ve gramer karışık) soru başına 10 saniyede çözer. Eşleşme `queue/{seviye}` belgesiyle, Firestore transaction'ı ile yapılır.
- **Yarışma odası:** Ana sayfanın en altı > Birlikte oyna > Yarışma odası. Giriş yapan biri tür (kelime, cümle ya da gramer konusu), seviye ve soru sayısını (10/20/30) seçip oda kurar; kodu ya da bağlantıyı paylaşır. 10 kişiye kadar herkes aynı soruları aynı anda çözer, sıralama canlı güncellenir (Firestore, `live.js`; kurallar `firestore.rules`).

Veri dosyaları (`words6.json`, `phrases.json`, `dialogs.json`, `gram.json`, `books.json`, `a/idx.json`, `ab/*.json`) içeriklerinin parmak iziyle çağrılır (`words6.json?v=…`) ve telefonda saklanır; değişmeyen dosya bir daha indirilmez. Biri değişirse `index.html` ile `sw.js` içindeki `?v=` değeri (SHA-256'nın ilk 8 hanesi) de yenilenmelidir.

Lig rakipleri gerçek kişiler değil, uygulamanın oluşturduğu sanal oyunculardır. Cihazlar arası eşitleme henüz yok.

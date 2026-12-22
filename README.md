# TiloTalk

Tilki Tilo ile A1 Başlangıç'tan C2 Usta'ya İngilizce: 8.684 kelime ve 3.318 günlük cümle ve deyim (Oxford 3000/5000, CEFR-J ve Kelly listelerine göre doğru seviyelerinde), 48 diyalog, A1–C2 tüm gramer konuları ve 30 sesli kitap.

- **İlk açılış:** isim yazılır, bir avatar ya da kendi fotoğrafın seçilir, ardından seviye tespit sınavına girilir ya da en baştan başlanır.
- **Dersler:** kelime, cümle, diyalog ve gramer dersleri. Kartı sağa kaydır "Öğrendim", sola kaydır "Tekrar edeceğim"; ardından kısa test ve en fazla 30 puan. Bir ders bitmeden sonrakine geçilmez.
- **Seviyeler:** her seviye sınavla açılır. Ayarlardaki serbest modla tüm seviyeler açılır ve can sistemi kapanır.
- **Gramer:** 97 konu, her biri 8–13 kaydırmalı sayfa: kural, tablo, bol örnek (seslendirmeli) ve sık yapılan hatalar. Sonda 12 soruluk test: boşluk doldurma, çeviri, doğru/yanlış, dinleme, hatayı bulma, sıralama ve yazma. Ana sayfada her gün sıradaki konu.
- **Puan ve lig:** puanlar derslerden, oyunlardan ve kitaplardan gelir. 30 kişilik haftalık ligler Pirinç III'ten Elmas I'e uzanır; yükselme ve düşme hatları canlı hesaplanır.
- **Konuşma ve dinleme:** "Şu an konuşamıyorum" ve "Şu an dinleyemiyorum" düğmeleri o soruyu başka bir alıştırmayla değiştirir.
- **Oyunlar:** 14 oyun, her gün farklı bir "Günün oyunu", yıldız ve rekorlar. Eş Bul ve Yıldırım 60 saniye sürer.
- **Kitaplar:** her seviyeden 5 kitap. Altı çizili kelimeye dokununca anlamı küçük bir kutuda çıkar.
- **Profilim:** puanlar, görevler, rozetler, puanla açılan 20 kıyafetlik Tilo dolabı; lig alt sekmede. Profil resmi kendi fotoğrafın olabilir (yalnızca cihazda saklanır).
- **Seri:** üstteki aleve basınca açılır; canlı takvim, tam hafta, seri hedefi, seri koruması ve seri sandıkları.
- **Ses:** kelimeler, cümleler, diyaloglar ve kitaplar doğal bir insan sesiyle. Telefon sessize alınsa da çalar.
- Gündüz ve gece teması. Uygulama her zaman dikey durur: telefon yan çevrilse de ekran dönmez, yakınlaştırma kapalıdır.

Telefona kurmak için yayındaki adresi açıp tarayıcı menüsünden **Ana ekrana ekle** (iPhone: Safari > Paylaş) ya da **Uygulamayı yükle** (Android: Chrome) seç. İlk açılıştan sonra internetsiz çalışır; ilerleme telefonda saklanır. Sesler ve resimler ilk kullanıldıklarında telefona kaydedilir.

- **Hesap:** Profil > Ayarlar > Hesap bölümünden e-posta ya da Google ile giriş yapılır (Firebase Authentication, `fb.js`).

- **Rakip bul:** Oyunlar > Birlikte oyna > Rakip bul. Aynı seviyeyi seçen çevrimiçi biriyle bire bir eşleşilir; ikisi de aynı 10 şıklı soruyu (kelime, cümle ve gramer karışık) soru başına 10 saniyede çözer. Eşleşme `queue/{seviye}` belgesiyle, Firestore transaction'ı ile yapılır.
- **Yarışma odası:** Oyunlar > Yarışma odası. Giriş yapan biri tür (kelime, cümle ya da gramer konusu), seviye ve soru sayısını (10/20/30) seçip oda kurar; kodu ya da bağlantıyı paylaşır. 10 kişiye kadar herkes aynı soruları aynı anda çözer, sıralama canlı güncellenir (Firestore, `live.js`; kurallar `firestore.rules`).

Lig rakipleri gerçek kişiler değil, uygulamanın oluşturduğu sanal oyunculardır. Cihazlar arası eşitleme henüz yok.

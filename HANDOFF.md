# HANDOFF — TiloTalk

## Kimlik
- Uygulama: TiloTalk (tek sayfa `index.html`, `sw.js`, veri `*.json`; iOS kabuğu `appstore/`)
- Aktif sürüm: v109 + revize paketi (önbellek `tilotalk-v118`)
- Yayın dalı: `main`
- Claude sayfası (yalnız sahibine açık): https://claude.ai/artifact/4Nq7Fgs3jha6fxPBx8WgsF

## Kurallar (metinler onaysız değişmez)
- Alev dönüşümü: Alev rengi değişince tam ekran dönüşüm; “Alevin artık [renk]!” / “[gün] gündür ateşini hiç söndürmedin.”
- Tilo ses/hız: Tüm seviyelerde normal hız; cümle arası boşluklar azaltıldı.
- Tilo tepki sözleri: “Oh, okay.”, “Right, got it.”, “Mm, I hear you.”, “Okay, I understand.”, “Ah, good to know.”, “Oh, really?”, “Got it, thanks.”, “Okay, I’m with you.”, “Ah, now I get it.”, “Right, I follow you.”
- Tilo düşünme sözleri: “Hmm, let me think.”, “Well, let me think.”, “Hmm, one second.”, “Okay, let me see.”, “Well, how do I say this?”, “Hmm, good one.”
- “I see” tepki sözü olarak kaldırıldı; hazır (çevrimdışı) diyaloglardaki “I see” cümleleri kalır.
- İzin sayfası: Başlık “Sana daha iyi yardımcı olalım”, metin “Sana daha iyi hizmet verebilmemiz için şu izinlere ihtiyacımız var.”, mikrofon “Söylediklerini duyup telaffuzunu düzeltebilmemiz için”, bildirimler “Dersini, serini ve tekrarlarını sana zamanında hatırlatabilmemiz için”, konum “Ders kartındaki manzarayı bulunduğun yerdeki güne göre ayarlayabilmemiz için”, alt yazı “İstediğin zaman telefonunun ayarlarından değiştirebilirsin.”, tuş “Devam”.
- Konum penceresi: “Konumun kapalı” / “Açarsan ders kartındaki manzara bulunduğun yerdeki vakte göre değişir. Açmazsan saate göre değişir. Konumun yalnızca telefonunda kalır.” / “Konumu aç” / “Şimdi değil”.
- Onay bağlantısı: “Nerede ve nasıl işlendiğini oku (Açık Rıza Metni)”
- Konum ve vakit: Konuma ulaşılıyorsa sorulmaz; konumla ezan vakti, konumsuz 08–13 sabah, 13–16 öğle, 16–18 ikindi, 18–20 akşam, 20–08 gece.
- Saat alanı: ayrı boyanan katman yok; her ekran kendi zeminiyle tepeye uzanır (`black-translucent`). Krem ekranlarda beyaz saat yazısı kabul edildi. App Store sürümünde yazı rengi `sbSet` ile değişir.
- Logo: Tilo harflerin arkasından bakar, ağzı görünmez; TiloTalk yazısı seviye çubuğu ve alevden biraz yukarıda.
- Logo hareketleri: Dakikada bir sırayla çift göz kırpma, göz kısma, kaş kaldırma.

## Durum
- Yapıldı: revize paketinin tamamı, gramer denetimi ve 10 eksik konu (`GRAMER-DENETIM.md`), saat alanı, status-bar eklentisi.
- Denenmedi: gerçek iPhone (saat alanı, `little` ve ders giriş sesi).

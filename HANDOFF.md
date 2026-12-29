# HANDOFF — TiloTalk

## Kimlik
- Uygulama: TiloTalk (tek sayfa `index.html`, `sw.js`, veri `*.json`; iOS kabuğu `appstore/`)
- Aktif sürüm: v109 + revize paketi (önbellek `tilotalk-v132`)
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
- Logo hareketleri: Yalnız 45 saniyede bir iki kez göz kırpar; göz kısma ve kaş kaldırma yok.
- Saat alanı, renkli tam ekranlar: ders kapısı ve alev ekranı saat alanını kendi rengiyle doldurur; ortadaki ışık tepeye varmadan biter, ekranın üstü ile saat alanı birebir aynı renktir (`--pe`, `--g0`/`--g1`). iPhone şeridin rengini üst kenara sabit, yeni eklenen öğeden okur: her renk değişiminde `#ust` yeniden eklenir (`usBar`), ders kapısı ve alev ekranı boyunca kalır. Simge ana ekrana hangi durum çubuğu ayarıyla eklendiyse büyük olasılıkla onu korur; değişmesi için silinip yeniden eklenmesi gerekebilir.
- Alt sekmeler: Ana sayfa, Alıştırmalar (yataya yakın çapraz dambıl; büyük ve küçük plaka tek parça, köşeleri yuvarlak), Öğren, Kitaplar, Tilo ile konuş, Lig.
- Tilo’nun baloncuğu (`hiSpot`, `hiAll`): yalnız o anki verilerden hesaplanan bilgi; öğüt, atasözü, dil bilgisi hatırlatması yok. Açık sekme ve seviyeye göre değişir, sekme ya da seviye değişince o yerin sözünü söyler. Günlük İngilizce payı `FRQ` kelime sıklıklarından hesaplanır (kelime listesi `words6.json` sırasıyla; listeye kelime eklenirse sona eklenir).
- Ana sayfa: yalnız ders kartı ve görevler. Günün cümlesi, Günün konusu, Sıradaki kitap ve Pro ayrıcalıkları Sahip ayarları > Ana sayfada görünsün bölümünden açılır (başta kapalı).
- Ders kartı (ana sayfa): bütün seviyeler için tek kart. Manzara ve Tilo sabit (`.hbg9`), kaydırınca yalnız yazılar, sekmeler, ders sayıları ve tuşlar kayar (`.hst9 > .pgv`). “Sade” görünümde zemin rengi seviyeden seviyeye parmakla geçer (`hbMix`).
- Alıştırmalar (eski adı Oyunlar): soru sayısı 10 ya da 20, Sahip ayarlarından. Dinleme ve Konuşma kapaklı kart. “Tekrar edeceklerim” ve “Yanlışlarım” seviye penceresinde, Karışık’ın altında, bir seviye gibi seçilir (`S.pool` = `tk` / `yn`): kart açılmaz, alıştırmalar o listedeki kelime ve cümleleri sorar, bilinen listeden çıkar (`gmRes`). Eş Bul ve Yıldırım kısa listeyi 12’ye tamamlar. Dinleme ve Konuşma kitap parçasıdır, listeye uymaz. `tk` seçiliyken “Günün oyunu”nun yerinde “Tekrar edilecek kartlar” durur (`tkStrip`: bütün kartlar yan yana kayar; “Hatırladım” kartı listeden çıkarır), `yn` seçiliyken “Yanlışlarım” (`ynBan`: kelime, cümle, diyalog ve dil bilgisi yanlışları tek turda).
- Çevrimiçi: oyun, galibiyet ve kazanma oranı yalnız Rakip bul ve Yarışma odası sayfalarının üstünde; “Oda kodun var mı?” yalnız Yarışma odasında (`live.js`).
- Fiillerin 3 hâli ve phrasal verb’ler: Öğren > Kelimeler’de yan yana iki sekme (`S.ui.v3` 1 / 2). Toplam kelime sayısına tek tek girer, aynı yazılan iki kez sayılmaz (toplam 9.879; seviye toplamı `lvWn9`). 3 hâl kartı kelime derslerine ek gelir (`i3For`): fiilin kendisinden sonra, derste en çok 2, A1’de 11. dersten itibaren; geçilmiş derslerde kalanlar sonraki derslere eklenir. Kaydı `S.pvq` / `S.sn.v` içinde `3|go` biçiminde.
- Görev sandığı (`qcShow`, `qcPick`): üç görev bitince tek ödül. Koruması olmayana hep seri koruması; yoksa 15 dakika iki kat XP, 20 XP, seri koruması (en çok 2) ya da dolu can. Açılmayan sandık ertesi güne kalır.
- Kelime kartı: tam ekrana sığar, kaymaz; Öğrendim / Tekrar edeceğim ikinci basışta kalkar; Akılda kalsın Ayarlar > Ders ayarlarından kapanır.
- Ders kartı: kelime ve Türkçesi ortada, örnek cümle altta boşluklu (`.exz`); Türkçenin yeri baştan ayrılır (`.hd9`), açılınca hiçbir şey kaymaz; İngilizce tanım başta kapalı, Ayarlar > Ders ayarlarından açılır (`S.set.tn`).
- Tilo araması: kimseyi tanımaz, ad / not / ilerleme gönderilmez; İngilizce dışındaki dile XP yok, İngilizce konuşulmasını ister; sorular açık uçlu, iki seçenekli soru çok nadir.
- Geri kaydırma: ana ekrana eklenmiş iPhone uygulamasında geçmişe kayıt eklenmez (`HSO`), yoksa sağa çekince açılış resmi görünür; soldan geri hareketi uygulamanın kendisindedir (`EG`).

## Durum
- Yapıldı: revize paketi, gramer denetimi (`GRAMER-DENETIM.md`), 2. revize paketi (yukarıdaki kurallar), `us` sesi düzeltildi.
- Yapıldı, yayında (önbellek v120): logodaki göz kırpma ve dersten çıkma penceresi düzeltildi (`.qt9` çıkma penceresinindir, görev kartları `.qgr9`); ders bitiş tuşları oyun bitişindekilerle aynı (`.gbt`).
- Yapıldı, yayında (önbellek v121): ders kartı yerleşimi, İngilizce tanım ayarı, ders kapısı ve alev ekranında saat alanı rengi.
- Yapıldı, yayında (önbellek v122): kart açılınca kaymıyor, İngilizce kelime büyüdü, saat alanı `#ust` ile boyanıyor.
- Yapıldı, yayında (önbellek v123): ana sayfadaki ders kartı tek ve sabit, yalnız yazılar kayıyor.
- Yapıldı, yayında (önbellek v125): Harf Karmaşası’nda sorudaki “Dinle” tuşu yok (İngilizcesi cevaptan sonraki hoparlörde kalır), harflere kelimede olmayan 3 harf eklenir (`anaX`, `anaC`).
- Yapıldı, yayında (önbellek v132): kullanıcı onayıyla 38 kelime kaldırıldı (wine, beer, casino, pork, monk, Christmas, Halloween, gay vb.; `bet` fiilin 3 hâlinden de çıktı). Kelime sayısı 9.624. Satırları `words6.json` içinde boş durur, çünkü ilerleme sıra numarasıyla saklanır; satır silinmez, yerine kelime konmaz. `ord` eski sırayı tutar, `toV132` biten dersleri yeni sıraya taşır, `wNum` gerçek sayıyı verir.
- Resim kuralı (kullanıcı): haç ve Davut yıldızı kullanılmaz; yalnız dinî kelimeler dinî çizilir, tarafsız kelimeler İslami öğeyle çizilmez; ay yıldız yalnız Müslümanlıkla ilgili olanlarda. church, priest, pastor, altar, alcohol, homeland yeniden çizildi (sayfa 200); tomb eski tarafsız resmine döndü.
- Onay bekliyor: `bar` ve `bishop` anlamları, `lover`/`ex` anlamları, içinde Noel, kilise, içki ya da piyango geçen örnek cümleler.
- Yapıldı, yayında (önbellek v131): anlamı uygun, resmi uymayan 29 kelimeye İslam’a uygun resim (`img/kr1` ve `img/kk1` 199; angel, devil, preach, clergy, tomb, cheers, yoga, random vb.).
- Yapıldı, yayında (önbellek v130): 9662 kelimenin resimleri tarandı; 184 kelimeye 162 yeni çizim bağlandı (`img/kr1` ve `img/kk1` 194–198, `KRT`): anlamına uymayan ya da içinde içki, haç, kumar, domuz, cadı gibi öğe geçen nötr kelimeler düzeltildi, 28 resimsiz kelime resimlendi. Eski sayfalara dokunulmadı. Konusu doğrudan içki, kumar, uyuşturucu, domuz, başka din ya da Cadılar Bayramı/Noel olan kartlar yerinde duruyor; kaldırılmaları kullanıcı kararını bekliyor.
- Yapıldı, yayında (önbellek v126): resimsiz 2463 kelimenin 1230’una resim geldi (609 yeni çizim, `img/kr1` ve `img/kk1` 178–193, `KRT`; 216 kelime var olan bir resmi paylaşır). 1233 kelime resimsiz: soyut kelimeler, dil bilgisi kelimeleri, sayılar; onların ders kartı artık cümle kartıdır (aşağıda).
- Yapıldı, yayında (önbellek v127): cümle kartı. Resimsiz 1233 kelimenin ders ve tekrar kartında resim yerine örnek cümle durur (`ckHTML`, `.ck9`); kart açılınca Türkçesi, kelimenin karşılığı renkli, ve kısa ipucu (`.ckh`) görünür. Veri `ipucu.json`: kelime sırası → [ipucu, Türkçe cümledeki karşılık, yeri]. Yüklenmezse eski kart çıkar. Kelimeye resim eklenince resimli karta döner. İpucu listesi kullanıcıya gönderildi.
- Yapıldı, yayında (önbellek v128): yarışma odası yenilendi. Kod bir kez girilir, oda kalıcıdır (`tt_grup`; lobi silinmişse aynı kodla yeniden kurulur); her oyun arka planda ayrı odadır, odadaki herkes başlatır. Sorular 10 saniye; herkes işaretleyince ya da süre dolunca cevap, sonra animasyonlu sıralama (yükselen, düşen, kombo); soru sırasında puan görünmez. 12 alıştırma şıklı oynanır, 9’u dil bilgisi konusuyla birleşir (`grup-soru.js`, `KONULU`); should / shouldn’t / must / mustn’t için 20 yeni cümle (`MODAL`). `firestore.rules` değişmedi. Yerel Firebase öykünücüsünde 3 kişiyle denendi; gerçek telefonlarda denenmedi. Rakip bul (düello) eskisi gibi.
- Yapıldı, yayında (önbellek v129): tekrar kartları ve Yanlışlarım kartı, çevrimiçi sayfa düzeni, phrasal verb sekmesi, derslerde 3 hâl kartı ve sorusu.
- Yapıldı, yayında (önbellek v124): görev sandığı; alıştırmalar tekrar ve yanlış listesinden oynanıyor. Hata taraması düzeltmeleri: günün görevleri gün içinde değişmez, `pv.json` önbellekte, iki cihaz birleşmesi, dolu telefon, C1 sınavındaki boş şık. Görünüm: dikte sorusu ekrana sığar, yanlış turu balonu üstte (`.ust9`), kombo yazısı çubuğun üstünde kalır, büyük yazı ve 320 px taşmaları.
- Denenmedi: çevrimiçi sayfalar gerçek hesapla (yalnız görünümleri denendi); gerçek iPhone (saat alanı, sağa çekince açılış resmi); Tilo’nun dil tanıması gerçek sesle (`sunucu.js` `EMIN` eşiği 0,8).

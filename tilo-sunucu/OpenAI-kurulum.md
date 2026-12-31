# TiloTalk · OpenAI bağlantısını açma

Bu işlem GitHub Pages yayınından ayrıdır. Cloudflare hesabında mevcut `tilotalk` Worker’ını yönetebilen kişi yapabilir. Gizli anahtarı sohbet, GitHub, uygulama veya ekran görüntüsünde paylaşmayın.

1. OpenAI API hesabında ayrı bir proje oluşturun. API faturalandırmasını kontrol edin. ChatGPT aboneliği API kullanımını kapsamaz. Harcama bildirimlerini ayarlayın.
2. Cloudflare Workers & Pages bölümünde `tilotalk` Worker’ını seçin. Mevcut AI ve SAYAC bağlantılarını koruyun. GitHub dağıtımı kullanılıyorsa `tilo-sunucu` klasöründeki yeni sürümü dağıtın. Yerel dağıtım için deponun güncel main dalında `cd tilo-sunucu` ve ardından yetkili Cloudflare oturumunda `npx wrangler deploy` kullanılabilir.
3. Worker ayarlarında Variables and Secrets bölümünde `OPENAI_API_KEY` değerini Secret türünde ekleyin. Proje için onaylanan günlük toplam çağrı sayısını `OPENAI_DAILY_LIMIT` adlı değişkene pozitif tam sayı olarak girin. Wrangler ile sonraki dağıtımlarda değişkenlerin korunduğunu kontrol edin. İki değer de tanımlanmadan bağlantı açılmaz. Varsayılan model gpt-4.1-mini’dir. Farklı model ancak Chat Completions ve yapılandırılmış çıktı desteği sınanarak seçilmelidir.
4. Değişiklikleri dağıtın. https://tilotalk.bugrahasan24.workers.dev/ adresinin openai alanı true olmalıdır. Bu yalnızca ayarın bulunduğunu gösterir. Küçük bir test kotasıyla önce uygulama içinden çevrimiçi koça bir dil sorusu sorun. Sonra yetişkin test profiliyle mikrofon izni verip OpenAI ile konuş düğmesinden bir tur tamamlayın. İki çağrının da kullanımını panelde doğrulayın.
5. Kapatmak için günlük limiti 0 yapıp dağıtın. Mevcut yerel koç ve standart arama seçeneği korunur.

## İşletim sınırları

Kota tüm kullanıcılar için UTC günü başına çağrı sayısını sınırlar. Para cinsinden üst sınır sağlamaz. Sesin yazıya dökülmesi Cloudflare’da kalır. İzinle gönderilen konuşma metni, soru ve bağlam OpenAI tarafından işlenir. API yanıt saklama ayarı kapalıdır. Sağlayıcının güvenlik kayıtları ayrıca geçerli olabilir.

Mevcut Worker kaynak adresi, cihaz ve ağ kotalarına dayanıyor. Geniş katılımlı ücretli kullanım öncesinde sunucu tarafında kullanıcı doğrulaması, kötüye kullanım takibi ve özellikle çocuk kullanıcılar açısından veri aktarımı ve veli izinleri değerlendirilmelidir. Erişimi doğrulanmış bir hesap sistemi yerine yalnızca tarayıcı kaynak kontrolüne güvenmeyin.

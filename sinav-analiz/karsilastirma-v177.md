# Sınav yolu · 25 denemenin ÖSYM ile karşılaştırması

YDT ve YDS denemelerinde aynı süre içinde okunacak metin miktarı resmî örneklerin yaklaşık beşte dördü. Sözcükler de ortalamada daha yaygın. Bu iki gösterge özellikle YDT’de okuma ve zaman baskısının daha düşük olabileceğini düşündürüyor. Soru sayısı ve bölüm sırası eşleşse de aynı güçlük veya ayırt edicilik gösterilmiş değil.

## Kitapçık bazında sonuçlar

[25 ayrı ölçüm](denetim-v177.csv) · [Kaynaklar ve bağlantılar](kaynaklar.csv) · [YDS bölüm ölçümleri](yds-bolumler.csv)

| Sınav | Ortalama İngilizce sözcük | Tam referans | Seyrek sözcük payı | Referans payı |
|---|---:|---:|---:|---:|
| YDT | 6.167 | 7.942 | %7,0 | %9,55 |
| YDS | 6.053 | 7.616 | %9,5 | %10,9 |
| YÖKDİL Fen | 5.017 | Kısmi | %7,8 | %13,6 |
| YÖKDİL Sağlık | 4.965 | Kısmi | %6,9 | %12,7 |
| YÖKDİL Sosyal | 5.010 | Kısmi | %6,5 | %12,6 |

YDT 1, toplam sözcük bakımından referansa en yakın kitapçık. YDT 5 en kısa olanı. YDS 1 her iki ölçütte de referansa en yakın. YDS 3 en kısa, YDS 5 ise seyrek sözcük payı en düşük olanı. YÖKDİL’de yalnız açık sorularla karşılaştırılabilen sözcük çeşitliliği göstergesi her üç alanda da daha düşük. Fen 1, Sağlık 2 ve 5, Sosyal 5 kendi gruplarında en yüksek seyrek sözcük payına sahip. Bu sıralama öğrenci başarısını ölçmüyor.

## Seçeneklerin niteliği

YDT’de 29–75 arasındaki soruların seçeneklerini ayrıca karşılaştırdım. 2021–2026 PDF’lerinde konum ve cevap harfi güvenle eşleştirilebilen 278 soruda seçenek başına yaklaşık 19 sözcük düşüyor. TiloTalk’ta aynı bölümlerde 235 soruda yaklaşık 13 sözcük var. Aşağıdaki uzun ve kısa sayıları doğru seçeneğin diğer dört seçenekten de kesin olarak daha uzun veya kısa olduğu durumları gösteriyor. Eşitlikler sayılmadı.

| Kaynak | Soru | Seçenek başına sözcük | En uzun doğru | En kısa doğru |
|---|---:|---:|---:|---:|
| ÖSYM 2021 | 45 | 16,8 | 3 | 5 |
| ÖSYM 2022 | 46 | 18,4 | 4 | 5 |
| ÖSYM 2023 | 46 | 17,2 | 8 | 4 |
| ÖSYM 2024 | 47 | 20,3 | 10 | 7 |
| ÖSYM 2025 | 47 | 20,4 | 3 | 8 |
| ÖSYM 2026 | 47 | 20,2 | 13 | 6 |
| YDT 1 | 47 | 13,3 | 6 | 2 |
| YDT 2 | 47 | 13,0 | 11 | 1 |
| YDT 3 | 47 | 12,4 | 13 | 1 |
| YDT 4 | 47 | 12,5 | 15 | 3 |
| YDT 5 | 47 | 12,1 | 10 | 3 |

Bu bölümlerde en uzun seçenek TiloTalk’ta %23,4, resmî örneklerde %14,7 oranında tek başına doğru. Özellikle YDT 4’te seçenek uzunluğunun ipucu vermesi bir risk. YDS 2’de bütün kitapçıkta doğru olan 15 seçenek tek başına en uzun, hiçbiri tek başına en kısa değil. YDS ve YÖKDİL için aynı yöntemle ölçülmüş tam resmî seçenek referansı yok. YÖKDİL’de aynı numaralı üç alan kitapçığının 43 sorusu ortak. Alan değiştiren adaylar bunları yeniden görebilir.

## Kapsam ve kontrol

- ÖSYM arşivindeki 42 PDF’nin metnine erişildi. Tam YDT kitapçıkları ile YDS ve YÖKDİL’de görülebilen bölüm yönergeleri kontrol edildi. Örnekler arasında [2026 YDT](https://dokuman.osym.gov.tr/pdfdokuman/2026/YKS/TSK/ydt_ing_2026_kitapcik_Di55.pdf), [2021 YDS/2](https://dokuman.osym.gov.tr/pdfdokuman/2021/YDS-2/ingilizce101012021.pdf) ve [2025 YÖKDİL Fen](https://dokuman.osym.gov.tr/pdfdokuman/2025/YOKDIL-1/ing_fen_bil16022025.pdf) bulunuyor.
- Referans medyanları projenin kaynaklar.csv dosyasından alındı. YDT için altı tam kitapçık, YDS için önceki incelemede kaydedilmiş iki tam 2021 kitapçığı, YÖKDİL için her alanda dokuz kısmi örnek kullanıldı. Kısmi kitapçıklar tam sınava ölçeklenmedi. YDT’de 1–8 ve 9–15 yönergeleri kontrol edildi. İlk 15 soru içindeki kelime ve dil bilgisi etiketleri uygulamanın sınıflandırmasıdır.
- denetle.py İngilizce sözcükleri yaklaşık sayar. Türkçeye özgü harf taşıyan satırları dışarıda bırakır, ortak metni bir defa sayar. İngilizce wordfreq Zipf değeri 0 ile 4 arasında kalan sözcüklerin payını verir. PDF yönergeleri, özel isimler, yazım ve dil ayrımı ölçümü etkileyebilir. CSV’deki uzunluk sayıları bütün sınavı kapsar. Yukarıdaki seçenek incelemesi ise yalnız YDT 29–75 içindir.
- Tarayıcıda 25 × 80 soru, seçeneklerin karıştırılması ve kayıtlı anahtarla puanlama sınandı. Her soruda beş farklı seçenek, açıklama, varsa bağlı metin ve boşluk numarası denetlendi. Dört kısa oturumun soru türü toplamları her alanda tam denemeyle eşleşti.
- 35 YDT dil bilgisi ve 15 paragraf tamamlama sorusu yeniden yazıldı. 30 alan metnine ek bağlam, kısa denemelere üç alan metni ve dokuz okuma sorusu eklendi. Anahtarlı puanlama testi bağımsız çözüm yerine geçmez. 2.000 soru konumunun tamamı anahtar kapalı çözülmedi. Gerçek güçlük, çeldiricilerin işleyişi ve ayırt edicilik için bağımsız öğretmen kontrolü ve aynı aday grubuyla süreli uygulama gerekiyor.

# TiloTalk — çalışma kuralları

- Başlarken yalnız `HANDOFF.md` esas alınır; eski sohbet yok sayılır. İş bitince `HANDOFF.md` “Durum” bölümü güncellenir.
- Kullanıcıya Türkçe ve kısa yazılır: önce özet, sonra yalnız değişen dosya yolları. Sohbete kod, dosya içeriği, tablo ya da hata kaydı yapıştırılmaz.
- Onaylanmayan metin, ekran ya da animasyon kuralı değiştirilmez.
- Çalışma `claude/` dalında yapılır; iş bitip denenince `main` (yayın) onay sorulmadan güncellenir (kullanıcı kararı).
- Büyük dosyalar (`index.html`, `gram.json`, `words6.json`) baştan sona okunmaz; aranıp yalnız ilgili satırlar okunur. Test çıktıları kısaltılır.
- Bir `*.json` değişince `index.html` ve `sw.js` içindeki `?v=` (SHA-256 ilk 8 hane) güncellenir. Yayında `sw.js` `V` artırılır.

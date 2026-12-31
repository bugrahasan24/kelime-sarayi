# TiloTalk — çalışma kuralları (Claude Code ve Codex için ortak)

- Başlarken yalnız `HANDOFF.md` esas alınır; eski sohbet yok sayılır. İş bitince `HANDOFF.md` “Durum” bölümü güncellenir.
- İşe başlamadan önce güncel `main` alınır; iki araç aynı anda değil, sırayla çalışır (`index.html` tek büyük dosyadır, çakışır).
- Kullanıcıya Türkçe ve kısa yazılır: önce özet, sonra yalnız değişen dosya yolları. Sohbete kod, dosya içeriği, tablo ya da hata kaydı yapıştırılmaz.
- Onaylanmayan metin, ekran ya da animasyon kuralı değiştirilmez.
- Claude `claude/`, Codex `codex/` dalında çalışır. İş bitip denenince `main` (yayın) onay sorulmadan güncellenir (kullanıcı kararı). `main`e doğrudan gönderilemiyorsa pull request açılır.
- Büyük dosyalar (`index.html`, `gram.json`, `words6.json`) baştan sona okunmaz; aranıp yalnız ilgili satırlar okunur. Test çıktıları kısaltılır.
- Bir `*.json` değişince `index.html` ve `sw.js` içindeki `?v=` (SHA-256 ilk 8 hane) güncellenir. Yayında `sw.js` `V` artırılır.
- Deneme: depoda `python3 -m http.server`, tarayıcıda 320–430 px, gündüz ve gece.
- Gizli anahtar, şifre ve kişisel bilgi depoya yazılmaz.

import Foundation

/// Uygulamanın widget'a bıraktığı kayıt: seri, bugün çalışıldı mı, en uzun seri, hangi gün yazıldı.
struct SeriKaydi {
    static let grup = "group.com.tilotalk.app"
    var seri = 0, bugun = false, enUzun = 0, gun = 0

    /// 1970'ten beri geçen yerel gün sayısı; uygulamadaki DAY() ile aynıdır.
    static func gunNo(_ t: Date) -> Int {
        Int(((t.timeIntervalSince1970 + Double(TimeZone.current.secondsFromGMT(for: t))) / 86400).rounded(.down))
    }

    static func oku() -> SeriKaydi {
        guard let d = UserDefaults(suiteName: grup) else { return SeriKaydi() }
        return SeriKaydi(seri: d.integer(forKey: "seri"), bugun: d.bool(forKey: "bugun"), enUzun: d.integer(forKey: "enUzun"), gun: d.integer(forKey: "gun"))
    }

    func yaz() {
        guard let d = UserDefaults(suiteName: SeriKaydi.grup) else { return }
        d.set(seri, forKey: "seri")
        d.set(bugun, forKey: "bugun")
        d.set(enUzun, forKey: "enUzun")
        d.set(gun, forKey: "gun")
    }

    /// Kaydın yazıldığı günden sonra bugün artık çalışılmamış sayılır.
    func gunde(_ t: Date) -> SeriKaydi {
        var k = self
        if SeriKaydi.gunNo(t) != gun { k.bugun = false }
        return k
    }
}

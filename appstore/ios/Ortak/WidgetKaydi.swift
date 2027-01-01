import Foundation

/// Sayfanın widget'lara bıraktığı kayıt (index.html, wgData). Uygulama günlerce açılmasa da widget'lar bununla ilerler.
struct WidgetKaydi: Codable {
    struct Kelime: Codable {
        var i: Int, w: String, t: String, l: String, p: String, s: String, x: String, y: String
    }
    struct Sinav: Codable {
        /// d: sıradaki tarihler, "2027-03-28T10:15" (Türkiye saati); st: bugün biten ve gereken adım
        var id: String, n: String, on: Int, d: [String], st: [Int]?
    }
    struct Lig: Codable { var t: Int, n: String, r: Int, e: Int }
    struct Seviye: Codable { var k: String, d: Int, n: Int }
    struct Ders: Codable { var j: Int, n: Int }

    var day = 0, n = 0, best = 0, frz = 0
    var days: [Int] = []
    var w: [String: [Kelime]] = [:]
    var ex: Sinav?
    var lv: Seviye?
    var ls: Ders?
    var rp: Int?
    var dq: [Int]?
    var lg: Lig?

    // MARK: Saklama

    static let grup = "group.com.tilotalk.app"
    static var depo: UserDefaults? { UserDefaults(suiteName: grup) }

    static func yaz(_ j: String) {
        guard let v = j.data(using: .utf8), (try? JSONDecoder().decode(WidgetKaydi.self, from: v)) != nil else { return }
        depo?.set(j, forKey: "kayit")
    }

    static func oku() -> WidgetKaydi? {
        guard let j = depo?.string(forKey: "kayit"), let v = j.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(WidgetKaydi.self, from: v)
    }

    // MARK: Gün

    /// 1970'ten beri geçen yerel gün sayısı; uygulamadaki DAY() ile aynıdır.
    static func gunNo(_ t: Date) -> Int {
        Int(((t.timeIntervalSince1970 + Double(TimeZone.current.secondsFromGMT(for: t))) / 86400).rounded(.down))
    }

    func bugun(_ t: Date) -> Bool { days.contains(Self.gunNo(t)) }

    /// Çalışılmayan günleri seri koruması karşılamıyorsa seri bitmiştir.
    func seri(_ t: Date) -> Int {
        guard let son = days.max() else { return 0 }
        return Self.gunNo(t) - son - 1 <= frz ? n : 0
    }

    /// Günde üç kelime: gece yarısı, 12.00 ve 17.00'de değişir.
    func kelime(_ t: Date) -> Kelime? {
        guard let l = w[String(Self.gunNo(t))] ?? w.max(by: { $0.key < $1.key })?.value, !l.isEmpty else { return nil }
        let s = Calendar.current.component(.hour, from: t)
        return l[(s < 12 ? 0 : s < 17 ? 1 : 2) % l.count]
    }

    func gorev(_ t: Date) -> [Int]? {
        guard let d = dq, d.count == 2 else { return nil }
        return Self.gunNo(t) == day ? d : [0, d[1]]
    }

    /// Lig haftası bittiyse eski sıra gösterilmez.
    func lig(_ t: Date) -> Lig? { lg.flatMap { Self.gunNo(t) < $0.e ? $0 : nil } }

    // MARK: Sınav

    static func an(_ s: String) -> Date? {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(secondsFromGMT: 3 * 3600)
        f.dateFormat = "yyyy-MM-dd'T'HH:mm"
        return f.date(from: s)
    }

    /// Sıradaki sınav: kaç gün kaldığı takvim gününe göredir (sayfadaki sdDy gibi).
    func sinav(_ t: Date) -> (gun: Int, tarih: String, saat: String)? {
        for s in ex?.d ?? [] {
            guard let a = Self.an(s), a > t, let g = Self.an(String(s.prefix(10)) + "T12:00") else { continue }
            let f = DateFormatter()
            f.locale = Locale(identifier: "tr_TR")
            f.timeZone = TimeZone(secondsFromGMT: 3 * 3600)
            f.dateFormat = "d MMMM"
            return (Int((g.timeIntervalSince1970 / 86400).rounded(.down)) - Self.gunNo(t), f.string(from: a), s.suffix(5).replacingOccurrences(of: ":", with: "."))
        }
        return nil
    }

    // MARK: Dokunuş

    static func adres(_ sayfa: String) -> URL { URL(string: "tilotalk://git/" + sayfa)! }

    static func sayfa(_ u: URL) -> String? {
        let s = u.absoluteString, b = "tilotalk://git/"
        return s.hasPrefix(b) ? String(s.dropFirst(b.count)) : nil
    }

    // MARK: Örnek (widget seçme ekranı)

    static var ornek: WidgetKaydi {
        let g = gunNo(Date())
        let k = Kelime(i: -1, w: "future", t: "gelecek", l: "A1", p: "isim", s: "/ˈfjutʃər/", x: "What are your plans for the *future*?", y: "Gelecek için planların ne?")
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return WidgetKaydi(day: g, n: 12, best: 12, frz: 0, days: Array((g - 11)...g), w: [String(g): [k]],
                           ex: Sinav(id: "yds", n: "YDS", on: 1, d: [f.string(from: Date().addingTimeInterval(86 * 86400)) + "T10:15"], st: [1, 2]),
                           lv: Seviye(k: "A1", d: 40, n: 171), ls: Ders(j: 41, n: 5), rp: 18, dq: [2, 3], lg: Lig(t: 6, n: "Gümüş III", r: 8, e: g + 2))
    }
}

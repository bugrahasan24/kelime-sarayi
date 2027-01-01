import SwiftUI

// Widget'ların çizimi. Ölçüler 170 × 170, 364 × 170 ve 364 × 382 tasarıma göredir; o = telefondaki boyun tasarıma oranı.
// Bu dosya WidgetKit kullanmaz: appstore/deneme/ciz.swift aynı görünümleri resme çevirir.

extension Color {
    init(_ h: UInt32) { self.init(red: Double(h >> 16 & 255) / 255, green: Double(h >> 8 & 255) / 255, blue: Double(h & 255) / 255) }
}

struct Renkler {
    let zemin, yazi, soluk, kutu, cizgi, mercan, yesil: Color
    init(_ gece: Bool) {
        zemin = gece ? Color(0x221e27) : .white
        yazi = gece ? Color(0xf3eee9) : Color(0x2a2320)
        soluk = gece ? Color(0xb6abb3) : Color(0x6f6560)
        kutu = gece ? Color(0x2f2936) : Color(0xf7f1ea)
        cizgi = gece ? Color(0x3a3441) : Color(0xefe7de)
        mercan = gece ? Color(0xff8f83) : Color(0xc23e33)
        yesil = gece ? Color(0x4cc492) : Color(0x1d7d55)
    }
    static let turuncu = Color(0xffa64f), koyuTuruncu = Color(0x43190a), ates = Color(0xe8480a)
    static let mavi = Color(0x1f5c8f), acikMavi = Color(0xcfe4f6), lig = Color(0x2d3654), dugme = Color(0xc23e33)
}

extension View {
    func yazi(_ b: CGFloat, _ w: Font.Weight = .heavy) -> some View { font(.system(size: b, weight: w, design: .rounded)) }
}

/// Uygulamadaki alevin aynısı (index.html, FLP ve FLM); çizim alanı 42 × 56.
struct Alev: View {
    var boy: CGFloat, dis = Renkler.ates, ic = Color(0xfff1cf)
    var body: some View {
        let b = boy / 56
        ZStack {
            AlevDisi().fill(dis)
            AlevDisi().stroke(dis, style: StrokeStyle(lineWidth: 5 * b, lineJoin: .round))
            AlevIci().fill(ic)
            AlevIci().stroke(ic, style: StrokeStyle(lineWidth: 2.5 * b, lineJoin: .round))
        }
        .frame(width: boy * 0.75, height: boy)
        .accessibilityHidden(true)
    }
}

private func sigdir(_ p: Path, _ r: CGRect) -> Path {
    p.applying(CGAffineTransform(translationX: -15, y: -9)).applying(CGAffineTransform(scaleX: r.width / 42, y: r.height / 56))
}

private struct AlevDisi: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 39, y: 15.2))
        p.addCurve(to: CGPoint(x: 51.5, y: 46), control1: CGPoint(x: 41.5, y: 24.5), control2: CGPoint(x: 51.5, y: 30.5))
        p.addArc(center: CGPoint(x: 36, y: 46), radius: 15.5, startAngle: .degrees(0), endAngle: .degrees(180), clockwise: false)
        p.addCurve(to: CGPoint(x: 25.5, y: 26), control1: CGPoint(x: 20.5, y: 38), control2: CGPoint(x: 24.2, y: 33))
        p.addCurve(to: CGPoint(x: 32, y: 34.2), control1: CGPoint(x: 28.8, y: 28), control2: CGPoint(x: 31, y: 30.8))
        p.addCurve(to: CGPoint(x: 35.8, y: 15.8), control1: CGPoint(x: 35.2, y: 29.5), control2: CGPoint(x: 36.5, y: 22.5))
        p.addCurve(to: CGPoint(x: 39, y: 15.2), control1: CGPoint(x: 36.2, y: 13.8), control2: CGPoint(x: 38.3, y: 13.5))
        p.closeSubpath()
        return sigdir(p, r)
    }
}

private struct AlevIci: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 36.5, y: 41))
        p.addCurve(to: CGPoint(x: 43.5, y: 53.5), control1: CGPoint(x: 37.5, y: 45.5), control2: CGPoint(x: 43.5, y: 47.5))
        p.addArc(center: CGPoint(x: 36, y: 53.5), radius: 7.5, startAngle: .degrees(0), endAngle: .degrees(180), clockwise: false)
        p.addCurve(to: CGPoint(x: 36.5, y: 41), control1: CGPoint(x: 28.5, y: 48), control2: CGPoint(x: 34.5, y: 46.5))
        p.closeSubpath()
        return sigdir(p, r)
    }
}

struct Cubuk: View {
    let oran: Double, renk: Color, zemin: Color, boy: CGFloat
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(zemin)
                if oran > 0 { Capsule().fill(renk).frame(width: max(boy, g.size.width * min(1, oran))) }
            }
        }
        .frame(height: boy)
    }
}

// MARK: - Seri

struct SeriGorunumu: View {
    let k: WidgetKaydi?, t: Date, genis: Bool, o: CGFloat

    private var seri: Int { k?.seri(t) ?? 0 }
    private var tamam: Bool { k?.bugun(t) ?? false }
    private var aksam: Bool { Self.aksam(k, t) }

    /// Çalışılmamış günün akşamı: seri gece yarısı söner.
    static func aksam(_ k: WidgetKaydi?, _ t: Date) -> Bool {
        guard let k else { return false }
        return !k.bugun(t) && k.seri(t) > 0 && Calendar.current.component(.hour, from: t) >= 18
    }
    static func zemin(_ k: WidgetKaydi?, _ t: Date) -> Color {
        aksam(k, t) ? Color(0x2b2733) : k?.bugun(t) == true ? Renkler.turuncu : Color(0xffe0bd)
    }

    private var renk: Color { aksam ? Color(0xf3eee9) : Renkler.koyuTuruncu }
    private var durum: String { tamam ? "Bugün tamam" : seri > 0 ? "Serini sürdür" : "Seriye başla" }
    private var kalan: String {
        let c = Calendar.current, d = 1440 - c.component(.hour, from: t) * 60 - c.component(.minute, from: t)
        return d < 60 ? "\(d) dk kaldı" : d % 60 == 0 ? "\(d / 60) saat kaldı" : "\(d / 60) saat \(d % 60) dk kaldı"
    }
    private func alev(_ b: CGFloat) -> Alev {
        tamam ? Alev(boy: b) : aksam ? Alev(boy: b, dis: Color(0x6f6678), ic: Color(0xa89fb0)) : Alev(boy: b, dis: Color(0xb79a7c), ic: Color(0xffe9d0))
    }
    private func tilo(_ b: CGFloat) -> some View {
        resim(aksam ? "TiloUzgun" : tamam ? "TiloSevinc" : "TiloSelam").resizable().scaledToFit().frame(width: b, height: b).accessibilityHidden(true)
    }

    var body: some View {
        ZStack(alignment: .topLeading) {
            if genis { orta } else { kucuk }
        }
        .foregroundStyle(renk)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private var kucuk: some View {
        ZStack(alignment: .topLeading) {
            tilo(90 * o).offset(x: 5 * o, y: 8 * o).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 8 * o) {
                    alev(44 * o)
                    Text("\(seri)").yazi(50 * o, .black).lineLimit(1).minimumScaleFactor(0.5)
                }
                .frame(height: 50 * o)
                Text(aksam ? durum : "günlük seri").yazi(14 * o).foregroundStyle(aksam ? Color(0xffb066) : renk).padding(.top, 5 * o)
                Spacer(minLength: 0)
                Text(aksam ? kalan : durum).yazi(aksam ? 13 * o : 14 * o, aksam ? .bold : .black).frame(width: 66 * o, alignment: .leading).fixedSize(horizontal: false, vertical: true)
            }
            .padding(16 * o)
        }
    }

    private var orta: some View {
        ZStack(alignment: .topLeading) {
            tilo(112 * o).offset(x: 4 * o, y: 8 * o).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 12 * o) {
                    alev(58 * o)
                    VStack(alignment: .leading, spacing: 1 * o) {
                        Text("\(seri) günlük seri").yazi(24 * o, .black).lineLimit(1).minimumScaleFactor(0.6)
                        Text(aksam ? "\(durum), \(kalan)" : durum).yazi(15 * o).lineLimit(1).minimumScaleFactor(0.7).foregroundStyle(aksam ? Color(0xffb066) : renk)
                    }
                }
                Spacer(minLength: 0)
                hafta
            }
            .padding(16 * o)
        }
    }

    private var hafta: some View {
        let g = WidgetKaydi.gunNo(t), bas = g - (g + 3) % 7 // 1 Ocak 1970 perşembedir
        return HStack(spacing: 7 * o) {
            ForEach(0..<7, id: \.self) { i in
                VStack(spacing: 4 * o) {
                    ZStack {
                        Circle().fill((k?.days.contains(bas + i) ?? false) ? Renkler.ates : aksam ? Color(0x4a4354) : Color(0xffc994))
                        if k?.days.contains(bas + i) ?? false { Image(systemName: "checkmark").yazi(12 * o, .black).foregroundStyle(.white) }
                    }
                    .frame(width: 26 * o, height: 26 * o)
                    Text(["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"][i]).yazi(12 * o, bas + i == g ? .black : .bold)
                }
            }
        }
        .accessibilityHidden(true)
    }
}

// MARK: - Kelime

struct KelimeGorunumu: View {
    let k: WidgetKaydi?, t: Date, genis: Bool, gece: Bool, acik: Bool, o: CGFloat

    var body: some View {
        let r = Renkler(gece)
        Group {
            if let w = k?.kelime(t) {
                if genis { orta(w, r) } else { kucuk(w, r) }
            } else { bos(r) }
        }
        .foregroundStyle(r.yazi)
        .padding(16 * o)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private func kucuk(_ w: WidgetKaydi.Kelime, _ r: Renkler) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 6 * o) {
                Text(w.l).yazi(13 * o, .black).foregroundStyle(r.yesil)
                Text(w.p).yazi(13 * o, .bold).foregroundStyle(r.soluk).lineLimit(1)
            }
            Text(w.w).yazi(31 * o, .black).lineLimit(1).minimumScaleFactor(0.45).padding(.top, 6 * o)
            Text(w.s).yazi(14 * o, .bold).foregroundStyle(r.soluk).lineLimit(1).minimumScaleFactor(0.7)
            Spacer(minLength: 2 * o)
            if acik {
                Text(w.t).yazi(19 * o, .black).foregroundStyle(r.mercan).lineLimit(2).minimumScaleFactor(0.6)
            } else {
                AnlamDugmesi(anahtar: w.w, o: o, r: r)
            }
        }
    }

    private func orta(_ w: WidgetKaydi.Kelime, _ r: Renkler) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .center, spacing: 10 * o) {
                Text(w.w).yazi(33 * o, .black).lineLimit(1).minimumScaleFactor(0.5).layoutPriority(1)
                Text(w.s).yazi(14 * o, .bold).foregroundStyle(r.soluk).lineLimit(1).minimumScaleFactor(0.7).padding(.top, 10 * o)
                Spacer(minLength: 0)
                ZStack {
                    Circle().fill(r.cizgi)
                    Image(systemName: "speaker.wave.2.fill").yazi(17 * o)
                }
                .frame(width: 44 * o, height: 44 * o)
                .accessibilityHidden(true)
            }
            Text(w.t).yazi(19 * o, .black).foregroundStyle(r.mercan).lineLimit(1).minimumScaleFactor(0.6)
            Spacer(minLength: 2 * o)
            Text(ornek(w.x)).lineLimit(2).minimumScaleFactor(0.75)
            Text(w.y).yazi(14 * o, .bold).foregroundStyle(r.soluk).lineLimit(1).minimumScaleFactor(0.7).padding(.top, 2 * o)
        }
    }

    /// Cümlede *yıldız* içindeki kelime kalın yazılır.
    private func ornek(_ x: String) -> AttributedString {
        var s = AttributedString()
        for (i, p) in x.components(separatedBy: "*").enumerated() {
            var a = AttributedString(p)
            a.font = .system(size: 15 * o, weight: i % 2 == 1 ? .black : .semibold, design: .rounded)
            s += a
        }
        return s
    }

    private func bos(_ r: Renkler) -> some View {
        ZStack(alignment: .topLeading) {
            resim("TiloSelam").resizable().scaledToFit().frame(width: 84 * o, height: 84 * o).offset(x: 10 * o, y: 14 * o).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
            Text("Kelimelerin burada görünecek").yazi(17 * o, .black)
        }
    }
}

// MARK: - Sınav

struct SinavGorunumu: View {
    let k: WidgetKaydi?, t: Date, genis: Bool, gece: Bool, o: CGFloat

    var body: some View {
        let r = Renkler(gece), x = k?.sinav(t), ad = k?.ex?.n ?? "Sınavın"
        Group {
            if genis { orta(ad, x, r) } else { kucuk(ad, x) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    @ViewBuilder private func sayi(_ x: (gun: Int, tarih: String, saat: String)?, _ b: CGFloat) -> some View {
        if let x {
            if x.gun > 0 {
                HStack(alignment: .firstTextBaseline, spacing: 6 * o) {
                    Text("\(x.gun)").yazi(b * o, .black).lineLimit(1).minimumScaleFactor(0.5)
                    Text("gün").yazi(17 * o)
                }
            } else {
                Text("Bugün").yazi(b * 0.62 * o, .black).lineLimit(1).minimumScaleFactor(0.5)
            }
        } else {
            Text("Tarihi gir").yazi(24 * o, .black).lineLimit(1).minimumScaleFactor(0.5)
        }
    }

    private func kucuk(_ ad: String, _ x: (gun: Int, tarih: String, saat: String)?) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(ad).yazi(17 * o, .black).lineLimit(1)
            Spacer(minLength: 0)
            sayi(x, 58)
            Spacer(minLength: 0)
            Text(x.map { "\($0.tarih) \($0.saat)" } ?? " ").yazi(14 * o, .bold).foregroundStyle(Renkler.acikMavi).lineLimit(1).minimumScaleFactor(0.7)
        }
        .foregroundStyle(.white)
        .padding(16 * o)
    }

    private func orta(_ ad: String, _ x: (gun: Int, tarih: String, saat: String)?, _ r: Renkler) -> some View {
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                Text(ad).yazi(16 * o, .black).lineLimit(1)
                sayi(x, 50)
                Spacer(minLength: 0)
                if let s = k?.ex?.st, s.count == 2, s[1] > 0, let x, x.gun > 0 {
                    let n = WidgetKaydi.gunNo(t) == k?.day ? min(s[0], s[1]) : 0
                    Text(n < s[1] ? "Bugün \(s[1]) adım" : "Bugün tamam").yazi(15 * o, .black)
                    Cubuk(oran: Double(n) / Double(s[1]), renk: Color(0x2f7fc9), zemin: r.cizgi, boy: 8 * o).padding(.vertical, 6 * o)
                    Text("\(n) adım bitti").yazi(13 * o, .bold).foregroundStyle(r.soluk)
                } else if let x {
                    Text(x.tarih).yazi(15 * o, .black)
                    Text("Saat \(x.saat)").yazi(13 * o, .bold).foregroundStyle(r.soluk)
                }
            }
            .foregroundStyle(r.yazi)
            .padding(16 * o)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            Color.clear.frame(width: 176 * o).overlay(resim("Sinav").resizable().scaledToFill()).clipped().accessibilityHidden(true)
        }
    }
}

// MARK: - Tilo panosu

struct PanoGorunumu: View {
    let k: WidgetKaydi?, t: Date, gece: Bool, o: CGFloat

    var body: some View {
        let r = Renkler(gece)
        VStack(spacing: 10 * o) {
            HStack(spacing: 10 * o) {
                bag("seri") { seri }
                if let l = k?.lig(t) { bag("lig") { lig(l) } } else if let v = k?.lv { bag("home") { seviye(v) } }
            }
            .frame(height: 78 * o)
            kelime(r).frame(maxHeight: .infinity)
            HStack(spacing: 10 * o) {
                bag("oyunlar") { isler(r) }
                if let e = k?.ex, e.on == 1, let x = k?.sinav(t) { bag("yol/" + e.id) { sinav(e.n, x) }.frame(width: 124 * o) }
            }
            .frame(height: 112 * o)
            ders(r).frame(height: 46 * o)
        }
        .foregroundStyle(r.yazi)
        .padding(14 * o)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func bag<V: View>(_ s: String, @ViewBuilder _ v: () -> V) -> some View { Link(destination: WidgetKaydi.adres(s), label: v) }

    private func kutu<V: View>(_ z: Color, @ViewBuilder _ v: () -> V) -> some View {
        v().padding(.horizontal, 14 * o).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).background(z, in: RoundedRectangle(cornerRadius: 18 * o, style: .continuous))
    }

    private var seri: some View {
        let tamam = k?.bugun(t) ?? false
        return kutu(tamam ? Renkler.turuncu : Color(0xffe0bd)) {
            HStack(spacing: 8 * o) {
                tamam ? Alev(boy: 36 * o) : Alev(boy: 36 * o, dis: Color(0xb79a7c), ic: Color(0xffe9d0))
                VStack(alignment: .leading, spacing: 0) {
                    Text("\(k?.seri(t) ?? 0)").yazi(26 * o, .black)
                    Text("günlük seri").yazi(13 * o)
                }
                .lineLimit(1).minimumScaleFactor(0.7)
            }
            .foregroundStyle(Renkler.koyuTuruncu)
        }
    }

    private func lig(_ l: WidgetKaydi.Lig) -> some View {
        kutu(Renkler.lig) {
            HStack(spacing: 6 * o) {
                resim("Lig\(min(17, max(0, l.t)))").resizable().scaledToFit().frame(width: 46 * o, height: 42 * o).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    Text("\(l.r).").yazi(26 * o, .black)
                    Text(l.n).yazi(13 * o)
                }
                .lineLimit(1).minimumScaleFactor(0.7)
            }
            .foregroundStyle(.white)
        }
    }

    private func seviye(_ v: WidgetKaydi.Seviye) -> some View {
        kutu(Color(0xa9dfc4)) {
            VStack(alignment: .leading, spacing: 0) {
                Text(v.k).yazi(26 * o, .black)
                Text("\(v.d)/\(v.n) ders").yazi(13 * o)
            }
            .lineLimit(1).minimumScaleFactor(0.7).foregroundStyle(Color(0x0f3526))
        }
    }

    @ViewBuilder private func kelime(_ r: Renkler) -> some View {
        if let w = k?.kelime(t) {
            bag("hat/k/\(w.i)") {
                kutu(r.kutu) {
                    VStack(alignment: .leading, spacing: 2 * o) {
                        HStack(alignment: .firstTextBaseline, spacing: 10 * o) {
                            Text(w.w).yazi(25 * o, .black).layoutPriority(1)
                            Text(w.t).yazi(17 * o, .black).foregroundStyle(r.mercan)
                        }
                        .lineLimit(1).minimumScaleFactor(0.6)
                        Text(w.x.replacingOccurrences(of: "*", with: "")).yazi(14 * o, .bold).foregroundStyle(r.soluk).lineLimit(1).minimumScaleFactor(0.65)
                    }
                }
            }
        } else {
            kutu(r.kutu) { Text("Kelimelerin burada görünecek").yazi(16 * o, .black).lineLimit(1).minimumScaleFactor(0.7) }
        }
    }

    private func isler(_ r: Renkler) -> some View {
        kutu(r.kutu) {
            VStack(alignment: .leading, spacing: 9 * o) {
                if let d = k?.gorev(t) {
                    Text("\(d[0])/\(d[1]) görev").yazi(16 * o, .black)
                    Cubuk(oran: Double(d[0]) / Double(max(1, d[1])), renk: Color(0x2fa877), zemin: r.cizgi, boy: 8 * o)
                }
                if let n = k?.rp {
                    HStack(spacing: 7 * o) {
                        Image(systemName: "arrow.triangle.2.circlepath").yazi(14 * o, .black).foregroundStyle(Color(0xeaa52c))
                        Text(n > 0 ? "\(n) tekrar" : "Tekrar kalmadı").yazi(16 * o, .black)
                    }
                } else if let v = k?.lv {
                    Text("\(v.k) · \(v.d)/\(v.n) ders").yazi(16 * o, .black)
                }
            }
            .lineLimit(1).minimumScaleFactor(0.7)
        }
    }

    private func sinav(_ ad: String, _ x: (gun: Int, tarih: String, saat: String)) -> some View {
        kutu(Renkler.mavi) {
            VStack(alignment: .leading, spacing: 1 * o) {
                Text(ad).yazi(14 * o, .black)
                if x.gun > 0 {
                    HStack(alignment: .firstTextBaseline, spacing: 4 * o) { Text("\(x.gun)").yazi(34 * o, .black); Text("gün").yazi(14 * o) }
                } else { Text("Bugün").yazi(26 * o, .black) }
                Text(x.tarih).yazi(13 * o, .bold).foregroundStyle(Renkler.acikMavi)
            }
            .lineLimit(1).minimumScaleFactor(0.6).foregroundStyle(.white)
        }
    }

    private func ders(_ r: Renkler) -> some View {
        HStack(spacing: 10 * o) {
            resim("TiloYuz").resizable().scaledToFit().frame(width: 40 * o).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 0) {
                if let d = k?.ls {
                    Text("Ders \(d.j)").yazi(17 * o, .black)
                    Text("\(d.n) yeni kelime").yazi(13 * o, .bold).foregroundStyle(r.soluk)
                } else { Text("TiloTalk").yazi(17 * o, .black) }
            }
            .lineLimit(1)
            Spacer(minLength: 0)
            if k?.ls != nil {
                bag("hat/b") {
                    HStack(spacing: 5 * o) { Image(systemName: "play.fill").yazi(11 * o); Text("Başla").yazi(14 * o, .black) }
                        .foregroundStyle(.white).padding(.horizontal, 15 * o).frame(height: 34 * o).background(Renkler.dugme, in: Capsule())
                }
            }
        }
        .padding(.horizontal, 4 * o)
    }
}

struct AnlamYuzu: View {
    let o: CGFloat, r: Renkler
    var body: some View {
        Text("Anlamı").yazi(14 * o, .black).foregroundStyle(r.yazi).padding(.horizontal, 14 * o).frame(height: 32 * o).background(r.cizgi, in: Capsule())
    }
}

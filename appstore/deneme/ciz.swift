// Widget'ları Mac'te resme çevirir; telefona yüklemeden görünüşlerine bakmak için (.github/workflows/appstore.yml).
// swiftc -parse-as-library ios/Ortak/WidgetKaydi.swift ios/Widget/Gorunumler.swift deneme/ciz.swift -o /tmp/ciz && /tmp/ciz ios/Widget/Assets.xcassets cikti.png kayit.json
import AppKit
import SwiftUI

func resim(_ ad: String) -> Image {
    for u in ["png", "jpg"] { if let i = NSImage(contentsOfFile: "\(CommandLine.arguments[1])/\(ad).imageset/\(ad.lowercased()).\(u)") { return Image(nsImage: i) } }
    fatalError("görsel yok: \(ad)")
}

struct Bag<V: View>: View {
    let ic: V
    init(_ s: String, @ViewBuilder _ v: () -> V) { ic = v() }
    var body: some View { ic }
}

struct AnlamDugmesi: View {
    let anahtar: String, o: CGFloat, r: Renkler
    var body: some View { AnlamYuzu(o: o, r: r) }
}

@main
struct Ciz {
    @MainActor static func main() throws {
        let c = Calendar.current, gun = c.startOfDay(for: Date()), d = WidgetKaydi.gunNo(Date())
        let saat = { (s: Int, m: Int) in c.date(bySettingHour: s, minute: m, second: 0, of: gun)! }
        let sayfa = try JSONDecoder().decode(WidgetKaydi.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[3])))
        var dun = WidgetKaydi.ornek; dun.days = dun.days.filter { $0 < d }; dun.n = 11
        var yalin = WidgetKaydi.ornek; yalin.lg = nil; yalin.rp = nil; yalin.ex?.on = 0; yalin.ex?.st = nil
        // kisa: küçük telefonda (iPhone SE) ölçüler 148 × 148, 321 × 148, 321 × 324
        func kutu<V: View>(_ g: CGFloat, _ y: CGFloat, _ z: Color, _ v: V) -> some View { v.frame(width: g, height: y).background(z).clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous)) }
        func takim(_ k: WidgetKaydi, _ t: Date, _ n: Bool, _ acik: Bool, _ kisa: Bool = false) -> some View {
            let s: CGFloat = kisa ? 148 : 170, m: CGFloat = kisa ? 321 : 364, l: CGFloat = kisa ? 324 : 382, o = min(s / 170, m / 364), r = Renkler(n)
            return VStack(spacing: 16) {
                HStack(spacing: 16) {
                    kutu(s, s, SeriGorunumu.zemin(k, t), SeriGorunumu(k: k, t: t, genis: false, o: s / 170))
                    kutu(s, s, r.zemin, KelimeGorunumu(k: k, t: t, genis: false, gece: n, acik: acik, o: s / 170))
                }
                kutu(m, s, SeriGorunumu.zemin(k, t), SeriGorunumu(k: k, t: t, genis: true, o: o))
                kutu(m, s, r.zemin, KelimeGorunumu(k: k, t: t, genis: true, gece: n, acik: true, o: o))
                HStack(spacing: 16) { kutu(s, s, Renkler.mavi, SinavGorunumu(k: k, t: t, genis: false, gece: n, o: s / 170)); Color.clear.frame(width: s, height: 1) }
                kutu(m, s, r.zemin, SinavGorunumu(k: k, t: t, genis: true, gece: n, o: o))
                kutu(m, l, r.zemin, PanoGorunumu(k: k, t: t, gece: n, o: min(l / 382, m / 364)))
            }
            .padding(16)
        }
        let hepsi = HStack(alignment: .top, spacing: 0) {
            takim(.ornek, saat(13, 0), false, false)
            takim(dun, saat(20, 40), true, true)
            takim(yalin, saat(9, 0), false, true, true)
            takim(dun, saat(9, 0), false, false)
            takim(sayfa, saat(13, 0), true, true)
        }
        .background(Color(0xd9d3e2))
        let z = ImageRenderer(content: hepsi)
        // Ekran kartı olmayan Mac'te de çalışsın diye doğrudan bir CGContext'e çizilir.
        var resim: CGImage?
        z.render(rasterizationScale: 1.5) { boy, ciz in
            guard let g = CGContext(data: nil, width: Int(boy.width * 1.5), height: Int(boy.height * 1.5), bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return }
            g.scaleBy(x: 1.5, y: 1.5)
            ciz(g)
            resim = g.makeImage()
        }
        guard let g = resim, let p = NSBitmapImageRep(cgImage: g).representation(using: .png, properties: [:]) else { fatalError("çizilemedi") }
        try p.write(to: URL(fileURLWithPath: CommandLine.arguments[2]))
        // Kurallar: seri, gün dönümü, sınav
        func bak(_ a: String, _ b: Bool) { print("::\(b ? "notice" : "error")::\(b ? "tamam" : "HATA") · \(a)"); if !b { kotu = true } }
        let gs = { (n: Double) in saat(13, 0).addingTimeInterval(n * 86400) }
        bak("bugün çalışıldı, yarın seri sürüyor, öbür gün bitmiş", WidgetKaydi.ornek.seri(gs(0)) == 12 && WidgetKaydi.ornek.seri(gs(1)) == 12 && !WidgetKaydi.ornek.bugun(gs(1)) && WidgetKaydi.ornek.seri(gs(2)) == 0)
        var koru = WidgetKaydi.ornek; koru.frz = 1
        bak("seri koruması bir günü kurtarır", koru.seri(gs(2)) == 12 && koru.seri(gs(3)) == 0)
        bak("görevler yeni günde sıfırlanır", WidgetKaydi.ornek.gorev(gs(0)) == [2, 3] && WidgetKaydi.ornek.gorev(gs(1)) == [0, 3])
        bak("lig haftası bitince sıra gizlenir", WidgetKaydi.ornek.lig(gs(1)) != nil && WidgetKaydi.ornek.lig(gs(2)) == nil)
        bak("sınava kalan gün", WidgetKaydi.ornek.sinav(saat(9, 0))?.gun == 86)
        bak("dokunuş adresi", WidgetKaydi.sayfa(WidgetKaydi.adres("hat/k/12")) == "hat/k/12")
        bak("sayfanın kaydı okunuyor", sayfa.kelime(gs(0)) != nil)
        if kotu { exit(1) }
    }
    static var kotu = false
}

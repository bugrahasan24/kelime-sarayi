import AppIntents
import SwiftUI
import WidgetKit

// MARK: - Zaman çizelgesi

struct TiloAni: TimelineEntry {
    let date: Date
    let k: WidgetKaydi?
    var acik = false
}

struct TiloKaynagi: TimelineProvider {
    enum Tur { case seri, kelime, sinav, pano }
    let tur: Tur

    func placeholder(in context: Context) -> TiloAni { TiloAni(date: Date(), k: .ornek) }

    func getSnapshot(in context: Context, completion: @escaping (TiloAni) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : ani(Date(), WidgetKaydi.oku()))
    }

    /// Kelime açıldıysa anlamı, o kelime değişene kadar açık kalır.
    private func ani(_ t: Date, _ k: WidgetKaydi?) -> TiloAni {
        TiloAni(date: t, k: k, acik: k?.kelime(t).map { $0.w == WidgetKaydi.depo?.string(forKey: "acik") } ?? false)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TiloAni>) -> Void) {
        let t = Date(), k = WidgetKaydi.oku(), c = Calendar.current, bas = c.startOfDay(for: t)
        var l: Set<Date> = [t]
        for g in 0..<3 {
            guard let d = c.date(byAdding: .day, value: g, to: bas) else { continue }
            l.insert(d)
            let saat = { (s: Int, m: Int) in c.date(bySettingHour: s, minute: m, second: 0, of: d) }
            if tur == .kelime || tur == .pano { [saat(12, 0), saat(17, 0)].forEach { if let x = $0 { l.insert(x) } } }
            // Akşam serinin sönmesine ne kadar kaldığı yazar; ilk iki gün yeter, sonra çizelge yenilenir.
            if tur == .seri, g < 2 { for s in 18..<24 { for m in [0, 20, 40] { if let x = saat(s, m) { l.insert(x) } } } }
        }
        if tur == .sinav || tur == .pano, let x = k?.ex?.d.compactMap({ WidgetKaydi.an($0) }).first(where: { $0 > t }), x < bas.addingTimeInterval(3 * 86400) { l.insert(x) }
        let s = l.filter { $0 >= t }.sorted()
        completion(Timeline(entries: s.map { ani($0, k) }, policy: .after(bas.addingTimeInterval(2 * 86400 + 60))))
    }
}

// MARK: - Ortak

private struct Zemin: ViewModifier {
    let renk: Color
    func body(content: Content) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            content.containerBackground(for: .widget) { renk }
        } else {
            content.frame(maxWidth: .infinity, maxHeight: .infinity).background(renk)
        }
    }
}

private struct Cerceve<V: View>: View {
    @Environment(\.widgetFamily) private var boy
    @Environment(\.colorScheme) private var tema
    let renk: (Bool) -> Color
    let adres: String
    @ViewBuilder let cizim: (_ genis: Bool, _ gece: Bool, _ o: CGFloat) -> V

    var body: some View {
        let gece = tema == .dark
        GeometryReader { g in
            cizim(boy != .systemSmall, gece, boy == .systemLarge ? min(g.size.height / 382, g.size.width / 364) : boy == .systemMedium ? min(g.size.height / 170, g.size.width / 364) : g.size.height / 170)
                .frame(width: g.size.width, height: g.size.height)
        }
        .modifier(Zemin(renk: renk(gece)))
        .widgetURL(WidgetKaydi.adres(adres))
    }
}

// MARK: - Widget'lar

struct SeriKilidi: View {
    @Environment(\.widgetFamily) private var boy
    let a: TiloAni
    var body: some View {
        let n = a.k?.seri(a.date) ?? 0, tamam = a.k?.bugun(a.date) ?? false
        switch boy {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 0) {
                    Image(systemName: tamam ? "flame.fill" : "flame")
                    Text("\(n)").font(.headline)
                }
            }
            .modifier(Zemin(renk: .clear))
        case .accessoryInline:
            Text("\(n) günlük seri · \(tamam ? "Bugün tamam" : n > 0 ? "Serini sürdür" : "Seriye başla")").modifier(Zemin(renk: .clear))
        default:
            Cerceve(renk: { _ in SeriGorunumu.zemin(a.k, a.date) }, adres: "seri") { g, _, o in SeriGorunumu(k: a.k, t: a.date, genis: g, o: o) }
        }
    }
}

struct SeriWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SeriWidget", provider: TiloKaynagi(tur: .seri)) { SeriKilidi(a: $0) }
            .configurationDisplayName("Günlük seri")
            .description("Serini ana ekranında gör.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryInline])
            .contentMarginsDisabled()
    }
}

struct KelimeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "KelimeWidget", provider: TiloKaynagi(tur: .kelime)) { a in
            Cerceve(renk: { Renkler($0).zemin }, adres: a.k?.kelime(a.date).map { "hat/k/\($0.i)" } ?? "home") { g, n, o in
                KelimeGorunumu(k: a.k, t: a.date, genis: g, gece: n, acik: a.acik, o: o)
            }
        }
        .configurationDisplayName("Kelime")
        .description("Günde üç kelimeyi ana ekranında tekrar et.")
        .supportedFamilies([.systemSmall, .systemMedium])
        .contentMarginsDisabled()
    }
}

struct SinavWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SinavWidget", provider: TiloKaynagi(tur: .sinav)) { a in SinavCercevesi(a: a) }
            .configurationDisplayName("Sınav sayacı")
            .description("YDT, YDS ya da YÖKDİL’e kaç gün kaldığını gör.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

private struct SinavCercevesi: View {
    @Environment(\.widgetFamily) private var boy
    let a: TiloAni
    var body: some View {
        Cerceve(renk: { boy == .systemSmall ? Renkler.mavi : Renkler($0).zemin }, adres: a.k?.ex.map { "yol/" + $0.id } ?? "home") { g, n, o in
            SinavGorunumu(k: a.k, t: a.date, genis: g, gece: n, o: o)
        }
    }
}

struct PanoWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PanoWidget", provider: TiloKaynagi(tur: .pano)) { a in
            Cerceve(renk: { Renkler($0).zemin }, adres: "home") { _, n, o in PanoGorunumu(k: a.k, t: a.date, gece: n, o: o) }
        }
        .configurationDisplayName("Tilo panosu")
        .description("Serin, kelimen, görevlerin ve sıradaki dersin bir arada.")
        .supportedFamilies([.systemLarge])
        .contentMarginsDisabled()
    }
}

@main
struct TiloWidgetler: WidgetBundle {
    var body: some Widget {
        KelimeWidget()
        SeriWidget()
        SinavWidget()
        PanoWidget()
    }
}

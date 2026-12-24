import SwiftUI
import WidgetKit

struct SeriAni: TimelineEntry {
    let date: Date
    let k: SeriKaydi
}

struct SeriKaynagi: TimelineProvider {
    func placeholder(in context: Context) -> SeriAni { SeriAni(date: Date(), k: SeriKaydi(seri: 7, bugun: true, enUzun: 7, gun: 0)) }

    func getSnapshot(in context: Context, completion: @escaping (SeriAni) -> Void) {
        let t = Date()
        completion(context.isPreview ? placeholder(in: context) : SeriAni(date: t, k: SeriKaydi.oku().gunde(t)))
    }

    /// Şimdi ve gece yarısı: yeni günde alev yeniden sönük başlar.
    func getTimeline(in context: Context, completion: @escaping (Timeline<SeriAni>) -> Void) {
        let t = Date(), k = SeriKaydi.oku()
        let yarin = Calendar.current.startOfDay(for: Calendar.current.date(byAdding: .day, value: 1, to: t) ?? t.addingTimeInterval(86400))
        completion(Timeline(entries: [SeriAni(date: t, k: k.gunde(t)), SeriAni(date: yarin, k: k.gunde(yarin))], policy: .after(yarin.addingTimeInterval(3600))))
    }
}

struct SeriGorunumu: View {
    @Environment(\.widgetFamily) private var boy
    let k: SeriKaydi
    private let ates = Color(red: 1, green: 0.48, blue: 0.2)

    private var yazi: String { k.bugun ? "Bugün tamam" : k.seri > 0 ? "Serini sürdür" : "Seriye başla" }

    private var sayi: some View {
        HStack(spacing: 4) {
            Image(systemName: "flame.fill").foregroundStyle(k.bugun ? ates : Color.gray.opacity(0.55))
            Text("\(k.seri)").fontWeight(.heavy).minimumScaleFactor(0.5).lineLimit(1)
        }
    }

    var body: some View {
        switch boy {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 0) {
                    Image(systemName: k.bugun ? "flame.fill" : "flame")
                    Text("\(k.seri)").font(.headline)
                }
            }
        case .accessoryInline:
            Text("\(k.seri) günlük seri · \(yazi)")
        case .systemMedium:
            HStack(spacing: 14) {
                Image("Tilo").resizable().scaledToFit().frame(maxHeight: 108)
                VStack(alignment: .leading, spacing: 4) {
                    sayi.font(.system(size: 40, design: .rounded))
                    Text("günlük seri").font(.subheadline).foregroundStyle(.secondary)
                    Text(yazi).font(.subheadline.weight(.bold)).foregroundStyle(k.bugun ? Color.green : ates)
                }
                Spacer(minLength: 0)
            }
        default:
            VStack(alignment: .leading, spacing: 4) {
                sayi.font(.system(size: 34, design: .rounded))
                Text(yazi).font(.footnote.weight(.bold)).foregroundStyle(.secondary)
                Spacer(minLength: 0)
                HStack { Spacer(minLength: 0); Image("Tilo").resizable().scaledToFit().frame(maxHeight: 62) }
            }
        }
    }
}

struct Zemin: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            content.containerBackground(for: .widget) { Color("Zemin") }
        } else {
            content.padding().frame(maxWidth: .infinity, maxHeight: .infinity).background(Color("Zemin"))
        }
    }
}

struct SeriWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SeriWidget", provider: SeriKaynagi()) { SeriGorunumu(k: $0.k).modifier(Zemin()) }
            .configurationDisplayName("Günlük seri")
            .description("Serini ana ekranında gör.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryInline])
    }
}

@main
struct TiloWidgetler: WidgetBundle {
    var body: some Widget { SeriWidget() }
}

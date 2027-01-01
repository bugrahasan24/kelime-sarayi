import AppIntents
import SwiftUI
import WidgetKit

// Yalnız widget'ın içinde çalışan parçalar; denemede (appstore/deneme/ciz.swift) yerlerine başkaları geçer.

func resim(_ ad: String) -> Image { Image(ad) }

/// Panonun parçaları: her biri uygulamada kendi sayfasını açar.
struct Bag<V: View>: View {
    let sayfa: String, ic: V
    init(_ s: String, @ViewBuilder _ v: () -> V) { sayfa = s; ic = v() }
    var body: some View { Link(destination: WidgetKaydi.adres(sayfa)) { ic } }
}

/// iOS 17 ve sonrasında kelimenin anlamını uygulamayı açmadan gösterir.
@available(iOSApplicationExtension 17.0, iOS 17.0, *)
struct AnlamAc: AppIntent {
    static var title: LocalizedStringResource = "Anlamını göster"
    static var isDiscoverable = false
    @Parameter(title: "Kelime") var kelime: String
    init() {}
    init(_ k: String) { kelime = k }
    func perform() async throws -> some IntentResult {
        WidgetKaydi.depo?.set(kelime, forKey: "acik")
        return .result()
    }
}

struct AnlamDugmesi: View {
    let anahtar: String, o: CGFloat, r: Renkler
    var body: some View {
        if #available(iOSApplicationExtension 17.0, *) {
            Button(intent: AnlamAc(anahtar)) { AnlamYuzu(o: o, r: r) }.buttonStyle(.plain)
        } else {
            AnlamYuzu(o: o, r: r) // dokununca uygulamada kelimenin sayfası açılır
        }
    }
}

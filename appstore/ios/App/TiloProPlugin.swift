import Foundation
import StoreKit
import UIKit
import WidgetKit
import Capacitor

/// Sayfanın (10i_magaza.js) konuştuğu köprü: App Store aboneliği, widget ve titreşim.
/// durum, al, geriYukle hep aynı cevabı verir: { on, id, cur, pl: { ay: { n, tr }, … } }
@objc(TiloProPlugin)
public class TiloProPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TiloProPlugin"
    public let jsName = "TiloPro"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "durum", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "al", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "geriYukle", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "yonet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "widget", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "titre", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "tema", returnType: CAPPluginReturnPromise)
    ]

    /// Sayfadaki plan adı → App Store Connect'teki ürün kimliği. Dördü de aynı abonelik grubundadır.
    static let urunler = ["ay": "tilotalk.pro.ay", "uc": "tilotalk.pro.uc", "alti": "tilotalk.pro.alti", "yil": "tilotalk.pro.yil"]
    private static weak var ortak: TiloProPlugin?
    private static var bekleyen: String?
    private var liste: [String: Product] = [:]
    private var dinleyen: Task<Void, Never>?

    /// Başka cihazda alınan, onay bekleyip sonradan onaylanan ya da iade edilen abonelikler buradan gelir.
    override public func load() {
        Self.ortak = self
        if let u = Self.bekleyen { Self.bekleyen = nil; hedefle(u) }
        dinleyen = Task { [weak self] in
            for await sonuc in Transaction.updates {
                if case .verified(let t) = sonuc { await t.finish() }
                guard let self else { return }
                let c = await self.cevap()
                self.notifyListeners("degisti", data: c)
            }
        }
    }

    deinit { dinleyen?.cancel() }

    private func hedefle(_ u: String) { notifyListeners("hedef", data: ["u": u], retainUntilConsumed: true) }

    /// Widget'a dokunuldu: adresin sonundaki sayfa, sayfa hazır olunca ona iletilir.
    static func git(_ adres: URL) {
        guard let u = WidgetKaydi.sayfa(adres) else { return }
        if let p = ortak { p.hedefle(u) } else { bekleyen = u }
    }

    private func urunleriAl() async {
        guard liste.count < Self.urunler.count else { return }
        guard let p = try? await Product.products(for: Array(Self.urunler.values)) else { return }
        for (ad, kimlik) in Self.urunler { if let u = p.first(where: { $0.id == kimlik }) { liste[ad] = u } }
    }

    private func cevap() async -> [String: Any] {
        await urunleriAl()
        var acik = "", planlar: [String: Any] = [:]
        for await sonuc in Transaction.currentEntitlements {
            guard case .verified(let t) = sonuc, t.revocationDate == nil else { continue }
            if let ad = Self.urunler.first(where: { $0.value == t.productID })?.key { acik = ad }
        }
        for (ad, u) in liste {
            var deneme = 0
            if let a = u.subscription, a.introductoryOffer?.paymentMode == .freeTrial, await a.isEligibleForIntroOffer { deneme = 1 }
            planlar[ad] = ["n": NSDecimalNumber(decimal: u.price).doubleValue, "tr": deneme]
        }
        return ["on": acik.isEmpty ? 0 : 1, "id": acik, "cur": liste.values.first?.priceFormatStyle.currencyCode ?? "TRY", "pl": planlar]
    }

    @objc func durum(_ call: CAPPluginCall) {
        Task { call.resolve(await cevap()) }
    }

    @objc func al(_ call: CAPPluginCall) {
        let ad = call.getString("id") ?? ""
        Task { @MainActor in
            await urunleriAl()
            guard let u = liste[ad] else { return call.reject("urun yok") }
            do {
                switch try await u.purchase() {
                case .success(let sonuc):
                    guard case .verified(let t) = sonuc else { return call.reject("dogrulanamadi") }
                    await t.finish()
                    var c = await cevap()
                    c["r"] = "ok"
                    call.resolve(c)
                case .userCancelled: call.resolve(["r": "iptal"])
                case .pending: call.resolve(["r": "bekliyor"])
                @unknown default: call.reject("bilinmeyen")
                }
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func geriYukle(_ call: CAPPluginCall) {
        Task {
            try? await AppStore.sync()
            call.resolve(await cevap())
        }
    }

    @objc func yonet(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard let s = self.bridge?.viewController?.view.window?.windowScene else { return call.reject("ekran yok") }
            try? await AppStore.showManageSubscriptions(in: s)
            call.resolve(await cevap())
        }
    }

    @objc func widget(_ call: CAPPluginCall) {
        WidgetKaydi.yaz(call.getString("j") ?? "")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func titre(_ call: CAPPluginCall) {
        let ms = call.getInt("ms") ?? 12
        DispatchQueue.main.async {
            UIImpactFeedbackGenerator(style: ms > 20 ? .medium : .light).impactOccurred()
            call.resolve()
        }
    }

    /// Sayfanın arkasındaki zemin: koyu ekranda koyu, açık ekranda krem. Saat ve pilin rengini StatusBar eklentisi ayarlar.
    @objc func tema(_ call: CAPPluginCall) {
        let gece = (call.getInt("g") ?? 0) > 0
        DispatchQueue.main.async {
            self.bridge?.viewController?.view.backgroundColor = UIColor(red: gece ? 0.086 : 0.98, green: gece ? 0.075 : 0.965, blue: gece ? 0.102 : 0.945, alpha: 1)
            call.resolve()
        }
    }
}

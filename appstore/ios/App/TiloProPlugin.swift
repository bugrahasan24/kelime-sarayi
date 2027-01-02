import Foundation
import StoreKit
import UIKit
import AVFoundation
import WidgetKit
import Capacitor

/// Sayfanın (10i_magaza.js) konuştuğu köprü: App Store aboneliği, widget ve titreşim.
/// durum, al, geriYukle hep aynı cevabı verir: { on, id, cur, pl: { ay: { n, tr }, … } }
@objc(TiloProPlugin)
public class TiloProPlugin: CAPPlugin, CAPBridgedPlugin, AVSpeechSynthesizerDelegate {
    public let identifier = "TiloProPlugin"
    public let jsName = "TiloPro"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "oku", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sustur", returnType: CAPPluginReturnPromise),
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
    // Only used if WebKit has no English voice. Keep the callback until playback ends.
    private lazy var reader = AVSpeechSynthesizer()
    private var reading: (AVSpeechUtterance, CAPPluginCall)?

    @objc func oku(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let text = call.getString("text"), !text.isEmpty, text.count <= 600,
                  let voice = AVSpeechSynthesisVoice(language: call.getString("lang") ?? "en-US")
                    ?? AVSpeechSynthesisVoice(language: "en-US") else {
                return call.reject("İngilizce ses bulunamadı")
            }
            self.stopReading()
            let line = AVSpeechUtterance(string: text)
            line.voice = voice
            line.rate = AVSpeechUtteranceDefaultSpeechRate * Float(max(0.5, min(1.4, call.getDouble("rate") ?? 1)))
            self.reader.delegate = self
            self.reading = (line, call)
            self.reader.speak(line)
        }
    }

    private func stopReading() {
        guard let (_, previous) = reading else { return }
        reading = nil
        reader.stopSpeaking(at: .immediate)
        previous.resolve()
    }

    @objc func sustur(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.stopReading()
            call.resolve()
        }
    }

    private func readingEnded(_ line: AVSpeechUtterance) {
        DispatchQueue.main.async {
            guard let (current, call) = self.reading, current === line else { return }
            self.reading = nil
            call.resolve()
        }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        readingEnded(utterance)
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        readingEnded(utterance)
    }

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

    // Each request reads a single StoreKit snapshot, even when a restore overlaps a refresh.
    private func urunleriAl() async -> [String: Product] {
        guard let products = try? await Product.products(for: Array(Self.urunler.values)) else { return [:] }
        var result: [String: Product] = [:]
        for (ad, kimlik) in Self.urunler {
            result[ad] = products.first(where: { $0.id == kimlik })
        }
        return result
    }

    private func haftalikDeneme(_ u: Product) async -> Bool {
        guard let a = u.subscription, let offer = a.introductoryOffer, offer.paymentMode == .freeTrial,
              (offer.period.unit == .week && offer.period.value * offer.periodCount == 1 ||
               offer.period.unit == .day && offer.period.value * offer.periodCount == 7) else { return false }
        return await a.isEligibleForIntroOffer
    }

    private func cevap() async -> [String: Any] {
        let liste = await urunleriAl()
        var acik = "", planlar: [String: Any] = [:]
        for await sonuc in Transaction.currentEntitlements {
            guard case .verified(let t) = sonuc, t.revocationDate == nil else { continue }
            if let ad = Self.urunler.first(where: { $0.value == t.productID })?.key { acik = ad }
        }
        for (ad, u) in liste {
            let deneme = (await haftalikDeneme(u)) ? 1 : 0
            planlar[ad] = ["n": NSDecimalNumber(decimal: u.price).doubleValue, "tr": deneme, "display": u.displayPrice]
        }
        return ["on": acik.isEmpty ? 0 : 1, "id": acik, "cur": liste.values.first?.priceFormatStyle.currencyCode ?? "TRY", "pl": planlar]
    }

    @objc func durum(_ call: CAPPluginCall) {
        Task { call.resolve(await cevap()) }
    }

    @objc func al(_ call: CAPPluginCall) {
        let ad = call.getString("id") ?? ""
        Task { @MainActor in
            let liste = await urunleriAl()
            guard let u = liste[ad], call.getString("display") == u.displayPrice,
                  call.getBool("trial") == (await haftalikDeneme(u)) else {
                var c = await cevap()
                c["r"] = "degisti"
                return call.resolve(c)
            }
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
            do { try await AppStore.sync() } catch { return call.reject(error.localizedDescription) }
            call.resolve(await cevap())
        }
    }

    @objc func yonet(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard let s = self.bridge?.viewController?.view.window?.windowScene else { return call.reject("ekran yok") }
            do { try await AppStore.showManageSubscriptions(in: s) } catch { return call.reject(error.localizedDescription) }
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

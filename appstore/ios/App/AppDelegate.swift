import UIKit
import Capacitor

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        true
    }
}

/// Uygulamanın tek ekranı: içinde aynı TiloTalk sayfası çalışır, TiloPro köprüsü eklenir.
class TiloViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(TiloProPlugin())
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let s = scene as? UIWindowScene else { return }
        let w = UIWindow(windowScene: s)
        w.backgroundColor = UIColor(named: "Zemin")
        w.rootViewController = TiloViewController()
        w.makeKeyAndVisible()
        window = w
        if let u = connectionOptions.urlContexts.first?.url { TiloProPlugin.git(u) }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        if let u = URLContexts.first?.url { TiloProPlugin.git(u) }
    }
}

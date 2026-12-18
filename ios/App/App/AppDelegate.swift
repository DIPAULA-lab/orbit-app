import UIKit
import Capacitor

class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        excludeWebViewStorageFromBackup()
        return true
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        excludeWebViewStorageFromBackup()
    }

    /// Apple 5.1.3(ii): o cache local do WebView (localStorage, inclusive o ledger
    /// de saúde) não entra no backup do iCloud. Cria o diretório se a instalação
    /// ainda não o tiver e ignora falha de criação ou de atributo, para não
    /// interromper o boot. Também roda ao ir para segundo plano, porque o WebKit
    /// pode criar as pastas durante a sessão.
    private func excludeWebViewStorageFromBackup() {
        let fileManager = FileManager.default
        guard let library = fileManager.urls(for: .libraryDirectory, in: .userDomainMask).first else {
            return
        }
        for name in ["WebKit", "Application Support"] {
            var url = library.appendingPathComponent(name, isDirectory: true)
            try? fileManager.createDirectory(at: url, withIntermediateDirectories: true)
            var isDirectory: ObjCBool = false
            guard fileManager.fileExists(atPath: url.path, isDirectory: &isDirectory), isDirectory.boolValue else {
                continue
            }
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            do {
                try url.setResourceValues(values)
            } catch {
                continue
            }
        }
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }

    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?
    ) -> UIInterfaceOrientationMask {
        ApplicationDelegateProxy.shared.application(application, supportedInterfaceOrientationsFor: window)
    }
}

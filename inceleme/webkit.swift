// Safari'nin motorunda (WebKit) sayfa görüntüsü ve ölçüm. Xcode gerekmez; ekran klavyesi yoktur.
//   swiftc -O inceleme/webkit.swift -o .yerel-arac/webkit
//   .yerel-arac/webkit <adres> <çıktı.png> <en> <boy> [ölçüm.js] [bekleme sn] [sayfadan önce.js]
import Cocoa
import WebKit

let a = CommandLine.arguments
guard a.count >= 5, let adres = URL(string: a[1]), let en = Double(a[3]), let boy = Double(a[4]) else { print("eksik"); exit(2) }
let betik = a.count > 5 ? (try? String(contentsOfFile: a[5], encoding: .utf8)) : nil, sure = a.count > 6 ? Double(a[6]) ?? 2.5 : 2.5

final class Is: NSObject, WKNavigationDelegate {
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    DispatchQueue.main.asyncAfter(deadline: .now() + sure) {
      let cek = {
        let k = WKSnapshotConfiguration(); k.afterScreenUpdates = true
        w.takeSnapshot(with: k) { g, h in
          if let t = g?.tiffRepresentation, let b = NSBitmapImageRep(data: t), let p = b.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: a[2])) } else { print("görüntü yok", h ?? "") }
          exit(0)
        }
      }
      guard let betik else { cek(); return }
      w.callAsyncJavaScript(betik, arguments: [:], in: nil, in: .page) { s in
        switch s { case .success(let v): print(v); case .failure(let h): print("HATA", h) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4, execute: cek)
      }
    }
  }
  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError h: Error) { print("HATA", h); exit(1) }
}
let u = NSApplication.shared; u.setActivationPolicy(.prohibited)
let ayar = WKWebViewConfiguration(); ayar.websiteDataStore = .nonPersistent()
if a.count > 7, let once = try? String(contentsOfFile: a[7], encoding: .utf8) { ayar.userContentController.addUserScript(WKUserScript(source: once, injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
let w = WKWebView(frame: NSRect(x: 0, y: 0, width: en, height: boy), configuration: ayar), is_ = Is(); w.navigationDelegate = is_
let pencere = NSWindow(contentRect: NSRect(x: -4000, y: -4000, width: en, height: boy), styleMask: [.borderless], backing: .buffered, defer: false)
pencere.contentView = w; pencere.orderBack(nil)
w.load(URLRequest(url: adres)); DispatchQueue.main.asyncAfter(deadline: .now() + 30) { print("süre doldu"); exit(1) }
u.run()

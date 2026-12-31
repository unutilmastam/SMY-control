import CoreLocation
import SwiftUI
import UIKit

@main
struct SinovApp: App {
    var body: some Scene {
        WindowGroup { ContentView() }
    }
}

/// Fonda GPS sinovi: kuzatuv yoqilgach, ilova yopilsa yoki ekran o'chsa ham nuqtalar sanaladi.
final class Tracker: NSObject, ObservableObject, CLLocationManagerDelegate {
    @Published var status: CLAuthorizationStatus = .notDetermined
    @Published var last: CLLocation?
    @Published var total = 0
    @Published var inBackground = 0
    @Published var running = false
    private let manager = CLLocationManager()

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyBest
        manager.distanceFilter = 10
        manager.pausesLocationUpdatesAutomatically = false
        status = manager.authorizationStatus
    }

    func start() {
        if status == .notDetermined { manager.requestWhenInUseAuthorization() }
        else if status == .authorizedWhenInUse { manager.requestAlwaysAuthorization() }
        manager.allowsBackgroundLocationUpdates = true
        manager.showsBackgroundLocationIndicator = true
        manager.startUpdatingLocation()
        running = true
    }

    func stop() {
        manager.stopUpdatingLocation()
        running = false
    }

    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        status = m.authorizationStatus
        if running, status == .authorizedWhenInUse { m.requestAlwaysAuthorization() }
    }

    func locationManager(_ m: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let loc = locations.last else { return }
        last = loc
        total += locations.count
        if UIApplication.shared.applicationState != .active { inBackground += locations.count }
    }

    var statusText: String {
        switch status {
        case .authorizedAlways: return "Ruxsat: doimo (fonda ham)"
        case .authorizedWhenInUse: return "Ruxsat: faqat ilova ochiqligida"
        case .denied: return "Ruxsat berilmagan — Sozlamalar → SMY Sinov → Joylashuv"
        case .restricted: return "Cheklangan"
        default: return "Ruxsat so'ralmagan"
        }
    }
}

struct ContentView: View {
    @StateObject private var t = Tracker()
    private let time: DateFormatter = {
        let f = DateFormatter(); f.dateFormat = "HH:mm:ss"; return f
    }()

    var body: some View {
        NavigationView {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Haqiqiy iPhone ilovasi ishlayapti ✓").font(.headline)
                        Text("Bu ilova IPA orqali o'rnatildi. Endi fonda GPS ni sinab ko'ring.")
                            .font(.subheadline).foregroundColor(.secondary)
                    }.padding(.vertical, 4)
                }
                Section(header: Text("Fonda GPS sinovi")) {
                    Text(t.statusText)
                    Button(t.running ? "Kuzatuvni to'xtatish" : "Kuzatuvni boshlash") {
                        t.running ? t.stop() : t.start()
                    }.font(.headline)
                    HStack { Text("Jami nuqtalar"); Spacer(); Text("\(t.total)").bold() }
                    HStack { Text("Fonda kelgan nuqtalar"); Spacer(); Text("\(t.inBackground)").bold().foregroundColor(t.inBackground > 0 ? .green : .primary) }
                    if let l = t.last {
                        HStack { Text("Oxirgi"); Spacer(); Text(time.string(from: l.timestamp)) }
                        Text(String(format: "%.5f, %.5f  (±%.0f m)", l.coordinate.latitude, l.coordinate.longitude, l.horizontalAccuracy))
                            .font(.footnote.monospaced())
                    }
                }
                Section(footer: Text("Sinash: «Kuzatuvni boshlash» → «Doimo ruxsat berish» → ilovadan chiqing, ekranni o'chiring va 5–10 daqiqa yuring. Qaytib kirsangiz, «Fonda kelgan nuqtalar» 0 dan katta bo'lsa — fonda GPS ishlaydi.")) {
                    HStack { Text("Qurilma"); Spacer(); Text("\(UIDevice.current.model), iOS \(UIDevice.current.systemVersion)").foregroundColor(.secondary) }
                }
            }
            .navigationTitle("SMY Sinov")
        }
    }
}

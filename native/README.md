# Shell app native Toko Cung World (FEAT-166)

Dua shell tipis yang membuka `https://world.tokocung.com`. SSR, server function, dan login cookie BFF tetap di web; update game cukup deploy web.

| | Android | iOS |
|---|---|---|
| Teknologi | TWA (Bubblewrap), Chrome | Capacitor 8 `server.url`, WKWebView |
| ID | `com.tokocung.world` | `com.tokocung.world` (team `Z7AHDLTSCK`) |
| Push | Web Push via Chrome + notification delegation (`enableNotifications`) | APNs via FCM (`@capacitor-firebase/messaging`), token `platform=ios` |
| Kode push | `src/lib/push.ts` → `webToken()` | `src/lib/push.ts` → `nativeToken()` |

## Android (TWA) — `native/android`

Prasyarat: JDK 17, Android SDK. `~/.bubblewrap/config.json` → `{"jdkPath": "...jdk-17.../Contents/Home", "androidSdkPath": "~/Library/Android/sdk"}`.

1. Ubah `twa-manifest.json` bila perlu, lalu `npx @bubblewrap/cli@1.27.0 update` (regenerasi project). **Satu edit manual** yang harus dipasang ulang setelah `update`: override `getDisplayMode()` di `LauncherActivity.java` (immersive sticky + `LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES`); tanpa itu strip notch hitam sampai game di-tap.
2. Keystore upload (sekali, **simpan di password manager, jangan commit** — `.gitignore` sudah menolak `*.keystore`):
   `keytool -genkeypair -v -keystore android.keystore -alias android -keyalg RSA -keysize 2048 -validity 10000`
3. Build rilis: `npx @bubblewrap/cli@1.27.0 build` → `app-release-bundle.aab` (upload ke Play Console), `app-release-signed.apk` (tes langsung).
4. Digital Asset Links (wajib, tanpa ini muncul address bar Chrome): ambil **SHA-256 App signing key** di Play Console › Setup › App integrity (dan SHA-256 keystore upload untuk tes sideload), lalu buat `public/.well-known/assetlinks.json` di repo web:
   ```json
   [{"relation":["delegate_permission/common.handle_all_urls"],
     "target":{"namespace":"android_app","package_name":"com.tokocung.world",
               "sha256_cert_fingerprints":["AA:BB:..."]}}]
   ```
   Cek: `https://world.tokocung.com/.well-known/assetlinks.json` dan [Statement List Tester](https://developers.google.com/digital-asset-links/tools/generator).
5. Naikkan `appVersionCode` di `twa-manifest.json` tiap rilis.

Cek lokal: `JAVA_HOME=<jdk17> ./gradlew assembleDebug` (sudah lulus).

## iOS (Capacitor) — `native/ios`

1. `cd native/ios && npm install --legacy-peer-deps && npx cap sync ios`
2. Firebase console (project `cung-app`): tambah iOS app `com.tokocung.world`, unduh `GoogleService-Info.plist` → `ios/App/App/` dan centang target **App** di Xcode. Upload **APNs Auth Key (.p8)** di Project settings › Cloud Messaging (key team `Z7AHDLTSCK` yang dipakai mobileapp-tokocung bisa dipakai ulang).
3. Apple Developer: App ID `com.tokocung.world` dengan capability **Push Notifications**. Entitlement `aps-environment` sudah ada (`App.entitlements`; Xcode memakai `production` saat archive untuk App Store).
4. Ganti ikon default Capacitor di `ios/App/App/Assets.xcassets/AppIcon.appiconset` (1024×1024, tanpa transparansi).
5. `npx cap open ios` → Product › Archive → TestFlight.

Cek lokal: `xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build` (sudah lulus). Tanpa `GoogleService-Info.plist` game tetap jalan, hanya push yang tidak tersedia.

## Risiko review App Store

- **5.1.1(v) hapus akun**: app yang bisa daftar akun wajib menyediakan hapus akun di dalam app. Explorers belum punya — perlu sebelum submit.
- **4.2 minimum functionality**: push native sudah ada; siapkan catatan review yang menjelaskan game 3D + push.
- **3.1.1 IAP**: belanja barang fisik (QRIS/VA) boleh tanpa IAP; item virtual yang dibeli dengan uang sungguhan wajib IAP.

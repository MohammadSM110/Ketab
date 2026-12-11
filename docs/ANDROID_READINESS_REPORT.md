# KetabGap (کتاب‌گپ) — Android Phase 9.5 Readiness Report

**Application ID:** `com.ketabgap.app`  
**Display Name:** `کتاب‌گپ`  
**Stack:** Capacitor v7/v8 Android + React 19 + Vite + Firebase (`cogent-processor-c2sm5`) + LiveKit WebRTC  
**Review Scope:** Android release-build readiness audit while preserving 100% Web/PWA compatibility and the existing Firebase project/database (`ai-studio-ketabgap-f5674ba9-c8a2-417c-bd35-ea9be7145c84`).

---

## 1. API & WebSocket Architecture Decision
To guarantee reliability across both Web/PWA and the Android Capacitor WebView without touching or migrating any backend or database:
- **Web / PWA:** Uses same-origin relative paths (`/api/*`) and dynamic `ws:` / `wss:` matching `window.location.host` so deployments work transparently behind any reverse proxy or preview URL.
- **Android Capacitor (`Capacitor.isNativePlatform()`):** Since the Android WebView serves static assets from `https://localhost`, relative `/api/*` paths would fail against the device itself. `resolveApiUrl` and `resolveWsUrl` in `src/core/config/app.config.ts` resolve calls to `VITE_API_BASE_URL` / `VITE_WS_BASE_URL` (defaulting to the existing Cloud Run production host).
- **Backend CORS (`server.ts`):** Express allows `https://localhost`, `http://localhost`, `capacitor://localhost`, `ketabgap.ir`, `APP_URL`, and `*.run.app` origins with `Authorization` and `Content-Type` headers, plus `OPTIONS` preflight handling.

---

## 2. What Was Already Configured
- **Project Identity & Gradle SDK Targets:** `com.ketabgap.app`, `minSdkVersion = 24`, `compileSdkVersion = 36`, `targetSdkVersion = 36` in `android/variables.gradle` and `android/app/build.gradle`.
- **Android Manifest Permissions:** `INTERNET`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `BLUETOOTH`, `BLUETOOTH_CONNECT`, `POST_NOTIFICATIONS`, `WAKE_LOCK`, `FOREGROUND_SERVICE`, `ACCESS_NETWORK_STATE`, and `FileProvider` declarations.
- **Capacitor Plugins Installed:** `@capacitor/app`, `@capacitor/haptics`, `@capacitor/keyboard`, `@capacitor/preferences`, `@capacitor/push-notifications`, `@capacitor/splash-screen`, `@capacitor/status-bar`.
- **Firebase Client SDK:** Modular Auth, Firestore (`ai-studio-ketabgap-f5674ba9-c8a2-417c-bd35-ea9be7145c84`), Storage, and Web Messaging initialized in `src/services/firebase/client.ts` reading `firebase-applet-config.json` and `VITE_FIREBASE_*` fallbacks.
- **Built-in WebRTC Microphone Grant:** Capacitor 8 `BridgeWebChromeClient` natively intercepts WebView `onPermissionRequest` for `RESOURCE_AUDIO_CAPTURE` and requests Android runtime `RECORD_AUDIO` permission before granting access.

---

## 3. What Was Fixed & Completed in Phase 9.5
1. **Resolved Missing Resource Build Blocker (`colors.xml`):**
   - Created `android/app/src/main/res/values/colors.xml` defining `colorPrimary` (`#0F172A`), `colorPrimaryDark` (`#0B0F19`), `colorAccent` (`#2563EB`), and `splashBackground` (`#0F172A`) referenced by `styles.xml`.
2. **Persian Brand Identity & Theme Resources:**
   - Updated `appName`, `app_name`, and `title_activity_main` to `کتاب‌گپ` in `capacitor.config.ts` and `android/app/src/main/res/values/strings.xml`.
   - Replaced the default Android bugdroid adaptive foreground vector (`ic_launcher_foreground.xml`) with KetabGap's brand mark on `#0F172A` (`ic_launcher_background.xml`).
   - Added Android 12+ `windowSplashScreenBackground` and `postSplashScreenTheme` attributes to `AppTheme.NoActionBarLaunch`.
3. **Release Signing & ProGuard Configuration:**
   - Added conditional `signingConfigs.release` in `android/app/build.gradle` reading `KETABGAP_UPLOAD_STORE_FILE`, `KETABGAP_UPLOAD_STORE_PASSWORD`, `KETABGAP_UPLOAD_KEY_ALIAS`, and `KETABGAP_UPLOAD_KEY_PASSWORD` from Gradle properties (`~/.gradle/gradle.properties` or `android/gradle.properties`) or environment variables.
   - Kept `minifyEnabled false` and `shrinkResources false` per project release preference, while documenting Capacitor/Play Services keep rules in `android/app/proguard-rules.pro`.
4. **Cross-Platform Networking, Storage & Push Compatibility:**
   - Updated all client API services (`liveAudio`, `notification`, `room`, `moderation`, `monetization`, `admin`) to route `/api/*` and `/ws/audio` through `resolveApiUrl` / `resolveWsUrl`.
   - Added CORS middleware to `server.ts` for Capacitor origins (`https://localhost`, `capacitor://localhost`).
   - Upgraded `src/core/platform/StorageAdapter.ts` to persist data natively via `@capacitor/preferences` on Android with synchronous `localStorage` cache compatibility.
   - Added Android 8+ default notification channel registration (`ketabgap_default`), manifest FCM metadata (`default_notification_icon`, `default_notification_color`), and SPA deep-link dispatch on notification tap.
5. **Audio Playback & LiveKit Integration:**
   - Configured `MainActivity.java` WebView settings (`setMediaPlaybackRequiresUserGesture(false)`, DOM storage, database enabled) so remote LiveKit audio tracks play automatically without gesture blocking.
   - Wired `useLiveAudioRoom.ts` to request `/api/livekit/token` and invoke `AudioEngine.connectLiveKit(...)` for both speakers and listeners while retaining graceful local Web Audio + WebSocket fallback when LiveKit env credentials are absent.
6. **Android Navigation, Keyboard, StatusBar & Lifecycle:**
   - Created `src/core/platform/AndroidLifecycleBridge.ts` handling hardware back button (`App.addListener('backButton')`), cold/warm deep links (`ketabgap://` and `https://ketabgap.ir`), `appStateChange` events, and keyboard open/close state (`android-keyboard-open` body class).
   - Configured `android:windowSoftInputMode="adjustResize"` in `AndroidManifest.xml`, `StatusBar.overlaysWebView: false`, and synchronized Android StatusBar theme styling with `ThemeContext`.
   - Added `.android-hide-on-keyboard` to `BottomTabBar.tsx` and `LiveRoomPage.tsx` so floating controls do not obscure text inputs when the soft keyboard opens.
7. **Google Sign-In Readiness & Firebase Config Alignment:**
   - Created `src/core/platform/GoogleAuthAdapter.ts` supporting native Google Sign-In ID-token exchange via Firebase `signInWithCredential`, plus friendly WebView `disallowed_useragent` handling in `auth.service.ts`.
   - Aligned `default_web_client_id` in `strings.xml` and `android/app/google-services.json.example` with `cogent-processor-c2sm5` (`project_number: 413162090548`).

---

## 4. Final Production & Security Hardening (Completed)
1. **Verified Firebase Admin SSO (`server.ts` + `admin.service.ts`):**
   - `POST /api/admin/login-firebase` strictly requires a real Firebase Auth `idToken`, validates it server-side via Firebase Identity Toolkit `accounts:lookup`, enforces `emailVerified === true`, and maps `Metalsut93@gmail.com` / authorized admin UIDs without trusting unverified client claims.
   - `AdminControlCenterPage.tsx` exposes one-tap Firebase SSO alongside Scrypt username/password authentication, plus Seed Data inspection/sync/purge/restore controls in Module 7.
   - Secondary demo admin credentials in `src/server/adminManager.ts` are disabled by default when `NODE_ENV === 'production'` unless `ADMIN_ENABLE_DEMO_ACCOUNTS=true` is explicitly set.
2. **Android App Links & Cross-Platform API Parity:**
   - Added `GET /.well-known/assetlinks.json` in `server.ts` driven by `ANDROID_APP_SHA256_FINGERPRINT` for `com.ketabgap.app`.
   - Fixed `RoomService.toggleFollowRoom` to route `/api/rooms/:roomId/follow|unfollow` via `resolveApiUrl` so Android Capacitor builds reach the Cloud Run backend.
   - Added JSON 404 fallback for unmatched `/api/*` paths in production mode.
3. **Android Release Signing Guard & Secret Hygiene:**
   - `android/app/build.gradle` supports `android/keystore.properties`, `~/.gradle/gradle.properties`, or `KETABGAP_UPLOAD_*` environment variables, plus `KETABGAP_VERSION_CODE` / `KETABGAP_VERSION_NAME`.
   - Release tasks (`assembleRelease` / `bundleRelease`) now fail explicitly with `GradleException` if signing credentials or the keystore file are missing, preventing accidental unsigned release builds while keeping Debug & Gradle sync unblocked.
   - Updated `.gitignore` to exclude `*.jks`, `*.keystore`, `*.p12`, `android/keystore.properties`, `android/app/google-services.json`, and `dev-dist/`.
4. **Production Container & Firestore Consistency:**
   - Moved `tsx` into `dependencies` in `package.json` so `npm start` (`tsx server.ts`) executes cleanly in `--omit=dev` production environments.
   - Normalized generated usernames in `AuthService` (`>=3` chars, `^[a-z0-9_.]+$`) to match `firestore.rules` `isValidUser` validation, and fixed `monetization_rates` `list` rule in `firestore.rules`.

---

## 5. Remaining External Setup & Credentials Required Before Generating Release AAB/APK
These items require external developer/Firebase Console credentials or local binary assets outside the repository:
1. **`android/app/google-services.json` (Required for FCM & Google Services):**
   - Register the Android app (`com.ketabgap.app`) in Firebase Console for project `cogent-processor-c2sm5`.
   - Download `google-services.json` and place it at `android/app/google-services.json` (excluded from Git via `.gitignore`).
2. **App Signing Fingerprints (SHA-1 & SHA-256):**
   - Generate or locate your upload keystore (`keytool -list -v -keystore ketabgap-upload.jks -alias ketabgap-upload`).
   - Add both **debug** and **release / Play App Signing** SHA-1 and SHA-256 fingerprints to Firebase Console -> Project Settings -> Android App (`com.ketabgap.app`).
   - Set `ANDROID_APP_SHA256_FINGERPRINT` in Cloud Run environment variables so `/.well-known/assetlinks.json` serves your SHA-256 fingerprint(s).
3. **Keystore Properties for Signing:**
   - Set `KETABGAP_UPLOAD_STORE_FILE`, `KETABGAP_UPLOAD_STORE_PASSWORD`, `KETABGAP_UPLOAD_KEY_ALIAS`, and `KETABGAP_UPLOAD_KEY_PASSWORD` in `android/keystore.properties` (gitignored), `~/.gradle/gradle.properties`, or CI environment variables.
4. **Native Google Sign-In Plugin (If Google OAuth on Android is Enabled):**
   - Install and sync a native Google Auth Capacitor plugin (`@capacitor-firebase/authentication` or `@codetrix-studio/capacitor-google-auth`) and ensure your Web OAuth Client ID (`413162090548-2gv9ffmjm7f2k3hm37iagodkeiar324g.apps.googleusercontent.com`) and Android OAuth Client ID (linked to `com.ketabgap.app` + SHA-1) are configured in Google Cloud Console.
5. **Production Backend & LiveKit Environment Variables:**
   - Ensure `ADMIN_MASTER_PASSWORD` is configured in Cloud Run Secrets (alongside `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and `VITE_FIREBASE_VAPID_KEY`).
   - When building the Android bundle (`npm run build:android:release`), ensure `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` point to the live backend host (defaults to the Cloud Run host if unset).
6. **Optional External Polish Assets:**
   - **Legacy Raster Launcher/Splash PNGs:** Adaptive vector launcher icons (`API 26+`) are branded, while legacy raster `mipmap-*/ic_launcher*.png` and `drawable*/splash.png` files are still the initial generated assets; regenerate with `npx @capacitor/assets generate --android` if custom pre-API-26 raster art is desired.

---

## 6. Readiness Verdict
**Status: Codebase & Android Project Ready for Release Build Configuration**  
All security hardening, Gradle signing guards, Android lifecycle/back-button/keyboard bridges, WebView audio playback settings, cross-platform API/WebSocket routing, and Firebase/LiveKit integrations are complete in code. Once `android/app/google-services.json`, release keystore credentials (`KETABGAP_UPLOAD_*`), and SHA-1/SHA-256 fingerprints are supplied externally, the project is ready for production web deployment and Android release build generation (`./gradlew bundleRelease` / `assembleRelease`).


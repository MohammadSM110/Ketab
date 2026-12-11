# KetabGap - Engineering Roadmap & Implementation Plan

This roadmap outlines the phased development trajectory for **KetabGap**, ensuring disciplined execution, strict boundary maintenance, and seamless delivery across both Web and Android.

---

## Phase 1: Architecture & Technical Foundations (COMPLETED)
> **Goal:** Establish a robust, scalable foundation with zero technical debt before UI screen implementation.

- [x] Environment inspection and architectural blueprint definition.
- [x] Technical architecture specification (`docs/ARCHITECTURE.md`).
- [x] Firestore data model, collection hierarchy, and indexing strategy (`docs/DATABASE_SCHEMA.md`).
- [x] Modular project directory structure (`docs/PROJECT_STRUCTURE.md`).
- [x] Engineering agent constitution and guidelines (`AGENTS.md`).
- [x] Implementation roadmap (`docs/ROADMAP.md`).
- [x] Intermediate schema blueprint (`firebase-blueprint.json`).
- [x] Zero-Trust Firestore security rules (`firestore.rules`).
- [x] Canonical domain TypeScript models (`src/types/*`).
- [x] Platform abstraction contracts (`src/core/platform/*`).
- [x] Capacitor Android configuration (`capacitor.config.ts`).
- [x] Web PWA integration foundation (`vite.config.ts`, `index.html`).

---

## Phase 2: Project Foundation & Cross-Platform Setup (COMPLETED)
> **Goal:** Deploy the actual technical foundation for Web, PWA, and Android without screen styling.

- [x] Multi-platform dependencies installed (`@capacitor/*`, `@ionic/react`, `firebase`, `vite-plugin-pwa`).
- [x] Capacitor Android native shell generated (`/android`, package `com.ketabgap.app`).
- [x] PWA manifest and Workbox caching integrated (`vite.config.ts`, `pwa-*.png`).
- [x] Modular React Router foundation (`src/pages/*`, `src/components/layout/*`).
- [x] Centralized environment variable management (`src/core/config/app.config.ts`, `.env.example`).
- [x] Firebase SDK modular clients (Auth, Firestore, Storage, Messaging) with offline resilience (`src/services/firebase/client.ts`).
- [x] Centralized logging and error handling (`src/core/logger/logger.ts`, `errorHandler.ts`).
- [x] Persian RTL & Internationalization infrastructure (`src/core/i18n/*`).
- [x] Build scripts for Web, Android Dev, and Android Release (`package.json`).

---

## Phase 3: Authentication, Profile & RTL App Shell (NEXT PHASE)
> **Goal:** Secure user identity, profile setup with PII isolation, and Persian RTL foundational shell.

- [ ] Firebase Authentication integration (Google Sign-In + Email/Password + Phone OTP readiness).
- [ ] Platform-aware Google Auth flow (Web Popup vs Capacitor Native Google Auth).
- [ ] User onboarding flow (username selection, bio, profile avatar upload to Firebase Storage).
- [ ] PII Split Collection implementation (`users/{userId}` vs `users/{userId}/private/account`).
- [ ] Direction & Persian typography shell (Vazirmatn font loading, `dir="rtl"` layout).
- [ ] Authentication context, session restoration, and protected route guards.

---

## Phase 4: Home Feed Implementation (COMPLETED)
> **Goal:** Build the main Home Feed of KetabGap following the authoritative visual reference and design system.

- [x] Topic stories carousel with category selection and discovery modal (`ExploreTopicsModal`).
- [x] Vertically scrollable gathering rooms feed with ranking strategy (live first, followed rooms, fresh scheduled).
- [x] Room cards with live status, scheduled time, host info, book covers, and participant metrics.
- [x] Room details bottom sheet (`RoomDetailsModal`) with live voice stage simulation and follow actions.
- [x] Host profile preview modal (`HostProfileModal`).
- [x] Create room modal (`CreateRoomModal`) linked to central "+" squircle on floating dock.
- [x] Follow/unfollow and bookmark interactions with instant user feedback.
- [x] Clean separation between Firestore production queries and offline fallback repository.
- [x] Complete RTL and responsive Android & Web compatibility.

---

## Phase 5: Live Audio Rooms (COMPLETED)
> **Goal:** Deploy the complete live audio room gathering experience with WebRTC, LiveKit token generator, real microphone input, speaker stage, and host moderation.

- [x] Full-stack Express server (`server.ts`) with secure `/api/livekit/token` endpoint.
- [x] WebRTC and LiveKit client integration with Web Audio API (`AudioEngine.ts`).
- [x] Real microphone capture (`getUserMedia`) with live volume analyser and animated voice ripple.
- [x] Immersive Live Audio Room modal (`LiveAudioRoomModal.tsx`).
- [x] Host management: Start/end session, mute participants, approve/reject speaking requests, demote speakers.
- [x] Listener experience: Real audio listening, hand raise / cancel speaking request, leave quietly.
- [x] Speaker experience: Mute/unmute microphone, visual speaking feedback, live presence.
- [x] Literary KetabGap identity: Book cover spotlight, Persian RTL ergonomics, session duration timer.
- [x] Unified Web (PWA) and Android (Capacitor) audio infrastructure.

---

## Phase 6: Authentication & Persistent User Accounts (NEXT PHASE)
> **Goal:** Secure user identity, profile setup with PII isolation, and persistent social state.

---

## Phase 8: Notifications System for Android and Web (COMPLETED & VALIDATED)
> **Goal:** Production-ready real-time notification engine for Web, PWA, and Android using Firebase Cloud Messaging (FCM) and authoritatively managed event triggers.

- [x] Room notifications: Followed room starting soon (`room_starting_soon`), followed room live (`room_live`), joined room live (`joined_room_live`), room rescheduled/cancelled (`room_updated`, `room_cancelled`), and host room invitations (`room_invite`).
- [x] Topic notifications: New room created in followed topic (`topic_new_room`), upcoming room announcements (`topic_upcoming_room`).
- [x] Room Activity: Host approves speaking request (`speaker_approved`), rejects speaking request (`speaker_rejected`), demotes speaker (`speaker_demoted`), and room status changes (`room_status_changed`).
- [x] Dedicated In-App Notification Center (`/notifications`) with category pills (All, Rooms, Stage, Topics, System), unread filters, relative Persian timestamps, deep-linking, pagination (`loadMore`), and delete capabilities.
- [x] Firebase Cloud Messaging (FCM) & Web Push architecture with `@capacitor/push-notifications` on Android (including `POST_NOTIFICATIONS` permission in AndroidManifest.xml) and service worker handler (`sw-push.js`) on Web.
- [x] Granular notification settings in Profile (`/profile`): Push notifications toggle, room start alerts, followed topic alerts, room updates & cancellations, speaking request responses, and in-app alerts.
- [x] Authoritative server-side `NotificationManager` with 60-second idempotency deduplication window, preference checking before delivery, multi-device dispatch, token lifecycle management, and audit logging.
- [x] End-to-end automated testing engine verifying all 12 validation scenarios.

---

## Phase 9: Room Management, Host Authority & Social Moderation (COMPLETED & VALIDATED)
- [x] Instant and scheduled room creation with live book catalog picker and capacity enforcement.
- [x] Authoritative host controls (force mute, demote, kick, permanent ban, safe host transfer).
- [x] Room editing and cancellation with automatic follower notifications.
- [x] In-app abuse reporting (`ReportModal`) and user blocking (`ModerationService`).
- [x] Responsive multi-column stage layout across Mobile, Tablet, and Desktop.

---

## Phase 10: Audio Content Monetization & Admin Control Center (COMPLETED & VALIDATED)
- [x] Creator monetization eligibility, audio commentary submission, and anti-fraud listening tracker.
- [x] Operator audio review workbench and effective-dated rate configuration.
- [x] Idempotent monthly settlement engine and wallet ledger.
- [x] 8-module Admin Control Center (`/admin`) with Scrypt password hashing, 256-bit session tokens, brute-force lockout, and 4-tier RBAC (`super_admin`, `admin`, `content_moderator`, `financial_operator`).

---

## Phase 11: Production Readiness — Web & Android Release Preparation (COMPLETED & VALIDATED)
- [x] Provisioned Firebase Auth, Firestore (`ai-studio-ketabgap-f5674ba9-c8a2-417c-bd35-ea9be7145c84`), Storage, and FCM rules deployed.
- [x] Populated 21 realistic completed book discussion rooms (`status: 'ended'`, `isSeed: true`) with rich literary summaries, speaker lists, and authentic covers — zero fake live users or fake unread notifications.
- [x] Admin Control Center connected directly to real Firestore collections with one-click Seed Data synchronization, purge, and restore controls.
- [x] Android manifest and Capacitor configuration finalized with WebRTC/LiveKit microphone permissions (`RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `BLUETOOTH_CONNECT`), `POST_NOTIFICATIONS`, and `ketabgap://` deep linking.
- [x] Production Web & PWA build verified.

---

## Android Phase 9.5: Readiness Review & Release Preparation (COMPLETED)
> **Goal:** Audit and bring the existing Capacitor Android shell (`com.ketabgap.app`) to a release-build-ready state without breaking Web/PWA compatibility.

- [x] Verified and completed Android resources: added missing `res/values/colors.xml`, set Persian launcher name `کتاب‌گپ`, updated adaptive launcher foreground/background branding, and configured Splash/ActionBar themes.
- [x] Configured conditional release keystore signing via Gradle properties/env vars (`KETABGAP_UPLOAD_*`) with `minifyEnabled false`, plus ProGuard keep rules for Capacitor and Firebase.
- [x] Added cross-platform API/WebSocket resolution (`resolveApiUrl` / `resolveWsUrl`) with Express CORS origins for `https://localhost` and `capacitor://localhost`.
- [x] Configured `MainActivity` WebView media playback (`setMediaPlaybackRequiresUserGesture(false)`), wired `LiveKit` token & room connection in `useLiveAudioRoom.ts`, and verified `RECORD_AUDIO` permission handling.
- [x] Implemented `AndroidLifecycleBridge` (hardware back button, `ketabgap://` and `https://ketabgap.ir` deep links, keyboard inset CSS integration, `StatusBar` theme sync) and upgraded `StorageAdapter` to `@capacitor/preferences`.
- [x] Added FCM notification channel creation (`ketabgap_default`), manifest metadata, `GoogleAuthAdapter` native ID-token credential readiness, and aligned `google-services.json.example` + SHA-1/SHA-256 release checklist in `docs/ANDROID_READINESS_REPORT.md`.

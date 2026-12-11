# KetabGap - Engineering Agent Guide & Operational Constitution

This document defines the instructions, boundaries, engineering conventions, and workflows for any AI or human software engineers contributing to **KetabGap**.

---

## 1. Project Mission & Identity
**KetabGap (کتاب‌گپ)** is a modern social network centered around books and book gatherings.
- **Audience:** Book lovers, readers, literary discussion hosts, and book clubs.
- **Primary Language & Direction:** Persian (فارسی - FA) with native Right-to-Left (RTL) ergonomics, while structurally supporting internationalization (LTR/EN).
- **Platform Strategy:** **One codebase, two platforms.**
  1. Web application (responsive desktop/mobile, PWA installable).
  2. Android native application powered by Capacitor.
  - **Golden Rule:** Codebase, business logic, data models, services, and backend contracts MUST remain 100% unified. Platform differences are isolated strictly within `src/core/platform/`.

---

## 2. Technology Stack & Standard Tools

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Language & Bundler** | TypeScript 5.8+ & Vite 6/8 | Strict typing, fast build, ESM |
| **UI Framework** | React 19 & Ionic Framework (`@ionic/react`) | Cross-platform navigation, mobile gestures, shared components |
| **Styling** | Tailwind CSS v4 | Utility styling using CSS logical properties (`start`, `end`, `ps`, `pe`) |
| **Mobile Runtime** | Capacitor v7 | Android bridge for Push Notifications, device tokens, storage |
| **Backend & Auth** | Firebase (Auth, Cloud Firestore, Cloud Storage, FCM) | Realtime database, authentication, file storage, push notifications |
| **PWA** | `vite-plugin-pwa` + Workbox | Offline caching, web app manifest, in-app install prompt |
| **Icons & Motion** | `lucide-react`, `motion` | Accessible iconography, subtle native-grade transitions |

---

## 3. Strict Development Guidelines & Invariants

### 3.1 Separation of Concerns
1. **Domain Models (`src/types/`):** Pure TypeScript interfaces and types. No side-effects or external library dependencies.
2. **Services (`src/services/`):** Pure API and database access layers (Firebase, external book APIs, device APIs). Methods must be strongly typed and return promises or subscription unsubscribe functions.
3. **Platform Abstraction (`src/core/platform/`):** Hardware, push tokens, and native storage MUST be called through platform services. Never use `window.navigator` or native plugins directly inside UI components.
4. **Hooks (`src/hooks/`):** React integration with services, caching, and lifecycle management.
5. **UI Components (`src/components/`, `src/modules/`):** Visual presentation only. Do not embed raw Firestore queries inside JSX components.

### 3.2 Firebase & Firestore Rules
- Always use `handleFirestoreError` pattern to intercept permissions and quota errors.
- Never write blanket `allow read: if isSignedIn();` rules on collections containing private user data.
- Maintain `firebase-blueprint.json` as the intermediate schema representation.
- In-memory data representations must match Firestore security rules.
- Timestamps must always use server-time validation (`request.time`).

### 3.3 RTL & Persian Language Architecture
- Document root must support `dir="rtl"` and `lang="fa"`.
- Use CSS logical properties in all Tailwind utilities:
  - Prefer `ms-*` / `me-*` over `ml-*` / `mr-*`.
  - Prefer `ps-*` / `pe-*` over `pl-*` / `pr-*`.
  - Prefer `text-start` / `text-end` over `text-left` / `text-right`.
  - Prefer `start-*` / `end-*` over `left-*` / `right-*`.
- Persian numbers, Persian calendar (Jalali/Solar Hijri) converters, and typography fonts (Vazirmatn) must be supported at the service/utility level.

### 3.4 Future User-Following System Isolation
- **Rule:** Do NOT expose user follower/following counts or public user follow buttons in current screens.
- **Rule:** The underlying database structure (`user_follows`) is designed and indexed in the schema, but deactivated in UI views until Phase 3 roadmap milestone.

### 3.5 Following vs. Joining Rooms
- **Joining a Room:** The user enters the room as an active participant or listener (`RoomMember`), with live presence and session state.
- **Following a Room:** The user bookmarks/follows the room (`RoomFollow`), receiving schedule alerts, start notifications, and room activity without active presence.
- These two behaviors are tracked in separate database collections (`room_members` vs `room_follows`).

### 3.6 Environment Variables & Configuration
- All client environment variables must start with `VITE_` and be referenced via `src/core/config/app.config.ts`.
- Never hardcode Firebase credentials, project IDs, or secrets directly in source files.
- Maintain `.env.example` as the authoritative template for required environment keys.

### 3.7 Error Handling & Diagnostics
- Use `logger` (`src/core/logger/logger.ts`) for structured application logging instead of ad-hoc `console.log`.
- All Firestore read/write operations must be wrapped with `handleFirestoreError` (`src/services/firebase/errorHandler.ts`).
- Offline and network status must be reactively tracked via `useOnlineStatus`.

### 3.8 Cross-Platform Build Pipeline
- **Web Development:** `npm run dev` (Port 3000)
- **Web Production Build:** `npm run build:web`
- **Android Dev Sync:** `npm run build:android:dev` (runs `vite build && cap sync android`)
- **Android Release:** `npm run build:android:release`
- Capacitor Android shell lives in `/android` and is managed via `@capacitor/cli`.

---

## 4. Phase Boundaries
1. **Phase 1 (Completed):** Technical architecture, data models, Firestore blueprint, Capacitor & PWA build setup, documentation.
2. **Phase 2 (Completed):** Project foundation and setup (Routing, cross-platform layouts, Capacitor Android shell, Firebase modular client, I18n RTL infrastructure, PWA configuration, build scripts).
3. **Phase 2.5 (Completed):** Visual Identity Extraction & Feed Design System Implementation (recreated authoritative reference, extracted tokens, built reusable components).
4. **Phase 3:** Authentication flows (Google, Email/Phone OTP), profile setup with PII isolation, and base authenticated views.
5. **Phase 4:** Books & Topics discovery, external book metadata service integration.
6. **Phase 5 (Completed & Validated):** Room creation, scheduling, room following, room membership, and realtime gathering engine with LiveKit & WebSockets.
7. **Phase 7 (Completed & Validated):** Authentication, User Profiles & Personalization (Unified Email/Password & Google Sign-In, password recovery, session persistence, onboarding flow with literary avatars, user profile editor, activity tracking metrics, rule-based feed personalization, header login removal, and navbar personal avatar rendering).
8. **Phase 8 (Completed & Validated):** Notifications System for Android and Web (Unified event dispatch, in-app notification center, real-time unread badges, category filtering, educational permission flow, user notification preferences in Profile, FCM device token management, deduplication engine, and simulated testing suite).
9. **Phase 9 (Completed & Validated):** Room Management & Social Interactions (Instant and scheduled room creation with live book catalog picker, capacity enforcement, authoritative host controls: force mute, demote, kick, permanent ban with re-entry prevention, safe host privilege transfer, room editing and cancellation with follower alerts, in-app abuse reporting, user blocking, and responsive desktop multi-column UX).

---

## 5. Authoritative Design System & Visual Identity Constitution
Extracted directly from the new authoritative visual specification for KetabGap (کتاب‌گپ):

### 5.1 Authoritative Color Palette
**Light Mode:**
- **Background (پس‌زمینه):** `#F8FAFC` / `#FFFFFF` with soft top header blue glow (`#E0F2FE`)
- **Cards (کارت‌ها):** `#FFFFFF` with soft diffused elevation shadow
- **Primary (اصلی/عناوین و لوگو):** `#0F172A` (Midnight Slate)
- **Accent (رنگ تأکیدی/اکسنت):** `#2563EB` (Vibrant Electric Blue)
- **Secondary Text & Inactive Icons (متن ثانویه):** `#64748B` (Cool Gray)
- **Soft Accent / Badges (بج‌ها):** `#EFF6FF` background with `#1D4ED8` text
- **Central '+' Button Gradient:** `from-[#3B82F6] to-[#1D4ED8]`
- **Border (حاشیه‌ها):** `#E2E8F0`

**Dark Mode:**
- **Background (پس‌زمینه تیره):** `#0F172A`
- **Cards (کارت‌های تیره):** `#1E293B`
- **Primary Text (متن اصلی):** `#F8FAFC`
- **Accent (رنگ تأکیدی/اکسنت):** `#3B82F6`
- **Secondary Text (متن ثانویه):** `#94A3B8`
- **Soft Accent (اکسنت نرم تیره):** `#1E3A8A`
- **Border (حاشیه‌های تیره):** `#334155`

### 5.2 Geometric & Surface Math
- **Card Radius:** `rounded-[28px]` (28px).
- **Button Radius:** `rounded-[18px]` (18px).
- **Dock Radius:** `rounded-[32px]` (32px) capsule dock with crisp white/slate surface and `#E2E8F0` border.
- **Topic Circle Radius:** `rounded-full` (`w-[60px] h-[60px]`).
- **Book Cover Radius:** `rounded-xl` (`12px-14px`) with elevation shadow and book spine simulation.

### 5.3 Navigation & Layout Standards
- **Header:** Brand icon squircle (`#0F172A` with white book icon) + "کتاب‌گپ" text on right (in RTL); circular notification bell button on left with soft `#E0F2FE` ambient top glow.
- **Floating Dock:** 5-item floating bottom bar (Home, Explore, Create Room, Saved, Profile). Active `#0F172A` indicators, `#64748B` inactive icons, and center "Create Room" item as an elevated `from-[#3B82F6] to-[#1D4ED8]` glowing blue gradient squircle with white plus icon.
- **Persian Typography:** Standard Estedad / Vazirmatn font, native RTL direction (`dir="rtl"`), and Persian numerals in all counts.

---

## 6. Live Audio Infrastructure & WebRTC Governance (Phase 5 - Completed & Validated)
- **Audio Engine Architecture:** Multi-platform real-time voice using WebRTC and LiveKit client (`livekit-client`), combined with server-authoritative WebSockets (`ws` at `/ws/audio`), unified across Web (PWA) and Android (Capacitor).
- **Server-Authoritative State:** Managed via `AudioRoomManager` (`src/server/audioRoomManager.ts`) on `server.ts`. State includes status (`scheduled` | `live` | `completed`), speakers list, listeners list, speaking requests queue, real-time in-room chat, and floating reactions.
- **Server-Side Token Generation:** LiveKit access tokens are strictly minted on the server (`server.ts` via `/api/livekit/token`). The server checks whether the identity is the Host or an approved Speaker before setting `canPublish: true`. Regular listeners only receive `canPublish: false`, strictly preventing unauthorized microphone publication.
- **Hardware Capture & Web Audio:** Real microphone access is acquired via `navigator.mediaDevices.getUserMedia({ audio: true })`. Local voice volume levels (0.0 to 1.0) are calculated in real time using Web Audio API `AnalyserNode` to drive animated ripple visualizers. Remote participant audio tracks are subscribed and attached to HTMLAudioElements upon joining.
- **Host Role Supremacy:** Only the host can start/end the session, approve/reject listener speaking requests, mute participants, or demote speakers. Unauthorized non-host requests are rejected with HTTP 403 / WS error.
- **Listener Experience:** Listeners can raise/cancel hands, view speakers, and exit gracefully via "خروج آرام". Microphones remain locked until host approval.
- **Multi-User Persona Switcher (`UserPersonaSwitcher`):** Supports tab-isolated persona switching (e.g. Host `user_sara_ahmadi`, Listener `user_ali_rezaei`, Listener with raised hand `user_babak`, or custom name) allowing developers to open two tabs/browsers to test live host-listener interactions in real time.
- **Cross-Platform Resilience:** If external LiveKit cloud credentials are not provided in environment variables, the system gracefully operates in local Web Audio + WebSockets mode without breaking the user experience.

---

## 7. Explore & Discovery Architecture (Phase 6 - Completed & Validated)
- **Unified Search Engine (`SearchService`):** Supports live querying across Books, Authors, Topics, and Gathering Rooms with zero page reloads. Includes recent search history persistence (via `localStorage`), quick clear, suggestion tags, and category filtering (All, Books, Rooms, Topics, Authors).
- **Verified Book Catalog (`BookService`):** Houses authentic literary data (titles, original names, authors, translators, publishers, publication years, ISBN, page counts, and authentic high-resolution covers in `/covers/`). No hallucinated books.
- **Dedicated Book Details (`/book/:bookId`):** Provides 3D simulated spine presentation, literary synopsis, publication metadata, associated topic links, and related gathering rooms (live, scheduled, or prompt to host a new gathering for that book).
- **Dedicated Topic Details (`/topic/:topicId`):** Presents domain identity with custom icons, reactive follow/unfollow toggle with live subscriber metrics, and segmented tabs for active rooms and catalog books.
- **Room Discovery (`RoomDiscoveryCard`):** Displays live gatherings with pulsing indicators and direct audio room launch (`/room/:roomId`), and upcoming gatherings with schedule alerts (`RoomFollow`).
- **Strict Compliance:** Adheres to Anti-Slop Zero-Pill discipline, logical properties (`ps`, `pe`, `ms`, `me`), Persian numerals (`toLocaleString('fa-IR')`), and authoritative Ink Navy / Matte Gold / Warm Bone palette.

---

## 8. Notifications System & Push Architecture (Phase 8 - Completed & Validated)
- **Unified Cross-Platform Engine:** One codebase, two platforms. `CrossPlatformPushAdapter` abstracts Capacitor Native Push (`@capacitor/push-notifications`) on Android and the standard Notification API + Service Worker on Web (PWA).
- **Authoritative Server Dispatcher (`NotificationManager`):** Server-controlled event generation, multi-user broadcasting, deduplication within a rolling 60-second window, and persistent in-memory/Firestore record management.
- **Notification Types:**
  - *Room Notifications:* Followed room starting soon (`room_starting_soon`), followed room live (`room_live`), joined room live (`joined_room_live`), room time updates & cancellations (`room_updated`, `room_cancelled`), host invitations (`room_invite`).
  - *Topic Notifications:* New room created in followed topic (`topic_new_room`), upcoming room announcements (`topic_upcoming_room`).
  - *Stage & Room Activity:* Speaker request approved (`speaker_approved`), request rejected (`speaker_rejected`), speaker demoted (`speaker_demoted`).
- **In-App Notification Center (`/notifications`):**
  - Category filters: All (همه), Rooms (اتاق‌ها), Stage (تریبون), Topics (موضوعات), System (سامانه).
  - Unread toggle filter (فقط خوانده‌نشده).
  - Mark single / mark all as read (`خواندن همه`).
  - Relative Persian time formatting (`چند لحظه پیش`, `۱۰ دقیقه پیش`, etc.).
  - Deep-link navigation to live gathering or book details upon click.
  - Interactive simulator modal (`شبیه‌ساز سناریوهای اعلان`) to trigger and verify room starts, speaker approvals, and topic events on the fly.
- **Granular User Preferences (`/profile`):**
  - Master Push toggle (`pushEnabled`).
  - Room start alerts (`notifyRoomStart`).
  - Followed topics alerts (`notifyFollowedTopics`).
  - Room updates & cancellations (`notifyRoomUpdates`).
  - Speaking requests responses (`notifySpeakingRequests`).
  - User preferences strictly govern whether events are dispatched.
- **Firestore Blueprint & Security:** Updated `firebase-blueprint.json` and `firestore.rules` for `/users/{userId}/notifications/{notificationId}`, `/users/{userId}/settings/notifications`, and `/users/{userId}/device_tokens/{tokenId}` with strict user ownership enforcement.

---

## 9. Room Management, Host Authority & Social Moderation (Phase 9 - Completed & Validated)
- **Unified Room Lifecycle:**
  - *Instant Live vs. Scheduled Gathering:* Users can start an immediate session or schedule future gatherings with Persian date/time formatting.
  - *Book Catalog Integration:* Direct live search and picker from `BookService`, auto-filling author, cover art, and literary synopsis.
  - *Topic & Capacity Controls:* Support for capacity limits (Unlimited, 15, 30, 50, 100, 250) enforced both on client and authoritatively on server.
  - *Editing & Cancellation:* Host can edit scheduled room metadata (title, subtitle, description, time, capacity) prior to start, or cancel sessions with automatic follower alert broadcast (`room_cancelled`).
- **Authoritative Host Management Panel (`AudioRoomManager`):**
  - *Participant Visibility:* Speakers and Listeners rendered in distinct stage zones with voice ripples and status icons.
  - *Speaking Permissions:* Host can invite listeners directly, approve/reject queued speaking requests, or demote speakers back to listeners.
  - *Force Mute:* Host can forcefully mute any active speaker, updating session state and informing the participant.
  - *Kick & Ban:* Host can expel participants immediately or permanently ban them from the session with re-entry prevention enforced at the WebSocket handshake.
  - *Host Transfer:* Host can safely transfer host supremacy to any participant.
- **Participant Safety & Social Moderation:**
  - *Inappropriate Content Reporting:* `ReportModal` provides structured Persian reporting categories (harassment, hate speech, disruption, copyright, spam, inappropriate content) with backend persistence in `/moderation_reports`.
  - *User Blocking:* `ModerationService` provides local and Firestore-persisted user blocking (`/users/{userId}/blocked_users/{blockedUserId}`) isolating abusive users.
- **Responsive Stage Experience:**
  - Mobile ergonomic layout with floating bottom dock and slide-up interaction drawers.
  - Tablet/Desktop (`md:`, `lg:`) multi-column layout with 3D book and audio stage in the primary pane and in-room chat / participants panel side-by-side, avoiding stretched mobile views.
- **Deep Linking & Sharing:**
  - Share modal providing standard web URLs (`https://.../room/:roomId`) and Android deep links (`ketabgap://room/:roomId`) with Web Share API and one-tap clipboard copy.

---

## 10. Authentication, User Profiles & Personalization Architecture (Phase 7 - Completed & Validated)
- **Unified Authentication Engine (`AuthService` & `AuthContext`):**
  - *Email & Password:* Registration with input validation, strong password requirements (min 8 characters, number/symbol check), duplicate email detection, and login with user-friendly Persian error messages.
  - *Google Sign-In:* Cross-platform Google OAuth with Web popup and Android Capacitor adapter.
  - *Password Recovery:* Secure password reset dispatch with localized confirmation alerts.
  - *Session Persistence:* Automatic session restoration across app restarts, persistent local caching, and secure logout.
  - *Account Security:* Email verification triggers, password updates, and account deletion with explicit Persian text confirmation (`حذف حساب`).
- **User Profiles & Visual Ergonomics:**
  - *Public Profile Data:* Avatar image (`photoURL`), display name (`displayName`), unique username handle (`username`), biography (`bio`), city of residence (`city`), registration date, and reading interests array (`readingInterests`).
  - *Profile Editing (`EditProfileModal`):* In-place modal allowing users to customize their identity, choose from literary avatar presets (سارا، علی، مریم، رضا), or supply custom avatars.
  - *Header & Bottom Dock Visual Constitution:*
    - **Top Feed Header:** Completely removed the login/persona switcher from `BrandHeader` to maintain a clean literary focus without clutter.
    - **Bottom Capsule Dock:** In `BottomTabBar`, the generic user icon on the Profile tab is replaced with the user's actual personal avatar thumbnail (`img` with active Matte Gold ring and initial fallback).
- **Interactive Onboarding Experience (`OnboardingModal`):**
  - Triggers automatically upon first registration or when `hasCompletedOnboarding === false`.
  - Step 1: Welcome & avatar selection (Persian literary portraits).
  - Step 2: Reading interests & topic discovery (Philosophy, Novels, Psychology, History, Poetry, etc.) with automatic topic following.
  - Step 3: Confirmation and direct launch into personalized feed.
  - Skip functionality (`تکمیل بعداً`) available at all steps to ensure non-blocking UX.
- **Transparent Personalization Engine (`PersonalizationService`):**
  - Rule-based room recommendation scoring: boosts rooms matching user's `readingInterests` and `followedTopicIds` to the top of the feed with subtle tags.
  - Recommends topics based on affinity and prior listening history.
- **User Activity Tracker (`ActivityService`):**
  - Computes and persists user engagement metrics: created rooms, joined sessions as listeners, speaking hours, followed rooms, and followed topics.
  - Extensible data model supporting future professional roles (`publisher`, `reader`, `facilitator`, `host`, `voice_actor`, `moderator`).
- **Database & Security Rules:**
  - Updated `firebase-blueprint.json` and `firestore.rules` for `/users/{userId}` to support `city`, `readingInterests`, and `hasCompletedOnboarding` with strict ownership validation and PII isolation in `/users/{userId}/private/account`.

---

## 11. Certified Golden Milestone Baseline (نسخه توافقی و تأییدشده کتاب‌گپ)
- **Status:** **APPROVED & LOCKED AS STABLE BASELINE (نسخه توافقی و پایدار)**
- **Scope & Verified Capabilities:**
  - Unified cross-platform responsive architecture (Web SPA, PWA offline caching, and Capacitor Android shell).
  - Persian RTL typography, logical layouts, and Estedad/Vazirmatn typographic hierarchy.
  - Complete Home Feed with topic stories carousel, white nights featured spotlight, and live/upcoming gathering room cards.
  - Full-stack live audio engine with WebRTC, LiveKit, real microphone capture, voice ripple analyser, speaker stage, and host moderation controls.
  - Explore & discovery engine with unified search across books, topics, authors, and gatherings with authentic covers.
  - Firebase Authentication & Onboarding with Persian literary avatars, profile editor, reading interests, and rule-based feed personalization.
  - Cross-platform notification center with Web Push, FCM Android adapter, preference toggles, and live unread indicators.
  - Audio content monetization and operator review workflows with validated listening sessions and wallet transactions.
  - Administrative control center with security checks, user moderation, report review, template dispatch, and audit logging.
  - 100% build compilation (`npm run build`) and strict TypeScript type-check validation (`npm run lint` / `tsc --noEmit`) passing with 0 errors.

---

## 12. Production Readiness & Android Release Governance
- **Verified Firebase Admin SSO:** `POST /api/admin/login-firebase` validates Firebase Auth `idToken` payloads server-side via Firebase Identity Toolkit `accounts:lookup` (`emailVerified === true`) before issuing admin session tokens. Secondary demo admin credentials are excluded in `NODE_ENV=production` unless `ADMIN_ENABLE_DEMO_ACCOUNTS=true`.
- **Android Release Signing & App Links:** `android/app/build.gradle` resolves signing credentials from `android/keystore.properties`, `~/.gradle/gradle.properties`, or `KETABGAP_UPLOAD_*` environment variables, enforces non-empty keystore configuration for `Release` build tasks, and pairs with `GET /.well-known/assetlinks.json` (configured via `ANDROID_APP_SHA256_FINGERPRINT`).
- **Cross-Platform Runtime Parity:** All `/api/*` and `/ws/audio` calls use `resolveApiUrl` / `resolveWsUrl` (`src/core/config/app.config.ts`), `tsx` is included in production `dependencies` for `npm start`, and `.env.example` / `.gitignore` exclude keystores (`*.jks`, `*.keystore`, `android/keystore.properties`, `android/app/google-services.json`).


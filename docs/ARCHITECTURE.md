# KetabGap - Technical Architecture Document

## 1. Executive Summary

**KetabGap (کتاب‌گپ)** is a next-generation social network tailored for book lovers, book reading clubs, and literary discussion gatherings.

### Core Strategic Mandate
KetabGap is designed from day one as **ONE unified product running on TWO target platforms**:
1. **Web Application**: Progressive Web App (PWA) with desktop & mobile browser responsiveness, offline asset caching, and in-app installation.
2. **Android Application**: Native Android APK/AAB compiled via **Capacitor**, sharing 100% of the React code, domain logic, state models, and backend connectors.

Both platforms share a single repository, continuous integration pipeline, and Firebase cloud backend.

---

## 2. High-Level Architectural Diagram

```
+-----------------------------------------------------------------------------------+
|                                 KETABGAP CLIENT                                    |
|                                                                                   |
|  +-------------------------------------+   +------------------------------------+ |
|  |             Web / PWA               |   |          Android (Capacitor)       | |
|  |  (Vite + React 19 + PWA SW)        |   |    (Capacitor Bridge + Native SDK) | |
|  +------------------+------------------+   +------------------+-----------------+ |
|                     |                                         |                   |
|                     +--------------------+--------------------+                   |
|                                          |                                        |
|                     +--------------------v--------------------+                   |
|                     |       Platform Abstraction Layer        |                   |
|                     |        (src/core/platform/*)            |                   |
|                     | - Storage: Web LocalStorage / Cap Preferences              |
|                     | - Push: Web Push Service Worker / Cap FCM                   |
|                     | - Auth: Web Popup / Capacitor Native Google Auth            |
|                     +--------------------+--------------------+                   |
|                                          |                                        |
|                     +--------------------v--------------------+                   |
|                     |          Domain & Service Layer         |                   |
|                     | - AuthService                           |                   |
|                     | - UserService                           |                   |
|                     | - BookCatalogService                    |                   |
|                     | - TopicService                          |                   |
|                     | - RoomService (Join vs. Follow Logic)   |                   |
|                     | - NotificationService                   |                   |
|                     +--------------------+--------------------+                   |
|                                          |                                        |
|                     +--------------------v--------------------+                   |
|                     |          UI & Presentation Layer        |                   |
|                     | - Ionic Framework UI Primitives         |                   |
|                     | - Tailwind CSS v4 (Logical RTL Rules)   |                   |
|                     | - Persian/Jalali Localization Utilities |                   |
|                     +--------------------+--------------------+                   |
+------------------------------------------|----------------------------------------+
                                           | HTTPS / WSS / gRPC
+------------------------------------------v----------------------------------------+
|                                FIREBASE BACKEND                                    |
|                                                                                   |
|  +----------------------+ +-----------------------+ +--------------------------+  |
|  |    Firebase Auth     | |    Cloud Firestore    | |     Firebase Storage     |  |
|  | - Google Sign-In     | | - Users & PII Split   | | - User Profile Avatars   |  |
|  | - Email / Password   | | - Books & Topics      | | - Book Cover Art         |  |
|  | - Phone (OTP ready)  | | - Rooms & Schedules   | | - Room Banner Images     |  |
|  +----------------------+ | - RoomMembers (Live)  | +--------------------------+  |
|                           | - RoomFollows (Alert) |                               |
|                           | - In-App Notifications|                               |
|                           +-----------------------+                               |
|                                      |                                            |
|                           +----------v------------+                               |
|                           |    Cloud Messaging    |                               |
|                           | (FCM Web & Android)   |                               |
|                           +-----------------------+                               |
+-----------------------------------------------------------------------------------+
```

---

## 3. Technology Stack & Decision Matrix

| Dimension | Selection | Strategic Rationale |
| :--- | :--- | :--- |
| **Frontend Framework** | React 19 + TypeScript | Industry standard, robust concurrent features, maximum code reusability across web and native. |
| **Build & Bundler** | Vite 6/8 | Sub-second cold starts, fast ESM module resolution, seamless PWA plugin integration. |
| **Mobile Integration** | Capacitor v7 | Direct native Android shell that renders the standard web distribution without needing React Native rewrites. Native plugins for FCM, device storage, keyboard, and status bar. |
| **UI Primitives** | Ionic Framework (`@ionic/react`) | Native mobile gestures (swipe-to-back, pull-to-refresh, modal sheets, tab transitions) and hardware-aware layout handling across Android and iOS. |
| **Styling** | Tailwind CSS v4 | Rapid, consistent styling with native support for CSS logical properties (`start`, `end`, `ms`, `me`) critical for Persian RTL. |
| **Database** | Cloud Firestore | Highly scalable NoSQL document database, native offline sync, real-time snapshot listeners for live rooms. |
| **Authentication** | Firebase Authentication | Unified user management, JWT security rules enforcement, seamless Google OAuth and future OTP providers. |
| **File Storage** | Firebase Cloud Storage | Secure object storage for avatars, book covers, and room artwork with access rules tied to Auth UID. |
| **Push Notifications** | Firebase Cloud Messaging (FCM) | Cross-platform push delivery to both native Android apps (via Capacitor Push) and web browsers (via Web Push Service Worker). |

---

## 4. Platform Abstraction Layer (One Codebase, Two Targets)

To prevent platform-specific code from polluting domain services or UI components, all hardware and browser-specific APIs are isolated behind **Platform Adapters** (`src/core/platform/`):

```
src/core/platform/
├── PlatformDetector.ts      # Determines runtime (web, pwa, android, ios)
├── StorageAdapter.ts        # Unified storage (Capacitor Preferences on native, localStorage on web)
├── PushNotificationAdapter.ts # Unified push registration (Capacitor FCM on native, Web Push on PWA)
├── ShareAdapter.ts          # Native share sheet on Android, Web Share API on modern browsers
└── NetworkAdapter.ts        # Network connectivity observer (online/offline state)
```

### Invariant:
UI components and domain services must **NEVER** import `@capacitor/*` plugins directly. They must always consume `PlatformAdapter` or specialized service hooks.

---

## 5. Authentication Architecture & Security

### 5.1 Providers
1. **Google Sign-In:**
   - **Web/PWA:** Firebase SDK `signInWithPopup(auth, googleProvider)`.
   - **Android:** Capacitor Google Auth plugin fallback seamlessly resolving to Firebase `signInWithCredential`.
2. **Email & Password:**
   - Standard registration with email verification enforcement.
3. **Phone Authentication (OTP):**
   - Architectural placeholders ready for regional SMS gateways and Firebase Phone Auth.

### 5.2 PII Protection (Split Collection Pattern)
In strict accordance with zero-trust database principles:
- **Public Profile (`users/{userId}`):** Contains non-sensitive profile info (`displayName`, `username`, `bio`, `photoURL`, `status`, `createdAt`, `preferences`). Read access is available to authenticated users.
- **Private Profile (`users/{userId}/private/account`):** Contains Personally Identifiable Information (`email`, `phoneNumber`, `fcmTokens`, `billingOrAdminRoles`). Read and write access is restricted strictly to `request.auth.uid == userId`.

---

## 6. Room Architecture: Joining vs. Following

A fundamental product distinction in KetabGap is the difference between **Following a room** and **Joining a room**:

```
+---------------------------------------------------------------------------------+
|                               ROOM LIFECYCLE                                    |
|                                                                                 |
|       [SCHEDULED] ---------------> [LIVE] ---------------> [ENDED / ARCHIVED]   |
|            |                         |                                          |
|            | Users follow            | Users join / speak                       |
|            v                         v                                          |
|      RoomFollows                RoomMembers                                     |
|    - Notification alerts      - Realtime active presence                        |
|    - Schedule tracking        - Mic/Chat permissions                            |
|    - No active room slot      - Session presence heartbeats                     |
+---------------------------------------------------------------------------------+
```

### 6.1 RoomFollows (`room_follows/{userId}_{roomId}`)
- **Purpose:** Users who want to be notified when a room starts, when its schedule changes, or when post-gathering summaries are published.
- **Characteristics:** Lightweight, asynchronous, does not imply that the user is currently present in the room session.
- **Notification Trigger:** Generates FCM push notifications and in-app alerts upon room state changes.

### 6.2 RoomMembers (`rooms/{roomId}/members/{userId}`)
- **Purpose:** Users who have entered the room during a session (or pre-registered as confirmed participants).
- **Roles:**
  - `host`: Room creator, full moderation permissions, audio broadcast host.
  - `moderator`: Co-host with mute and admission powers.
  - `speaker`: Participant with granted speaking permissions.
  - `listener`: Passive listener in the audience.
- **Lifecycle:** Realtime membership document is created upon entry and marked with `leftAt` upon exit.

---

## 7. Books & External Catalog Architecture

The `Book` model is designed to support both internal crowdsourced entries and future integrations with external bibliographical APIs:
- **External Providers Supported:**
  - `google_books`: Google Books API
  - `open_library`: Open Library REST API
  - `ketab_ir` / `nli_ir`: National Library of Iran / Ketab.ir scraper/API adapter
  - `manual`: Direct user submission
- **Book Identification:** Supports both `isbn10` and `isbn13`, with canonical normalization.
- **Snapshot Pattern:** Rooms store a lightweight `bookSnapshot` (`title`, `authors`, `coverImage`) directly inside the `Room` document to eliminate redundant N+1 read lookups during feed browsing.

---

## 8. Notifications Architecture

KetabGap implements a unified dual-channel notification pipeline:
1. **In-App Realtime Notification Center:**
   - Stored in `users/{userId}/notifications/{notificationId}`.
   - Listened to via Firestore realtime snapshots for immediate bell-icon badge updates.
2. **Background Push Notifications:**
   - Handled by Firebase Cloud Messaging (FCM).
   - Devices register FCM registration tokens in `users/{userId}/private/account/tokens/{tokenId}`.
   - On Android: Delivered via native system notification bar.
   - On Web/PWA: Handled by Service Worker (`firebase-messaging-sw.js`).

---

## 9. Persian Language & RTL Architecture

Supporting Persian (Farsi) from the foundational level is non-negotiable:
1. **HTML & Document Root:** `<html lang="fa" dir="rtl">` with dynamic direction toggle support if English/LTR is selected.
2. **Typography:** Primary font stack configured with **Vazirmatn** (open-source Persian web font), with fallbacks to system Persian fonts (`Tahoma`, `Segoe UI`).
3. **CSS Logical Properties:**
   - No directional hardcoding (no `margin-left`, `padding-right`, `left`, `right`).
   - Use Tailwind logical classes: `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`.
4. **Dates & Numbers:**
   - Persian Solar Hijri (Jalali) date formatting utilities via `Intl.DateTimeFormat('fa-IR')` or lightweight adapter.
   - Persian numeral converters for numbers (e.g. `۱۲۳۴۵۶۷۸۹۰`).

---

## 10. Performance, Caching & Scalability

1. **Denormalization for Low-Cost Reads:**
   - Frequently displayed summary values (such as `memberCount`, `followerCount`, `bookSnapshot`, `creatorSnapshot`) are denormalized inside the `Room` document.
   - Minimizes billable read operations and accelerates feed rendering.
2. **Composite Indexes:**
   - Scheduled rooms query: `where("status", "==", "scheduled").orderBy("scheduledStartTime", "asc")`
   - Active rooms query: `where("status", "==", "live").orderBy("createdAt", "desc")`
   - Topic rooms query: `where("topicIds", "array-contains", topicId).where("status", "in", ["live", "scheduled"])`
3. **Offline Sync & PWA Precaching:**
   - Firestore offline persistence enabled (`persistentLocalCache` or default indexedDB cache).
   - Vite PWA Workbox precaching for static code assets, fonts, and brand assets.

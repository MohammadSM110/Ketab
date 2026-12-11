# KetabGap (کتاب‌گپ) — Comprehensive Product & Technical Audit

**Role:** Senior Product Manager  
**Scope:** End-to-end review of user flows, feature completeness, UI/design consistency, database & Firebase security, Android (Capacitor) readiness, and responsive web architecture.

---

## 1. Executive Summary

**KetabGap** has a strong foundation: a distinctive literary identity, native Persian RTL ergonomics, an authoritative real-time audio room engine (`AudioRoomManager` + WebRTC/LiveKit + WebSockets), a verified 20-book catalog with local cover assets, and a cross-platform notification system.

However, from a **complete product perspective**, several core user journeys are disconnected across screens, state persistence is fragmented between in-memory stores, `localStorage`, and Firestore, and legacy pages (`TopicsPage`, `BooksPage`) diverge visually and functionally from the newer `ExplorePage` and `HomePage`. Completing the product requires unifying these disconnected flows and tightening data/security contracts before adding any net-new features.

---

## 2. Main User Flows & Disconnected Journeys

### 2.1 Bottom Dock Navigation Inconsistencies (Broken Flow)
The floating `BottomTabBar` (`src/components/ui/BottomTabBar.tsx`) behaves differently depending on which screen the user is currently viewing:
- **In `useHomeFeed.ts` (`HomePage`):** Clicking `explore`, `saved`, or `profile` uses `window.location.href = '...'` (lines 188–194), forcing a **full browser page reload** that wipes all in-memory state (created rooms, bookmarks, follows, likes).
- **In `ExplorePage.tsx` & `BookDetailsPage.tsx` & `TopicDetailsPage.tsx`:** Clicking the **Saved (`ذخیره‌ها`)** tab does **not** navigate to `/rooms`; instead it only triggers a toast (`نمایش نشست‌های نشان‌شده`) and leaves the user on the current screen.
- **In `TopicDetailsPage.tsx` (`line 316`) & `BottomTabBar.tsx` default handler (`line 41`):** Clicking **Create Room (`+`)** navigates to `/?create=true` or `/`, but `HomePage.tsx` never reads `?create=true` from URL query parameters—so the Create Room modal never opens.

### 2.2 Saved / Bookmarked Items Flow (`ذخیره‌ها`)
- Users can bookmark rooms on `HomePage` (`RoomService.toggleBookmarkRoom`) and bookmark books on `BookDetailsPage` (`local component state only`), and follow rooms (`isFollowed`).
- However, the **Saved (`ذخیره‌ها`)** tab routes to `/rooms` (`RoomsPage.tsx`), which defaults to showing **all** rooms and only has a filter for `followed` (`دنبال‌شده‌های من`), with **no tab or view for Bookmarked Rooms (`isBookmarked`) or Bookmarked Books**.
- On `BookDetailsPage.tsx` (line 36), `isBookmarked` is stored only in `useState(false)` and is lost immediately when navigating away.
- On `ExplorePage.tsx` (lines 652–653), `BookDetailsPage.tsx` (lines 416–417), and `TopicDetailsPage.tsx` (lines 330–331), `RoomDetailsModal` is passed no-op callbacks (`onToggleBookmark={() => {}}`, `onToggleLike={() => {}}`), making those buttons unresponsive outside `HomePage`.

### 2.3 Room Creation & Lifecycle Disconnects
- **Lost State on Live Room Creation:** When a user creates a `live` room on `HomePage`, `useHomeFeed.ts` (line 179) executes `window.location.href = '/room/' + created.id`. Because `RoomService.createRoom` stores the new room in `memoryRooms` (RAM) and fires an un-awaited `fetch('/api/rooms')`, the hard reload wipes `memoryRooms` and often races with the POST request.
- **Scheduled Rooms Click Behavior in `/rooms`:** On `RoomsPage.tsx` (line 215 & 264), clicking a **scheduled** room or its "مشاهده جزئیات" button navigates directly to `/room/:roomId` (the live audio stage) instead of opening `RoomDetailsModal`, whereas `HomePage` and `ExplorePage` open `RoomDetailsModal` for scheduled rooms.
- **Hardcoded User IDs in Follow Actions:** `useHomeFeed.ts` passes `'user-current'` (line 105), while `ExplorePage.tsx`, `BookDetailsPage.tsx`, and `TopicDetailsPage.tsx` pass `'current_user'` to `RoomService.toggleFollowRoom(roomId, userId)` instead of the actual `currentUser.id` / `user.id`.

### 2.4 Duplicate & Legacy Discovery Routes
- `/books` (`BooksPage.tsx`) derives books from `MOCK_ROOMS` rather than `BookService.VERIFIED_BOOK_CATALOG`, and clicking a book card navigates to `/?topic=...` instead of `/book/:bookId`.
- `/topics` (`TopicsPage.tsx`) hardcodes 5 static topics with static room counts (`۱۴ اتاق`) and does not use `TopicService`.

---

## 3. UI, Design System & Responsive Consistency

### 3.1 Color Palette Drift (Legacy Navy/Gold vs. Authoritative Plum/Peach)
- The primary screens (`HomePage`, `ExplorePage`, `ProfilePage`, `LoginPage`, `BookDetailsPage`, `TopicDetailsPage`, `RoomsPage`) use the **Plum & Peach** palette (`#F8F4EC` background, `#594052` primary, `#E9A477` accent, `#302632` dark card).
- Legacy screens (`TopicsPage.tsx`, `BooksPage.tsx`, and parts of `BrandHeader` / `AGENTS.md` section 5.2) still use the older **Ink Navy & Matte Gold** palette (`#26364A`, `#C1A46B`, `#1B2735`). This creates a jarring visual shift when navigating to `/books` or `/topics`.

### 3.2 Desktop & Tablet Responsive Layout
- While `LiveRoomPage.tsx` implements a multi-column desktop layout (`md:` / `lg:`), main browsing screens are locked to narrow mobile containers even on desktop viewports:
  - `HomePage.tsx` and `ProfilePage.tsx`: `max-w-md mx-auto` (448px)
  - `ExplorePage.tsx`, `RoomsPage.tsx`, `BookDetailsPage.tsx`, `TopicDetailsPage.tsx`: `max-w-lg mx-auto` (512px)
- On tablet and desktop screens, 70%+ of the viewport is empty background, and the `BottomTabBar` remains a mobile bottom bar (`max-w-md`) rather than adapting cleanly.

### 3.3 RTL & Logical Properties Compliance
- Most components follow RTL (`dir="rtl"`), Persian numerals, and Vazirmatn/Estedad typography well.
- A few physical directional classes remain in decorative or absolute elements (`right-0`, `left-0` in `BookDetailsPage.tsx` spine highlight and `ProfilePage.tsx` avatar badge) and back-arrow icons (`ArrowLeft` in `TopicsPage`/`BooksPage` vs `ArrowRight` in `ProfilePage`/`BookDetailsPage`).

---

## 4. Database Structure & Firebase Security Audit

### 4.1 Schema vs. Security Rules Mismatches (`firestore.rules` vs. `AuthService` & `RoomService`)
1. **Timestamp Validation Blocks Client Writes (`CRITICAL`):**
   - `firestore.rules` enforces `incoming().createdAt == request.time` (lines 140, 182, 202, 212, 247, 266) and `incoming().updatedAt == request.time` (lines 145, 187).
   - However, `AuthService.ts` sets `createdAt: new Date().toISOString()` and `updatedAt: new Date().toISOString()` (strings) when writing to `/users/{userId}` (lines 168–169, 356–357, 520). In Firestore rules, comparing an ISO string against `request.time` (a Firestore `Timestamp`) **always evaluates to `false`**, causing permission-denied errors whenever a real Firebase project is connected.
2. **`RoomService.createRoom` Does Not Persist to Firestore:**
   - `RoomService.createRoom` (lines 199–227) only updates `memoryRooms` and posts to `/api/rooms` (in-memory Express state), never calling `setDoc(doc(db, 'rooms', ...))`.
3. **`RoomService.toggleFollowRoom` Missing `room_follows` Document Creation & Required Fields:**
   - `RoomService.toggleFollowRoom` (lines 116–119) calls `updateDoc(roomRef, { followerCount: increment(...) })` without updating `updatedAt` (which `firestore.rules` line 218 requires via `isValidRoom`), and never writes/deletes the corresponding `/room_follows/{followId}` document.
4. **Blueprint vs. Rules Drift:**
   - `firestore.rules` `isValidUser` allows `role` and `preferences`, and `isValidRoom` allows `creatorSnapshot`, `bookSnapshot`, and `topicIds`, which are missing from `firebase-blueprint.json` entity properties.
   - `UserNotificationPreferences` field names in `firebase-blueprint.json` (`roomStartAlerts`, `topicRoomAlerts`) differ from those used in `ProfilePage.tsx` (`notifyRoomStart`, `notifyFollowedTopics`, `notifyRoomUpdates`, `notifySpeakingRequests`).

---

## 5. Android (Capacitor) & Cross-Platform Readiness

1. **Hardcoded Relative `/api/*` and `/ws/audio` Endpoints (`CRITICAL FOR ANDROID`):**
   - In Capacitor Android (`capacitor.config.ts`), the app is served from local assets (`https://localhost`). All `fetch('/api/...')` calls in `RoomService`, `NotificationService`, and `LiveAudioService`, as well as the WebSocket connection to `/ws/audio`, resolve to `https://localhost/api/...` on the phone instead of a configurable backend origin (`VITE_API_BASE_URL` / `VITE_WS_URL`), causing all server-backed features (live rooms, notifications) to fail on a native Android build.
2. **Hardware Back Button & Status Bar Mismatch:**
   - `@capacitor/app` is installed, but there is no global Android hardware back-button listener (`App.addListener('backButton', ...)`) to close active modals (`RoomDetailsModal`, `CreateRoomModal`) or navigate back instead of exiting the app.
   - `capacitor.config.ts` sets `StatusBar.backgroundColor` to `#0f172a` (slate blue) instead of the KetabGap theme colors (`#F8F4EC` / `#211B24`).
3. **Google Sign-In on Android WebView:**
   - `AuthService.signInWithGoogle` uses Firebase Web `signInWithPopup` / `signInWithRedirect`, which is often blocked or unreliable inside Android WebViews without a native auth bridge or browser tab handoff.

---

## 6. Prioritized Product Completion Matrix

| Priority | Area | Issue | Impact |
| :--- | :--- | :--- | :--- |
| **P0 (Blocker)** | Navigation & State | Replace `window.location.href` in `useHomeFeed` with React Router `navigate()` so in-memory rooms/bookmarks survive tab switches | High — currently wipes user actions |
| **P0 (Blocker)** | Saved Flow (`ذخیره‌ها`) | Connect the Saved tab across all pages to a unified Saved/My Gatherings view (Followed Rooms, Bookmarked Rooms, Bookmarked Books) | High — broken tab in 3 screens |
| **P0 (Blocker)** | Firebase Security & Persistence | Fix `createdAt`/`updatedAt` (`serverTimestamp()` vs ISO strings) and sync `RoomService` / `BookService` bookmarks & follows to `localStorage` + Firestore | High — Firestore writes fail rules check |
| **P1 (Major)** | Room Flows & Identity | Pass real `user.id` / `currentUser.id` to follow/join calls; open `RoomDetailsModal` for scheduled rooms in `/rooms`; support `?create=true` or modal trigger from dock | Medium-High — broken scheduled room preview & follow attribution |
| **P1 (Major)** | UI & Route Consolidation | Align `/books` and `/topics` with `BookService`/`TopicService` and the Plum/Peach (`#594052`/`#E9A477`) palette | Medium — visual & data inconsistency |
| **P2 (Platform)** | Android & Responsive | Configure `VITE_API_BASE_URL` for Capacitor API/WS calls, add Android back-button handler, update `StatusBar` color, and widen desktop layouts | Medium — required before native Android/desktop polish |

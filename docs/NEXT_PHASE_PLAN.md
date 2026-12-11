# KetabGap (کتاب‌گپ) — Next Phase Completion Plan (Phase 10: Product Consolidation & Flow Integrity)

**Goal:** Complete and unify all existing features, fix broken navigation and state persistence flows, align database/security contracts, and ensure Web + Android consistency **before** introducing any new product features.

---

## Guiding Principles
1. **Zero Net-New Feature Creep:** Focus 100% on making every existing button, tab, modal, and database operation work reliably end-to-end.
2. **SPA Navigation Integrity:** Eliminate all full-page reloads (`window.location.href`) that destroy in-memory state.
3. **Unified Persistence:** Every user action (creating a room, following a room/topic, bookmarking a room/book, liking) must persist across page refreshes (`localStorage` + server/Firestore sync) and use the real authenticated/active user ID.

---

## Workstream 1: Navigation, Dock & User Flow Unification (P0)

### 1.1 Fix `BottomTabBar` & `useHomeFeed` Navigation
- **Replace `window.location.href`:** Refactor `useHomeFeed.ts` (`handleTabChange` and `handleCreateRoom`) to use React Router's `navigate()` instead of `window.location.href`.
- **Consistent Dock Actions Across All Pages:**
  - Clicking **خانه (`home`)** → `navigate('/')`
  - Clicking **کاوش (`explore`)** → `navigate('/explore')`
  - Clicking **ساخت اتاق (`create`)** → Opens `CreateRoomModal` directly on any page (or navigates to `/?create=true` with `HomePage` automatically opening `CreateRoomModal` when `?create=true` is present).
  - Clicking **ذخیره‌ها (`saved`)** → `navigate('/rooms')` consistently from `HomePage`, `ExplorePage`, `BookDetailsPage`, `TopicDetailsPage`, and `ProfilePage`.
  - Clicking **پروفایل (`profile`)** → `navigate('/profile')`

### 1.2 Complete the Saved / My Gatherings Experience (`/rooms`)
- Upgrade `RoomsPage.tsx` (the destination of the `ذخیره‌ها` tab) so users can access everything they have saved or followed:
  - **Followed Gatherings (`دنبال‌شده‌ها`):** Rooms the user follows for start alerts.
  - **Bookmarked Gatherings (`نشان‌شده‌ها`):** Rooms bookmarked via the bookmark icon (`isBookmarked`).
  - **Bookmarked Books (`کتاب‌های نشان‌شده`):** Books bookmarked on `BookDetailsPage`.
  - **All / Live / Scheduled Tabs:** Keep quick filtering while ensuring clicking a **scheduled** room opens `RoomDetailsModal` (with working follow/bookmark/like actions) rather than jumping straight into the live audio stage.

### 1.3 Wire Missing Modal Callbacks & Real User IDs
- Connect `onToggleBookmark` and `onToggleLike` inside `RoomDetailsModal` on `ExplorePage`, `BookDetailsPage`, `TopicDetailsPage`, and `RoomsPage`.
- Replace hardcoded `'user-current'` and `'current_user'` strings in `useHomeFeed`, `ExplorePage`, `BookDetailsPage`, and `TopicDetailsPage` with `currentUser.id`.

---

## Workstream 2: State Persistence, Database Schema & Firestore Rules Alignment (P0)

### 2.1 LocalStorage & Server Sync for Rooms, Bookmarks, and Follows
- Persist `memoryRooms` (newly created rooms), `followedRoomsStore`, `bookmarkedRoomsStore`, `likedRoomsStore`, and `bookmarkedBooksStore` to `localStorage` so user-created rooms and saved items survive page refreshes even when offline or in standby mode.
- Await `/api/rooms` registration in `RoomService.createRoom` before navigating to `/room/:roomId` so the WebSocket session is guaranteed to exist on arrival.

### 2.2 Fix Firestore Security Rules & Timestamp Compatibility
- Align `firestore.rules`, `firebase-blueprint.json`, and service payloads (`AuthService`, `RoomService`, `NotificationService`):
  - Update `firestore.rules` timestamp checks or service writes so `createdAt` and `updatedAt` validate cleanly whether using ISO-8601 strings or Firestore `request.time`.
  - Synchronize `UserNotificationPreferences` field names between `firebase-blueprint.json` and `ProfilePage.tsx` (`notifyRoomStart`, `notifyFollowedTopics`, `notifyRoomUpdates`, `notifySpeakingRequests`, `pushEnabled`, `inAppAlerts`).
  - Ensure `RoomService.createRoom` and `RoomService.toggleFollowRoom` write valid documents to `/rooms/{roomId}` and `/room_follows/{followId}` when Firebase is configured.

---

## Workstream 3: UI Consistency & Legacy Route Consolidation (P1)

### 3.1 Unify Palette & Data Sources on `/books` and `/topics`
- Refactor `BooksPage.tsx` (`/books`) to use `BookService.getBooks()` (`VERIFIED_BOOK_CATALOG`), navigate to `/book/:bookId` on click, and apply the authoritative Plum/Peach (`#594052` / `#E9A477` / `#F8F4EC` / `#302632`) design tokens.
- Refactor `TopicsPage.tsx` (`/topics`) to use `TopicService.getTopics()` with real room/follower counts, follow toggles, and the authoritative Plum/Peach palette.
- Standardize directional back-arrow icons (`ArrowRight` in RTL headers) and logical properties (`start-*`, `end-*`).

### 3.2 Responsive Tablet & Desktop Ergonomics
- Expand main container widths on tablet/desktop (`max-w-md md:max-w-2xl lg:max-w-4xl`) with responsive 2-column room/book grids on `HomePage`, `ExplorePage`, and `RoomsPage` so desktop users get a balanced editorial layout instead of a narrow mobile column.

---

## Workstream 4: Android (Capacitor) & Platform Hardening (P2)

1. **Configurable API & WebSocket Base URL:** Centralize `apiBaseUrl` and `wsBaseUrl` in `src/core/config/app.config.ts` so native Android builds can target a remote server while Web dev/prod continues using relative `/api` and `/ws/audio`.
2. **Android Back Button & Status Bar:** Register `@capacitor/app` back-button handling to pop history or close open modals, and update `capacitor.config.ts` `StatusBar` colors to match KetabGap's theme.

---

## Recommended Execution Order & Approval Gate

1. **Step 1 (Workstream 1 & 2.1):** Fix all SPA navigation (`BottomTabBar`, `useHomeFeed`), persistent `localStorage`/server state for rooms/bookmarks/follows, real user IDs, and complete the Saved (`ذخیره‌ها`) view.
2. **Step 2 (Workstream 2.2):** Align `firestore.rules` and `firebase-blueprint.json` with `AuthService`, `RoomService`, and `NotificationService`.
3. **Step 3 (Workstream 3 & 4):** Unify `/books` and `/topics` UI/data, enhance responsive desktop grids, and add Capacitor API base URL + hardware back-button support.

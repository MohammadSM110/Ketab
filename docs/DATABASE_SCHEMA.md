# KetabGap - Cloud Firestore Database Schema Specification

## 1. Overview & Data Hierarchy

KetabGap uses Cloud Firestore as its primary operational datastore. The schema is organized to balance real-time sync performance, query costs, zero-trust security rules, and clean separation between public social data and private user data (PII).

### Root Collections Map
```
Firestore Root
│
├── /users/{userId}                         # Public user profile
│   └── /private/account                    # PII subcollection (Strict owner-only)
│   └── /notifications/{notificationId}     # In-app notifications
│
├── /books/{bookId}                         # Book catalog (crowdsourced + API enriched)
│
├── /topics/{topicId}                       # Curated and user-created discussion topics
│
├── /user_topics/{userTopicId}              # Join table: User follows Topic (ID: ${userId}_${topicId})
│
├── /rooms/{roomId}                         # Book gathering rooms
│   └── /members/{userId}                   # Active room participants & roles (Host, Speaker, Listener)
│
├── /room_follows/{followId}                # Join table: User follows Room (ID: ${userId}_${roomId})
│                                           # (Distinct from membership)
│
└── /user_follows/{followId}                # FUTURE COMPATIBILITY: User-to-user follow graph
                                            # (ID: ${followerId}_${targetUserId})
```

---

## 2. Collection & Document Specifications

### 2.1 Collection: `users`
- **Document Path:** `/users/{userId}` (where `userId` == Firebase Auth `uid`)
- **Purpose:** Public profile data visible to other authenticated community members.

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | 1-128 chars | User UID (matches Auth UID) |
| `displayName` | `string` | 2-50 chars | Full name or nickname displayed in rooms |
| `username` | `string` | 3-30 chars, `^[a-z0-9_.]+$` | Unique username handle |
| `bio` | `string` | 0-500 chars | User biography / favorite genres |
| `photoURL` | `string \| null` | valid URI or null | Profile avatar URL (Storage or Google) |
| `status` | `string` | `'active' \| 'suspended' \| 'deactivated'` | Account moderation status |
| `preferences` | `map` | valid map | App preferences (e.g. `{ language: 'fa', rtl: true, theme: 'light' }`) |
| `createdAt` | `timestamp` | Server timestamp | Registration date |
| `updatedAt` | `timestamp` | Server timestamp | Last profile update date |

#### Subcollection: `users/{userId}/private/account`
- **Document Path:** `/users/{userId}/private/account`
- **Purpose:** Isolates sensitive PII from public reads.

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `email` | `string \| null` | valid email | Private email address |
| `phoneNumber` | `string \| null` | valid phone or null | Optional phone number for SMS OTP |
| `fcmTokens` | `array of strings` | max 10 tokens | Push notification registration tokens |
| `emailVerified` | `boolean` | boolean | Verified email flag from Auth |
| `systemRole` | `string` | `'user' \| 'moderator' \| 'admin'` | System authorization role |
| `updatedAt` | `timestamp` | Server timestamp | Token or setting update timestamp |

---

### 2.2 Collection: `books`
- **Document Path:** `/books/{bookId}`
- **Purpose:** Centralized catalog of books for discussions and gatherings.

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | 1-128 chars | Unique book identifier (UUID or normalized slug) |
| `title` | `string` | 1-200 chars | Book title (e.g., "بوف کور") |
| `authors` | `array of strings` | 1-20 items | List of author names (e.g., ["صادق هدایت"]) |
| `publisher` | `string` | 0-100 chars | Publisher name (e.g., "انتشارات امیرکبیر") |
| `coverImage` | `string \| null` | valid URI or null | High-resolution cover art |
| `isbn10` | `string \| null` | 10 chars or null | Normalized ISBN-10 |
| `isbn13` | `string \| null` | 13 chars or null | Normalized ISBN-13 |
| `description` | `string` | 0-5000 chars | Book synopsis or blurb |
| `publicationYear` | `number \| null` | 4 digits or null | Publication year (Solar Hijri or Gregorian) |
| `pageCount` | `number \| null` | > 0 or null | Total page count |
| `language` | `string` | 2-10 chars | Original / edition language ('fa', 'en', etc.) |
| `externalSource` | `map \| null` | map | Provider reference `{ provider: 'google_books', externalId: '...' }` |
| `topicIds` | `array of strings` | max 10 topic IDs | Associated genre or theme topics |
| `createdAt` | `timestamp` | Server timestamp | Catalog entry creation |
| `updatedAt` | `timestamp` | Server timestamp | Last catalog update |

---

### 2.3 Collection: `topics`
- **Document Path:** `/topics/{topicId}`
- **Purpose:** Curated literary themes and categories (e.g., فلسفه، داستان کوتاه، شعر کهن، رمان علمی-تخیلی).

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | 1-64 chars, slug format | Unique topic identifier (e.g. `persian-poetry`) |
| `name` | `string` | 2-50 chars | Display name in Persian (e.g. "شعر کهن فارسی") |
| `slug` | `string` | 2-50 chars | URL-safe slug |
| `description` | `string` | 0-500 chars | Short overview of the topic |
| `coverImage` | `string \| null` | valid URI or null | Category artwork |
| `category` | `string` | 2-30 chars | High-level grouping (`'fiction'`, `'philosophy'`, etc.) |
| `followerCount` | `number` | >= 0 | Total number of users following this topic |
| `roomCount` | `number` | >= 0 | Total rooms organized under this topic |
| `createdAt` | `timestamp` | Server timestamp | Topic creation date |

---

### 2.4 Collection: `user_topics`
- **Document Path:** `/user_topics/{userId}_{topicId}`
- **Purpose:** Relational join document tracking topic subscriptions.

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | `${userId}_${topicId}` | Deterministic composite ID to prevent duplicates |
| `userId` | `string` | UID | Subscribing user |
| `topicId` | `string` | Topic ID | Target topic |
| `createdAt` | `timestamp` | Server timestamp | Date followed |

---

### 2.5 Collection: `rooms`
- **Document Path:** `/rooms/{roomId}`
- **Purpose:** The core entity of KetabGap — literary gathering sessions centered on books.

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | 1-128 chars | Unique room ID |
| `creatorId` | `string` | UID | Host / creator user ID |
| `creatorSnapshot` | `map` | `{ displayName, username, photoURL }` | Denormalized host info for fast feed render |
| `bookId` | `string` | Book ID | Associated book reference |
| `bookSnapshot` | `map` | `{ title, authors, coverImage }` | Denormalized book details for quick display |
| `topicIds` | `array of strings` | max 5 topic IDs | Topics discussed in this room |
| `title` | `string` | 3-120 chars | Title of gathering (e.g., "هم‌خوانی فصل دوم بوف کور") |
| `description` | `string` | 0-1000 chars | Agenda, questions, guidelines for attendees |
| `scheduledStartTime` | `timestamp` | Server/ISO timestamp | When the room is planned to begin |
| `actualStartTime` | `timestamp \| null` | timestamp or null | When host actually transitioned room to 'live' |
| `endTime` | `timestamp \| null` | timestamp or null | When the gathering concluded |
| `status` | `string` | `'scheduled' \| 'live' \| 'ended' \| 'cancelled'` | Room lifecycle state |
| `visibility` | `string` | `'public' \| 'unlisted' \| 'private'` | Discovery level |
| `memberCount` | `number` | >= 0 | Current number of active joined members |
| `followerCount` | `number` | >= 0 | Number of users following this room |
| `createdAt` | `timestamp` | Server timestamp | Room creation timestamp |
| `updatedAt` | `timestamp` | Server timestamp | Last room update |

---

### 2.6 Subcollection: `rooms/{roomId}/members/{userId}`
- **Document Path:** `/rooms/{roomId}/members/{userId}`
- **Purpose:** Tracks active participants inside a live or upcoming room.
- **Critical Distinction:** Joining is an active participation action. A user in `members` has entered the room space.

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | UID | Member's user ID |
| `roomId` | `string` | Room ID | Room reference |
| `userId` | `string` | UID | User reference |
| `userSnapshot` | `map` | `{ displayName, username, photoURL }` | Quick attendee list preview |
| `role` | `string` | `'host' \| 'moderator' \| 'speaker' \| 'listener'` | Participant privileges |
| `status` | `string` | `'active' \| 'muted' \| 'left' \| 'banned'` | Live participation state |
| `joinedAt` | `timestamp` | Server timestamp | Time of joining |
| `leftAt` | `timestamp \| null` | timestamp or null | Time when user exited the room |

---

### 2.7 Collection: `room_follows`
- **Document Path:** `/room_follows/{userId}_{roomId}`
- **Purpose:** Tracks users who follow a room to receive alerts without joining the active session.
- **Critical Distinction:** Independent of `room_members`. A user can follow a room days in advance without entering the room.

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | `${userId}_${roomId}` | Deterministic composite ID |
| `userId` | `string` | UID | Follower's user ID |
| `roomId` | `string` | Room ID | Followed room ID |
| `notificationPreferences`| `map` | `{ onStart: boolean, onScheduleChange: boolean }` | Alert filters |
| `createdAt` | `timestamp` | Server timestamp | Follow timestamp |

---

### 2.8 Subcollection: `users/{userId}/notifications`
- **Document Path:** `/users/{userId}/notifications/{notificationId}`
- **Purpose:** In-app notification center items for followed rooms, schedule changes, and community events.

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | UUID | Notification identifier |
| `recipientId` | `string` | UID | Target user ID (matches path `userId`) |
| `type` | `string` | `'room_scheduled' \| 'room_live' \| 'room_cancelled' \| 'topic_new_room' \| 'system'` | Event category |
| `targetType` | `string` | `'room' \| 'book' \| 'topic'` | Entity reference type |
| `targetId` | `string` | String ID | Entity reference ID |
| `title` | `string` | 1-100 chars | Notification header |
| `body` | `string` | 1-300 chars | Notification text body |
| `isRead` | `boolean` | boolean | Read / unread toggle |
| `createdAt` | `timestamp` | Server timestamp | Delivery timestamp |

---

### 2.9 Collection: `user_follows` (Future Architecture - Dormant in Phase 1)
- **Document Path:** `/user_follows/{followerId}_{targetUserId}`
- **Purpose:** Designed now for future social graph expansion. No follower counts or follow buttons will be shown in Phase 1 UI. When enabled later, zero schema migration is required.

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | `${followerId}_${targetUserId}` | Deterministic composite ID |
| `followerId` | `string` | UID | User who follows |
| `targetUserId` | `string` | UID | User being followed |
| `createdAt` | `timestamp` | Server timestamp | Follow timestamp |

---

## 3. Query Patterns & Composite Indexes Required

1. **Scheduled Gathering Timeline:**
   - Collection: `rooms`
   - Filter: `where("status", "==", "scheduled")`
   - Order: `orderBy("scheduledStartTime", "asc")`
   - Index: `status ASC, scheduledStartTime ASC`

2. **Live Gathering Feed:**
   - Collection: `rooms`
   - Filter: `where("status", "==", "live")`
   - Order: `orderBy("actualStartTime", "desc")`
   - Index: `status ASC, actualStartTime DESC`

3. **User Followed Rooms List:**
   - Collection: `room_follows`
   - Filter: `where("userId", "==", currentUid)`
   - Order: `orderBy("createdAt", "desc")`
   - Index: `userId ASC, createdAt DESC`

4. **User Followed Topics:**
   - Collection: `user_topics`
   - Filter: `where("userId", "==", currentUid)`
   - Order: `orderBy("createdAt", "desc")`

5. **Topic Rooms Filter:**
   - Collection: `rooms`
   - Filter: `where("topicIds", "array-contains", topicId).where("status", "in", ["scheduled", "live"])`
   - Index: `topicIds ARRAY_CONTAINS, status ASC, scheduledStartTime ASC`

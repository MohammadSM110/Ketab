# KetabGap - Project Folder Structure & Module Organization

## 1. Directory Tree Overview

The KetabGap repository is structured around clean domain-driven boundaries and strict separation of UI, business logic, platform abstraction, and backend data access.

```
ketabgap/
├── .env.example                     # Environment variables contract
├── AGENTS.md                        # AI & developer operational constitution
├── capacitor.config.ts              # Capacitor configuration for Android shell
├── firebase-blueprint.json          # Intermediate schema blueprint for Firestore
├── firestore.rules                  # ABAC Zero-Trust security rules
├── index.html                       # Web entry point (configured for RTL and PWA)
├── metadata.json                    # AI Studio applet metadata
├── package.json                     # Unified dependencies
├── tsconfig.json                    # Strict TypeScript configuration
├── vite.config.ts                   # Bundler configuration with PWA plugin
│
├── docs/                            # Architectural documentation
│   ├── ARCHITECTURE.md              # System design & cross-platform strategy
│   ├── DATABASE_SCHEMA.md           # Firestore collections, fields & indexes
│   ├── PROJECT_STRUCTURE.md         # Folder breakdown & conventions (this file)
│   └── ROADMAP.md                   # Multi-phase engineering roadmap
│
├── public/                          # Public static assets & PWA icons
│   ├── icons/                       # PWA icons (192x192, 512x512, maskable)
│   └── favicon.ico                  # Browser tab icon
│
└── src/                             # Shared source code (100% shared by Web & Android)
    ├── main.tsx                     # React root bootstrap & Ionic setup
    ├── App.tsx                      # Root shell & provider composition
    ├── index.css                    # Tailwind CSS v4 root & Persian fonts
    │
    ├── core/                        # Platform bridges & system primitives
    │   ├── config/                  # App constants, defaults, route constants
    │   └── platform/                # Platform abstraction layer
    │       ├── PlatformDetector.ts  # Runtime environment check (Web, PWA, Android)
    │       ├── StorageAdapter.ts    # Key-value store (Cap Preferences vs LocalStorage)
    │       ├── PushAdapter.ts       # Unified push notification provider
    │       ├── ShareAdapter.ts      # Native share sheet vs Web Share API
    │       └── NetworkAdapter.ts    # Online/offline state observer
    │
    ├── types/                       # Strictly typed domain models (zero dependencies)
    │   ├── user.ts                  # User & UserAccount PII models
    │   ├── book.ts                  # Book catalog & external provider models
    │   ├── topic.ts                 # Topic & UserTopic models
    │   ├── room.ts                  # Room, RoomMember & RoomFollow models
    │   ├── notification.ts          # In-app notification models
    │   └── common.ts                # Result, PaginatedResponse, Status enums
    │
    ├── services/                    # Data access & backend integration
    │   ├── firebase/
    │   │   ├── config.ts            # Firebase app initialization
    │   │   ├── errorHandler.ts      # Structured Firestore error interceptor
    │   │   └── client.ts            # Typed Firestore, Auth, Storage exports
    │   ├── auth.service.ts          # Sign-in, sign-up, sign-out, session handling
    │   ├── user.service.ts          # Profile reads, updates, username verification
    │   ├── book.service.ts          # Catalog search, details, external API bridge
    │   ├── topic.service.ts         # Topics listing, follow/unfollow topic
    │   ├── room.service.ts          # Room creation, status management
    │   ├── roomMember.service.ts    # Join, leave, role change (active presence)
    │   ├── roomFollow.service.ts    # Follow/unfollow room (schedule alerts)
    │   └── notification.service.ts  # Notification stream, mark as read
    │
    ├── contexts/                    # React Context providers
    │   ├── AuthContext.tsx          # Current user session state
    │   └── DirectionContext.tsx     # RTL / Persian locale state & toggling
    │
    ├── hooks/                       # Reusable React hooks
    │   ├── useAuth.ts               # Convenience auth consumer
    │   ├── useDirection.ts          # Direction & locale consumer
    │   ├── usePWAInstall.ts         # In-app PWA install trigger & iOS guide
    │   ├── useOnlineStatus.ts       # Reactive connectivity hook
    │   └── useRoomRealtime.ts       # Firestore realtime snapshot hook for rooms
    │
    ├── utils/                       # Pure utility functions
    │   ├── persian.ts               # Persian numbers, formatting, RTL helpers
    │   ├── date.ts                  # Jalali (Solar Hijri) date formatters
    │   └── validation.ts            # Username, bio, and string input sanitizers
    │
    ├── components/                  # Shared presentation & structural primitives
    │   ├── common/                  # Buttons, Inputs, Avatars, Badges, Loaders
    │   ├── layout/                  # Navigation bar, App shell, Safe area wrapper
    │   └── pwa/                     # PWAInstallButton, OfflineIndicator
    │
    └── modules/                     # Feature slices (to be implemented in Phase 2+)
        ├── auth/                    # Login, Register, Profile Onboarding views
        ├── books/                   # Book discovery, Book detail views
        ├── topics/                  # Topic exploration, Topic room feeds
        ├── rooms/                   # Live gathering room, Scheduled room cards
        ├── notifications/           # Notification tray & alerts list
        └── profile/                 # User personal profile & settings
```

---

## 2. Platform Isolation Strategy

### Web & PWA
- Served directly by Vite dev server and compiled to `dist/`.
- PWA manifest and service worker generated by `vite-plugin-pwa`.
- Install flow managed by `src/hooks/usePWAInstall.ts`.

### Android Native
- Built using Capacitor CLI:
  ```bash
  npm run build
  npx cap sync android
  npx cap open android
  ```
- The native Android WebView renders the static assets from `dist/`.
- Native hardware access (push notifications, status bar color, biometric storage) is routed via `@capacitor/*` plugins through `src/core/platform/`.

---

## 3. Code Standards & Architectural Rules

1. **Path Aliasing:** Use `@/*` pointing to project root for clean, refactor-safe imports.
2. **Single Responsibility:** Files must do one thing well. Services do not import React; components do not write raw Firestore queries.
3. **No Global State Sprawl:** Local state for component-specific UI; React Context for Auth and Locale; Firestore realtime listeners for live rooms.
4. **Logical Properties Only:** All CSS styling uses Tailwind logical utilities (`ms-*`, `me-*`, `start-*`, `end-*`) to ensure seamless RTL behavior.

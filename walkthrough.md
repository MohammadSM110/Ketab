# Security Summary

During the Android release-readiness audit of LibRoom (لایبروم), several authentication, authorization, and production-exposure vulnerabilities were identified across the backend API and client configuration and remediated before generating the final Android release build:

1. **Cryptographic Verification on Monetization & Operator/Admin Endpoints (`server.ts`, `src/services/monetization.service.ts`)**:
   - **Issue**: Previously, `extractCallerIdentity` accepted unverified `x-user-id`, `x-user-email`, query, and request-body fields (`operatorEmail`, `adminEmail`) to authorize operator review queues, audio review decisions, rate updates, settlement execution, settlement request reviews, and `/api/monetization/auth-role`.
   - **Fix**: Added `resolveVerifiedCallerIdentity(req)` and `verifyFirebaseIdTokenCached(idToken)` in `server.ts`, requiring either a valid signed admin session token (`x-admin-token` / Bearer) or a server-verified Firebase Auth ID token (`Authorization: Bearer <idToken>` validated via Firebase Identity Toolkit `accounts:lookup`). Updated `MonetizationService` (`getCallerAuthHeadersAsync`) to attach Firebase ID tokens and signed Phone OTP session tokens (`x-phone-token`) automatically. Unauthenticated or spoofed header/body requests now return `role: "user"` (on `/auth-role`) or `HTTP 401` on protected endpoints.

2. **Moderation Reports Access Control (`server.ts`)**:
   - **Issue**: `GET /api/moderation/reports` returned all submitted moderation reports publicly without authentication or role verification.
   - **Fix**: Enforced `requireAuthenticatedAdminSession` and `canModerateReports` permission check (`HTTP 401`/`403`).

3. **Wallet Top-Up & Settlement Request Protection (`server.ts`, `src/server/smsAuthManager.ts`, `src/services/auth.service.ts`)**:
   - **Issue**: `POST /api/monetization/wallet/topup` previously credited arbitrary user balances without caller authentication or payment gateway integration, and `GET /api/monetization/settlement-requests` returned all users' SHABA payout requests when `userId` was omitted or `'guest'`.
   - **Fix**: Issued HMAC-SHA256 signed session tokens (`phoneSessionToken`) upon Phone OTP verification; restricted `POST /api/monetization/wallet/topup` to cryptographically verified callers targeting only their own account and disabled non-admin wallet top-ups (`HTTP 503`) while `PAYMENT_GATEWAY_ENABLED !== 'true'`. Restricted `GET /api/monetization/settlement-requests` so unauthenticated callers receive an empty list and authenticated regular users see only their own requests.

4. **Notification Diagnostics, Test Endpoints & Public Sync Protection (`server.ts`)**:
   - **Issue**: `GET /api/notifications/tokens`, `audit-log`, `delivery-metrics`, `delivery-logs`, and `scheduled-jobs` lacked admin session enforcement, `/api/notifications/run-test-scenario` and `test-scenarios/run-all` were accessible in production, and `POST /api/users/public/sync` accepted unauthenticated `email` mutations into `AdminManager.syncExternalUser`.
   - **Fix**: Enforced `requireAuthenticatedAdminSession` on all notification token/audit/delivery/scheduler diagnostic endpoints, gated production notification test/trigger routes behind admin session verification, and stripped unverified `email` values during `/api/users/public/sync`.

5. **Production UI Gating of QA/Test Tools & Crash Recovery (`SignInFormCard.tsx`, `UserContext.tsx`, `NotificationsPage.tsx`, `App.tsx`, `app.config.ts`)**:
   - **Issue**: Quick test-account sign-in, `?user=` URL persona switching, and the notification simulator modal were visible in production builds, and the Capacitor Android native fallback API URL pointed to an outdated deployment URL.
   - **Fix**: Gated test login, `?user=`/sessionStorage persona switching, and the notification scenario simulator behind dev/explicit test flags; updated `DEFAULT_NATIVE_API_BASE_URL` to the active Cloud Run URL; and added a global localized `RootErrorBoundary` in `src/App.tsx`.

---

## PoC Verification

After restarting the Express + Vite server (`server.ts`), automated HTTP requests were executed against `http://127.0.0.1:3000` to verify that spoofed and unauthenticated requests are blocked:

| Endpoint | Attack / Probe Payload | Observed Response |
| :--- | :--- | :--- |
| `GET /api/monetization/auth-role` | Spoofed `x-user-email: Metalsut93@gmail.com` & `x-user-id: user_sara_ahmadi` | `HTTP 200` returning `{"userId":"guest","role":"user","canAccessOperatorReview":false,"canAccessAdminMonetization":false}` |
| `GET /api/monetization/admin/overview` | Spoofed `x-user-email: Metalsut93@gmail.com` & `x-user-id: user_sara_ahmadi` | `HTTP 401` (`احراز هویت امنیتی الزامی است.`) |
| `GET /api/monetization/operator/queue` | Spoofed `x-user-id: user_ali_rezaei` | `HTTP 401` (`احراز هویت امنیتی الزامی است.`) |
| `POST /api/monetization/admin/rates` | Spoofed `x-user-email: Metalsut93@gmail.com` | `HTTP 401` (`احراز هویت امنیتی الزامی است.`) |
| `GET /api/moderation/reports` | Unauthenticated request | `HTTP 401` (`requireLogin: true`) |
| `POST /api/monetization/wallet/topup` | Unauthenticated top-up for `user_sara_ahmadi` (`5,000,000` Toman) | `HTTP 401` (`برای افزایش موجودی کیف پول احراز هویت معتبر الزامی است.`) |
| `GET /api/notifications/audit-log` | Unauthenticated request | `HTTP 401` (`requireLogin: true`) |
| `GET /api/notifications/tokens` | Unauthenticated request | `HTTP 401` (`requireLogin: true`) |
| `GET /api/monetization/settlement-requests` | Unauthenticated request without `userId` | `HTTP 200` returning `{"requests":[]}` (no cross-user SHABA exposure) |

Build, type-check (`tsc --noEmit`), scheduled notification unit tests (4/4 passing), and Capacitor Android synchronization (`npm run build:android:release`) all completed with zero errors.

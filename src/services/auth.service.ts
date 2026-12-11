/**
 * KetabGap - Comprehensive Authentication & User Profile Service
 * Cross-platform authentication for Web, PWA, and Android (Capacitor).
 * Supports Firebase Auth (Email/Password, Google OAuth), Password Reset,
 * Email Verification, User Profile Management, and Standby Demo Persistence.
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  deleteUser,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithCredential,
  getRedirectResult,
  onAuthStateChanged as fbOnAuthStateChanged,
  User as FirebaseUser,
  updateProfile as fbUpdateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, ensureFirestoreReachable, withFirestoreTimeout } from './firebase/client';
import { handleFirestoreError, OperationType } from './firebase/errorHandler';
import { appConfig, resolveApiUrl } from '../core/config/app.config';
import {
  DEFAULT_PREDEFINED_AVATAR,
  isPredefinedAvatarUrl,
  sanitizeAvatarSelection,
} from '../core/config/avatars';
import { User, UserPrivateAccount } from '../types/user';
import { logger } from '../core/logger/logger';
import { PlatformDetector } from '../core/platform/PlatformDetector';
import { GoogleAuthAdapter } from '../core/platform/GoogleAuthAdapter';
import { PublicProfileService } from './publicProfile.service';

// Local storage key for persistent session when offline or in standby mode
const LOCAL_AUTH_STORAGE_KEY = 'ketabgap_auth_session';
const LOCAL_PROFILES_STORAGE_KEY = 'ketabgap_user_profiles';

export interface AuthValidationResult {
  isValid: boolean;
  error?: string;
}

export interface RegisterParams {
  email: string;
  password: string;
  confirmPassword?: string;
  displayName: string;
  username?: string;
}

export interface LoginParams {
  email: string;
  password: string;
}

export interface UpdateProfileParams {
  displayName?: string;
  username?: string;
  bio?: string;
  city?: string;
  photoURL?: string | null;
  readingInterests?: string[];
  hasCompletedOnboarding?: boolean;
}

export class AuthService {
  /**
   * Validate Email Format
   */
  public static validateEmail(email: string): AuthValidationResult {
    const trimmed = email.trim();
    if (!trimmed) {
      return { isValid: false, error: 'لطفاً آدرس ایمیل خود را وارد کنید.' };
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      return { isValid: false, error: 'فرمت آدرس ایمیل وارد شده معتبر نیست.' };
    }
    return { isValid: true };
  }

  /**
   * Validate Password Requirements (min 8 chars, mixed strength)
   */
  public static validatePassword(password: string): AuthValidationResult {
    if (!password) {
      return { isValid: false, error: 'لطفاً رمز عبور را وارد کنید.' };
    }
    if (password.length < 8) {
      return { isValid: false, error: 'رمز عبور باید حداقل ۸ کاراکتر باشد.' };
    }
    const hasNumberOrSymbol = /[\d!@#$%^&*()_+=\-[\]{};':"\\|,.<>/?]/.test(password);
    if (!hasNumberOrSymbol) {
      return { isValid: false, error: 'رمز عبور باید شامل حداقل یک عدد یا علامت ویژه باشد.' };
    }
    return { isValid: true };
  }

  /**
   * Validate Display Name & Username
   */
  public static validateNameAndUsername(displayName: string, username?: string): AuthValidationResult {
    if (!displayName || displayName.trim().length < 2) {
      return { isValid: false, error: 'نام نمایشی باید حداقل ۲ کاراکتر باشد.' };
    }
    if (username) {
      const cleanUser = username.trim().toLowerCase();
      if (cleanUser.length < 3) {
        return { isValid: false, error: 'نام کاربری باید حداقل ۳ کاراکتر باشد.' };
      }
      if (!/^[a-z0-9_.]+$/.test(cleanUser)) {
        return { isValid: false, error: 'نام کاربری فقط می‌تواند شامل حروف کوچک انگلیسی، اعداد، نقطه و زیرخط باشد.' };
      }
    }
    return { isValid: true };
  }

  /**
   * Guarantees generated usernames always meet Firestore rule requirements:
   * length between 3 and 30 characters, matching ^[a-z0-9_.]+$
   */
  private static normalizeUsername(rawCandidate?: string | null, fallbackSeed = ''): string {
    let cleaned = (rawCandidate || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, '');

    if (cleaned.length < 3) {
      const safeSuffix = (fallbackSeed || Date.now().toString(36))
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '')
        .slice(0, 8) || 'reader';
      cleaned = cleaned ? `${cleaned}_${safeSuffix}` : `user_${safeSuffix}`;
    }

    if (cleaned.length < 3) {
      cleaned = `${cleaned}123`;
    }

    return cleaned.slice(0, 30);
  }

  /**
   * Register with Email and Password
   */
  public static async registerWithEmail(params: RegisterParams): Promise<User> {
    const { email, password, confirmPassword, displayName } = params;

    const emailVal = this.validateEmail(email);
    if (!emailVal.isValid) throw new Error(emailVal.error);

    const passVal = this.validatePassword(password);
    if (!passVal.isValid) throw new Error(passVal.error);

    if (confirmPassword !== undefined && password !== confirmPassword) {
      throw new Error('رمز عبور و تکرار آن یکسان نیستند.');
    }

    const nameVal = this.validateNameAndUsername(displayName, params.username);
    if (!nameVal.isValid) throw new Error(nameVal.error);

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = this.normalizeUsername(
      params.username || cleanEmail.split('@')[0],
      Date.now().toString(36)
    );

    // If Firebase Auth is fully active
    if (auth) {
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const fbUser = userCredential.user;
        const verifiedUsername = this.normalizeUsername(cleanUsername, fbUser.uid);

        // Try sending verification email (non-blocking)
        sendEmailVerification(fbUser).catch((err) => {
          logger.warn('AuthService', 'Failed to send email verification', err);
        });

        // Update Firebase Auth profile
        await fbUpdateProfile(fbUser, {
          displayName: displayName.trim(),
          photoURL: DEFAULT_PREDEFINED_AVATAR,
        }).catch(() => {});

        // Construct public profile
        const newProfile: User = {
          id: fbUser.uid,
          displayName: displayName.trim(),
          username: verifiedUsername,
          photoURL: DEFAULT_PREDEFINED_AVATAR,
          city: '',
          readingInterests: [],
          status: 'active',
          role: 'user',
          hasCompletedOnboarding: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        // Construct private account
        const privateAccount: UserPrivateAccount = {
          email: cleanEmail,
          emailVerified: fbUser.emailVerified,
          systemRole: 'user',
          authProvider: 'password',
          updatedAt: new Date().toISOString(),
        };

        if (db && (await ensureFirestoreReachable())) {
          try {
            await withFirestoreTimeout(setDoc(doc(db, 'users', fbUser.uid), this.stripUndefined(newProfile)), 3500);
            await withFirestoreTimeout(setDoc(doc(db, 'users', fbUser.uid, 'private', 'account'), this.stripUndefined(privateAccount)), 3500);
          } catch (dbErr) {
            try {
              handleFirestoreError(dbErr, OperationType.WRITE, `users/${fbUser.uid}`, fbUser.uid, true);
            } catch {}
            logger.warn('AuthService', 'Firestore profile creation deferred or failed, saving locally', dbErr);
          }
        }

        this.saveLocalProfile(newProfile);
        this.saveLocalSession({ user: newProfile, email: cleanEmail });
        PublicProfileService.syncPublicUser(newProfile).catch(() => {});
        this.notifyProfileSubscribers(newProfile);
        return newProfile;
      } catch (err: any) {
        logger.error('AuthService', 'Registration failed', err);
        if (err.code === 'auth/email-already-in-use') {
          throw new Error('این آدرس ایمیل قبلاً در سامانه ثبت شده است. لطفاً وارد شوید.');
        } else if (err.code === 'auth/invalid-email') {
          throw new Error('فرمت آدرس ایمیل وارد شده معتبر نیست.');
        } else if (err.code === 'auth/weak-password') {
          throw new Error('رمز عبور انتخاب شده به اندازه کافی قوی نیست.');
        }
        throw new Error(err.message || 'ثبت‌نام با خطا مواجه شد.');
      }
    }

    // Standby / Offline fallback for testing
    logger.info('AuthService', 'Creating standby registered user');
    const existing = this.getLocalProfiles();
    const duplicate = existing.find((p) => p.email === cleanEmail);
    if (duplicate) {
      throw new Error('این آدرس ایمیل قبلاً در سامانه ثبت شده است. لطفاً وارد شوید.');
    }

    const standbyUid = `user_kg_${Date.now()}`;
    const newProfile: User = {
      id: standbyUid,
      displayName: displayName.trim(),
      username: cleanUsername,
      photoURL: DEFAULT_PREDEFINED_AVATAR,
      city: '',
      readingInterests: [],
      status: 'active',
      role: 'user',
      hasCompletedOnboarding: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.saveLocalProfile(newProfile, cleanEmail, password);
    this.saveLocalSession({ user: newProfile, email: cleanEmail });
    PublicProfileService.syncPublicUser(newProfile).catch(() => {});
    this.notifyProfileSubscribers(newProfile);
    return newProfile;
  }

  /**
   * Sign In with Email and Password
   */
  public static async loginWithEmail(params: LoginParams): Promise<User> {
    const { email, password } = params;

    const emailVal = this.validateEmail(email);
    if (!emailVal.isValid) throw new Error(emailVal.error);

    if (!password) {
      throw new Error('لطفاً رمز عبور را وارد کنید.');
    }

    const cleanEmail = email.trim().toLowerCase();

    if (auth) {
      try {
        const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const fbUser = userCredential.user;

        let profile = await this.fetchUserProfile(fbUser.uid);
        if (!profile) {
          // Fallback create profile if missing
          profile = {
            id: fbUser.uid,
            displayName: fbUser.displayName || cleanEmail.split('@')[0],
            username: this.normalizeUsername(cleanEmail.split('@')[0], fbUser.uid),
            photoURL: sanitizeAvatarSelection(fbUser.photoURL, fbUser.uid),
            city: '',
            readingInterests: [],
            status: 'active',
            role: 'user',
            hasCompletedOnboarding: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          if (db && (await ensureFirestoreReachable())) {
            setDoc(doc(db, 'users', fbUser.uid), this.stripUndefined(profile)).catch((dbErr) => {
              try {
                handleFirestoreError(dbErr, OperationType.WRITE, `users/${fbUser.uid}`, fbUser.uid, true);
              } catch {}
            });
          }
        }

        this.saveLocalProfile(profile);
        this.saveLocalSession({ user: profile, email: cleanEmail });
        PublicProfileService.syncPublicUser(profile).catch(() => {});
        this.notifyProfileSubscribers(profile);
        return profile;
      } catch (err: any) {
        logger.error('AuthService', 'Login failed', err);
        if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
          throw new Error('ایمیل یا رمز عبور وارد شده نادرست است.');
        } else if (err.code === 'auth/too-many-requests') {
          throw new Error('تلاش‌های ناموفق بیش از حد مجاز بوده است. لطفاً چند دقیقه بعد مجدداً تلاش کنید.');
        }
        throw new Error(err.message || 'ورود به حساب با خطا مواجه شد.');
      }
    }

    // Standby fallback
    const profiles = this.getLocalProfiles();
    const userRecord = profiles.find((p) => p.email === cleanEmail);

    if (!userRecord || (userRecord.password && userRecord.password !== password)) {
      throw new Error('ایمیل یا رمز عبور وارد شده نادرست است.');
    }

    const hydratedStandby = await this.fetchUserProfile(userRecord.profile.id) || userRecord.profile;
    hydratedStandby.photoURL = sanitizeAvatarSelection(hydratedStandby.photoURL, hydratedStandby.id);
    this.saveLocalProfile(hydratedStandby, cleanEmail);
    this.saveLocalSession({ user: hydratedStandby, email: cleanEmail });
    PublicProfileService.syncPublicUser(hydratedStandby).catch(() => {});
    this.notifyProfileSubscribers(hydratedStandby);
    return hydratedStandby;
  }

  /**
   * Sign In with Google
   * Adapts seamlessly between Web (Popup/Redirect) and Android Capacitor
   */
  public static async signInWithGoogle(): Promise<User> {
    const isCapacitor = PlatformDetector.isCapacitor();
    logger.info('AuthService', `Initiating Google Sign-In (isCapacitor=${isCapacitor})`);

    if (auth) {
      try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });

        let fbUser: FirebaseUser;

        if (isCapacitor) {
          // 1. Prefer native Capacitor Google Auth / Credential Manager bridge when available
          if (GoogleAuthAdapter.isNativeBridgeAvailable()) {
            const nativeAuth = await GoogleAuthAdapter.signInNative(appConfig.firebase.oAuthClientId);
            if (nativeAuth?.idToken) {
              const credential = GoogleAuthProvider.credential(nativeAuth.idToken, nativeAuth.accessToken);
              const result = await signInWithCredential(auth, credential);
              fbUser = result.user;
            } else {
              throw new Error('توکن احراز هویت گوگل از پل بومی اندروید دریافت نشد.');
            }
          } else {
            // 2. Fallback to Firebase web auth flow if native plugin is not linked yet
            try {
              const result = await signInWithPopup(auth, provider);
              fbUser = result.user;
            } catch (capErr: any) {
              const errMsg = String(capErr?.message || capErr?.code || '');
              if (errMsg.includes('disallowed_useragent') || capErr?.code === 'auth/operation-not-supported-in-this-environment') {
                throw new Error(
                  'ورود وب گوگل در WebView اندروید محدود است. لطفاً از ورود با ایمیل استفاده کنید یا پل بومی Google Auth و SHA-1 را در Firebase فعال نمایید.'
                );
              }
              logger.warn('AuthService', 'Popup on Capacitor failed, trying redirect', capErr);
              await signInWithRedirect(auth, provider);
              const redirectResult = await getRedirectResult(auth);
              if (!redirectResult?.user) {
                throw new Error('احراز هویت گوگل در دستگاه تکمیل نشد.');
              }
              fbUser = redirectResult.user;
            }
          }
        } else {
          // Standard Web Popup
          const result = await signInWithPopup(auth, provider);
          fbUser = result.user;
        }

        let profile = await this.fetchUserProfile(fbUser.uid);

        if (!profile) {
          const cleanEmail = fbUser.email?.toLowerCase() || '';
          const cleanUsername = this.normalizeUsername(cleanEmail.split('@')[0], fbUser.uid);

          profile = {
            id: fbUser.uid,
            displayName: fbUser.displayName || 'خواننده لایبروم',
            username: cleanUsername,
            photoURL: DEFAULT_PREDEFINED_AVATAR,
            city: '',
            readingInterests: [],
            status: 'active',
            role: 'user',
            hasCompletedOnboarding: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          if (db && (await ensureFirestoreReachable())) {
            try {
              await withFirestoreTimeout(setDoc(doc(db, 'users', fbUser.uid), this.stripUndefined(profile)), 3500);
              await withFirestoreTimeout(
                setDoc(doc(db, 'users', fbUser.uid, 'private', 'account'), {
                  email: cleanEmail,
                  emailVerified: fbUser.emailVerified,
                  systemRole: 'user',
                  authProvider: 'google.com',
                  updatedAt: new Date().toISOString(),
                }),
                3500
              );
            } catch (saveErr) {
              try {
                handleFirestoreError(saveErr, OperationType.WRITE, `users/${fbUser.uid}`, fbUser.uid, true);
              } catch {}
              logger.warn('AuthService', 'Firestore Google user record deferred', saveErr);
            }
          }
        }

        this.saveLocalProfile(profile);
        this.saveLocalSession({ user: profile, email: fbUser.email || '' });
        PublicProfileService.syncPublicUser(profile).catch(() => {});
        this.notifyProfileSubscribers(profile);
        return profile;
      } catch (err: any) {
        logger.error('AuthService', 'Google Sign-In failed', err);
        if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
          throw new Error('پنجره احراز هویت گوگل توسط کاربر بسته شد.');
        } else if (err.code === 'auth/account-exists-with-different-credential') {
          throw new Error('حساب کاربری با این ایمیل با روش ورود متفاوتی ساخته شده است.');
        }
        throw new Error(err.message || 'ورود با حساب گوگل ناموفق بود.');
      }
    }

    // Standby simulated Google Auth
    logger.info('AuthService', 'Simulating Google Auth in standby mode');
    const mockUid = `google_user_${Date.now()}`;
    const mockProfile: User = {
      id: mockUid,
      displayName: 'کاربر گوگل (لایبروم)',
      username: `reader_${Math.random().toString(36).substring(2, 7)}`,
      photoURL: DEFAULT_PREDEFINED_AVATAR,
      city: 'تهران',
      readingInterests: ['philosophy', 'novels'],
      status: 'active',
      role: 'user',
      hasCompletedOnboarding: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.saveLocalProfile(mockProfile, 'user.google@ketabgap.com');
    this.saveLocalSession({ user: mockProfile, email: 'user.google@ketabgap.com' });
    PublicProfileService.syncPublicUser(mockProfile).catch(() => {});
    this.notifyProfileSubscribers(mockProfile);
    return mockProfile;
  }

  /**
   * Sign In as Quick Test User (for QA / testers)
   */
  public static async signInAsTestUser(): Promise<User> {
    const testUserId = 'user_ketabgap_tester';
    const existing = await this.fetchUserProfile(testUserId);
    const nowIso = new Date().toISOString();

    const profile: User = existing || {
      id: testUserId,
      displayName: 'کاربر آزمایشی (تست)',
      username: 'ketabgap_tester',
      bio: 'حساب ویژه تیم ارزیابی و تست لایبروم',
      photoURL: DEFAULT_PREDEFINED_AVATAR,
      city: 'تهران',
      readingInterests: ['philosophy', 'novels', 'literature'],
      status: 'active',
      role: 'user',
      hasCompletedOnboarding: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.saveLocalProfile(profile, 'tester@ketabgap.ir');
    this.saveLocalSession({ user: profile, email: 'tester@ketabgap.ir' });
    PublicProfileService.syncPublicUser(profile).catch(() => {});
    this.notifyProfileSubscribers(profile);
    logger.info('AuthService', 'Signed in with quick test account');
    return profile;
  }

  /**
   * Fetch current SMS provider status (configured vs sandbox ready for Admin Panel setup)
   */
  public static async getSmsProviderStatus(): Promise<{
    phoneAuthEnabled: boolean;
    configured: boolean;
    mode: 'live' | 'sandbox';
    providerLabel: string;
    otpLength: number;
    otpTtlSeconds: number;
  }> {
    try {
      const res = await fetch(resolveApiUrl('/api/auth/sms/status'));
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Fallback when offline
    }
    return {
      phoneAuthEnabled: true,
      configured: false,
      mode: 'sandbox',
      providerLabel: 'درگاه پیامک',
      otpLength: 5,
      otpTtlSeconds: 120,
    };
  }

  /**
   * Request OTP verification code for Phone Number Sign-In
   */
  public static async requestPhoneOtp(phoneNumber: string): Promise<{
    normalizedPhone: string;
    displayPhone: string;
    ttlSeconds: number;
    cooldownSeconds: number;
    mode: 'live' | 'sandbox';
    providerLabel: string;
    previewCode?: string;
  }> {
    const cleanPhone = String(phoneNumber || '').trim();
    if (!cleanPhone) {
      throw new Error('لطفاً شماره موبایل خود را وارد کنید.');
    }

    const res = await fetch(resolveApiUrl('/api/auth/sms/send-otp'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: cleanPhone }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || 'ارسال کد تایید با خطا مواجه شد.');
    }

    return {
      normalizedPhone: data.normalizedPhone,
      displayPhone: data.displayPhone || cleanPhone,
      ttlSeconds: data.ttlSeconds || 120,
      cooldownSeconds: data.cooldownSeconds || 45,
      mode: data.mode || 'sandbox',
      providerLabel: data.providerLabel || 'درگاه پیامک',
      previewCode: data.previewCode,
    };
  }

  /**
   * Verify Phone Number OTP and create/restore authenticated KetabGap user session
   */
  public static async verifyPhoneOtp(phoneNumber: string, code: string): Promise<User> {
    const res = await fetch(resolveApiUrl('/api/auth/sms/verify-otp'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phoneNumber: String(phoneNumber || '').trim(),
        code: String(code || '').trim(),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success || !data?.user) {
      throw new Error(data?.error || 'کد تایید نامعتبر است.');
    }

    const verified = data.user as {
      id: string;
      phoneNumber: string;
      displayPhone: string;
      displayName: string;
      username: string;
    };

    const existing = await this.fetchUserProfile(verified.id);
    const profile: User = existing || {
      id: verified.id,
      displayName: verified.displayName,
      username: this.normalizeUsername(verified.username, verified.id),
      photoURL: sanitizeAvatarSelection(null, verified.id),
      city: '',
      readingInterests: [],
      status: 'active',
      role: 'user',
      hasCompletedOnboarding: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.saveLocalProfile(profile);
    this.saveLocalSession({
      user: profile,
      phoneSessionToken: typeof data.sessionToken === 'string' ? data.sessionToken : undefined,
    });
    PublicProfileService.syncPublicUser(profile).catch(() => {});
    this.notifyProfileSubscribers(profile);
    return profile;
  }

  /**
   * Send Password Reset Email
   */
  public static async resetPassword(email: string): Promise<void> {
    const emailVal = this.validateEmail(email);
    if (!emailVal.isValid) throw new Error(emailVal.error);

    const cleanEmail = email.trim().toLowerCase();

    if (auth) {
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        logger.info('AuthService', `Password reset email dispatched to ${cleanEmail}`);
        return;
      } catch (err: any) {
        logger.error('AuthService', 'Password reset failed', err);
        if (err.code === 'auth/user-not-found') {
          throw new Error('هیچ حسابی با این آدرس ایمیل یافت نشد.');
        }
        throw new Error(err.message || 'ارسال ایمیل بازیابی رمز با خطا مواجه شد.');
      }
    }

    // Standby confirmation
    logger.info('AuthService', `Simulated password reset for ${cleanEmail}`);
    await new Promise((resolve) => setTimeout(resolve, 600));
  }

  /**
   * Sign Out
   */
  public static async signOutUser(): Promise<void> {
    try {
      if (auth) {
        await signOut(auth);
      }
    } catch (err) {
      logger.warn('AuthService', 'Firebase signOut warning', err);
    } finally {
      this.clearLocalSession();
      this.notifyProfileSubscribers(null);
    }
  }

  /**
   * Delete Current User Account
   */
  public static async deleteAccount(): Promise<void> {
    if (auth && auth.currentUser) {
      try {
        const uid = auth.currentUser.uid;
        if (db && (await ensureFirestoreReachable())) {
          // Deactivate public profile prior to deleting auth credential
          await updateDoc(doc(db, 'users', uid), {
            status: 'deactivated',
            displayName: 'حساب حذف‌شده',
            photoURL: null,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        await deleteUser(auth.currentUser);
      } catch (err: any) {
        logger.error('AuthService', 'Failed to delete user account', err);
        if (err.code === 'auth/requires-recent-login') {
          throw new Error('به دلیل الزامات امنیتی، لطفاً مجدداً وارد حساب شوید و سپس حذف حساب را تأیید کنید.');
        }
        throw new Error(err.message || 'حذف حساب با خطا مواجه شد.');
      }
    }
    this.clearLocalSession();
    this.notifyProfileSubscribers(null);
  }

  /**
   * Fetch User Profile from Firestore, Server Public Directory, or Local Cache
   */
  public static async fetchUserProfile(userId: string): Promise<User | null> {
    if (appConfig.isFirebaseConfigured && db && auth?.currentUser && (await ensureFirestoreReachable())) {
      try {
        const snap = await withFirestoreTimeout(getDoc(doc(db, 'users', userId)), 3500);
        if (snap.exists()) {
          const data = snap.data() as User;
          const normalized: User = {
            ...data,
            id: data.id || userId,
            photoURL: sanitizeAvatarSelection(data.photoURL, userId),
          };
          this.saveLocalProfile(normalized);
          return normalized;
        }
      } catch (err) {
        logger.warn('AuthService', 'Failed to fetch user from Firestore', err);
      }
    }

    // Cross-device server fallback (useful when Firestore is unreachable or in server-backed mode)
    if (typeof window !== 'undefined') {
      try {
        const res = await fetch(resolveApiUrl(`/api/users/${encodeURIComponent(userId)}/public-profile`));
        if (res.ok) {
          const payload = await res.json();
          const pub = payload?.profile;
          if (pub?.id) {
            const profiles = this.getLocalProfiles();
            const localMatch = profiles.find((p) => p.profile.id === userId)?.profile;
            const merged: User = {
              id: pub.id,
              displayName: pub.displayName || localMatch?.displayName || 'کاربر لایبروم',
              username: pub.username || localMatch?.username || `user_${userId.slice(0, 6)}`,
              bio: pub.bio ?? localMatch?.bio,
              city: localMatch?.city,
              readingInterests: localMatch?.readingInterests,
              hasCompletedOnboarding: localMatch?.hasCompletedOnboarding ?? true,
              photoURL: sanitizeAvatarSelection(pub.photoURL ?? localMatch?.photoURL, userId),
              status: localMatch?.status || 'active',
              role: localMatch?.role || 'user',
              createdAt: pub.createdAt || localMatch?.createdAt || new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            this.saveLocalProfile(merged);
            return merged;
          }
        }
      } catch {
        // Ignore network fallback failure
      }
    }

    // Check local storage cache
    const profiles = this.getLocalProfiles();
    const found = profiles.find((p) => p.profile.id === userId);
    if (found) {
      return {
        ...found.profile,
        photoURL: sanitizeAvatarSelection(found.profile.photoURL, found.profile.id),
      };
    }
    return null;
  }

  /**
   * Update Profile Details
   */
  public static async updateProfile(userId: string, params: UpdateProfileParams): Promise<User> {
    const existing = (await this.fetchUserProfile(userId)) || {
      id: userId,
      displayName: 'کاربر لایبروم',
      username: this.normalizeUsername(undefined, userId),
      photoURL: DEFAULT_PREDEFINED_AVATAR,
      status: 'active' as const,
      role: 'user' as const,
      createdAt: new Date().toISOString(),
    };

    const nextDisplayName = (params.displayName ?? existing.displayName ?? 'کاربر لایبروم').trim();
    const nextUsername = this.normalizeUsername(params.username ?? existing.username, userId);
    const nextPhotoURL =
      params.photoURL !== undefined
        ? sanitizeAvatarSelection(params.photoURL, userId)
        : sanitizeAvatarSelection(existing.photoURL, userId);

    const updatedProfile: User = {
      ...existing,
      ...params,
      id: userId,
      displayName: nextDisplayName.length >= 2 ? nextDisplayName.slice(0, 50) : 'کاربر لایبروم',
      username: nextUsername,
      photoURL: nextPhotoURL,
      status: existing.status || 'active',
      role: existing.role || 'user',
      createdAt: existing.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (auth && auth.currentUser && auth.currentUser.uid === userId) {
      try {
        await fbUpdateProfile(auth.currentUser, {
          displayName: updatedProfile.displayName,
          photoURL: updatedProfile.photoURL,
        });
      } catch (e) {
        logger.warn('AuthService', 'fbUpdateProfile warning', e);
      }
    }

    if (appConfig.isFirebaseConfigured && db && auth?.currentUser && auth.currentUser.uid === userId && (await ensureFirestoreReachable())) {
      try {
        await withFirestoreTimeout(
          setDoc(doc(db, 'users', userId), this.stripUndefined(updatedProfile), { merge: true }),
          3500
        );
      } catch (dbErr) {
        try {
          handleFirestoreError(dbErr, OperationType.WRITE, `users/${userId}`, userId, true);
        } catch {}
        logger.warn('AuthService', 'Firestore update deferred', dbErr);
      }
    }

    this.saveLocalProfile(updatedProfile);
    this.saveLocalSession({ user: updatedProfile });
    this.notifyProfileSubscribers(updatedProfile);
    PublicProfileService.syncPublicUser(updatedProfile).catch(() => {});

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('ketabgap:user-profile-updated', { detail: updatedProfile })
      );
    }

    return updatedProfile;
  }

  /**
   * Complete Onboarding
   */
  public static async completeOnboarding(
    userId: string,
    data: {
      displayName: string;
      username: string;
      photoURL?: string | null;
      city?: string;
      bio?: string;
      readingInterests: string[];
    }
  ): Promise<User> {
    return this.updateProfile(userId, {
      ...data,
      photoURL: sanitizeAvatarSelection(data.photoURL, userId),
      hasCompletedOnboarding: true,
    });
  }

  private static profileSubscribers = new Set<(user: User | null) => void>();

  private static notifyProfileSubscribers(user: User | null): void {
    for (const cb of this.profileSubscribers) {
      try {
        cb(user);
      } catch {}
    }
  }

  private static stripUndefined<T extends Record<string, any>>(obj: T): Partial<T> {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) {
        clean[k] = v;
      }
    }
    return clean as Partial<T>;
  }

  /**
   * Listen to Auth State Changes & Reactive Profile Updates
   */
  public static onAuthStateChanged(callback: (user: User | null) => void): () => void {
    this.profileSubscribers.add(callback);

    let unsubscribeFb = () => {};
    if (auth) {
      unsubscribeFb = fbOnAuthStateChanged(auth, async (fbUser) => {
        if (fbUser) {
          const profile = await this.fetchUserProfile(fbUser.uid);
          const resolved: User = profile || {
            id: fbUser.uid,
            displayName: fbUser.displayName || 'کاربر لایبروم',
            username: this.normalizeUsername(fbUser.email?.split('@')[0], fbUser.uid),
            photoURL: isPredefinedAvatarUrl(fbUser.photoURL)
              ? fbUser.photoURL
              : DEFAULT_PREDEFINED_AVATAR,
            status: 'active',
            role: 'user',
            hasCompletedOnboarding: true,
            createdAt: new Date().toISOString(),
          };
          this.saveLocalProfile(resolved);
          this.saveLocalSession({ user: resolved, email: fbUser.email || undefined });
          PublicProfileService.syncPublicUser(resolved).catch(() => {});
          callback(resolved);
        } else {
          // Check local stored session
          const session = this.getLocalSession();
          if (session?.user) {
            const refreshed = await this.fetchUserProfile(session.user.id);
            const finalUser = refreshed || {
              ...session.user,
              photoURL: sanitizeAvatarSelection(session.user.photoURL, session.user.id),
            };
            callback(finalUser);
          } else {
            callback(null);
          }
        }
      });
    } else {
      // Offline / Standby state
      const session = this.getLocalSession();
      if (session?.user) {
        this.fetchUserProfile(session.user.id)
          .then((refreshed) => {
            callback(
              refreshed || {
                ...session.user,
                photoURL: sanitizeAvatarSelection(session.user.photoURL, session.user.id),
              }
            );
          })
          .catch(() => callback(session.user));
      } else {
        callback(null);
      }
    }

    return () => {
      this.profileSubscribers.delete(callback);
      unsubscribeFb();
    };
  }

  // --- Local Persistence Helpers ---

  private static inMemorySession: { user: User; email?: string; phoneSessionToken?: string } | null = null;
  private static inMemoryProfiles: Array<{ profile: User; email?: string; password?: string }> = [];

  public static getLocalSession(): { user: User; email?: string; phoneSessionToken?: string } | null {
    if (typeof window === 'undefined') return this.inMemorySession;
    try {
      const data = localStorage.getItem(LOCAL_AUTH_STORAGE_KEY);
      if (!data) return null;
      const parsed = JSON.parse(data) as { user?: User; email?: string; phoneSessionToken?: string };
      if (!parsed?.user) return null;
      return {
        ...parsed,
        user: {
          ...parsed.user,
          photoURL: sanitizeAvatarSelection(parsed.user.photoURL, parsed.user.id),
        },
      };
    } catch {
      return null;
    }
  }

  public static saveLocalSession(data: { user: User; email?: string; phoneSessionToken?: string }): void {
    if (typeof window === 'undefined') {
      this.inMemorySession = data;
      return;
    }
    try {
      localStorage.setItem(LOCAL_AUTH_STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      logger.warn('AuthService', 'Failed to save local auth session', e);
    }
  }

  public static clearLocalSession(): void {
    this.inMemorySession = null;
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(LOCAL_AUTH_STORAGE_KEY);
    } catch {}
  }

  private static getLocalProfiles(): Array<{ profile: User; email?: string; password?: string }> {
    if (typeof window === 'undefined') return this.inMemoryProfiles;
    try {
      const data = localStorage.getItem(LOCAL_PROFILES_STORAGE_KEY);
      if (!data) return [];
      const parsed = JSON.parse(data);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((entry) =>
        entry?.profile
          ? {
              ...entry,
              profile: {
                ...entry.profile,
                photoURL: sanitizeAvatarSelection(entry.profile.photoURL, entry.profile.id),
              },
            }
          : entry
      );
    } catch {
      return [];
    }
  }

  private static saveLocalProfile(profile: User, email?: string, password?: string): void {
    const list = this.getLocalProfiles();
    const idx = list.findIndex((p) => p.profile.id === profile.id);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        profile,
        email: email || list[idx].email,
        password: password || list[idx].password,
      };
    } else {
      list.push({ profile, email, password });
    }

    if (typeof window === 'undefined') {
      this.inMemoryProfiles = list;
      return;
    }

    try {
      localStorage.setItem(LOCAL_PROFILES_STORAGE_KEY, JSON.stringify(list));
    } catch {}
  }
}

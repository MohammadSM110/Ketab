/**
 * KetabGap - Pluggable SMS Authentication & OTP Manager
 * Provides a provider-agnostic SMS gateway interface configurable via AdminManager
 * PlatformSettingsConfig so any external SMS provider/API can be connected without
 * hardcoding a vendor.
 */

import crypto from 'crypto';
import { SmsProviderConfig } from '../types/admin';

export interface SmsDispatchPayload {
  phoneNumber: string;
  code: string;
  ttlSeconds: number;
  config: SmsProviderConfig;
}

export interface SmsDispatchResult {
  delivered: boolean;
  mode: 'live' | 'sandbox';
  providerId: string;
  providerLabel: string;
  referenceId?: string;
  error?: string;
}

export interface ISmsGatewayAdapter {
  readonly id: string;
  sendOtp(payload: SmsDispatchPayload): Promise<SmsDispatchResult>;
}

/**
 * Generic HTTP/REST SMS Gateway Adapter
 * Dispatches verification codes to any admin-configured external SMS API endpoint.
 */
export class ConfigurableHttpSmsAdapter implements ISmsGatewayAdapter {
  public readonly id = 'configurable_http';

  public async sendOtp(payload: SmsDispatchPayload): Promise<SmsDispatchResult> {
    const { phoneNumber, code, ttlSeconds, config } = payload;

    if (!config.apiEndpoint || !config.apiEndpoint.trim()) {
      return {
        delivered: false,
        mode: 'live',
        providerId: config.providerId,
        providerLabel: config.providerLabel,
        error: 'نشانی API سرویس‌دهنده پیامک پیکربندی نشده است.',
      };
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(config.headers || {}),
      };
      if (config.apiKey && config.apiKey.trim()) {
        headers['Authorization'] = headers['Authorization'] || `Bearer ${config.apiKey.trim()}`;
        headers['X-API-Key'] = headers['X-API-Key'] || config.apiKey.trim();
      }

      const response = await fetch(config.apiEndpoint.trim(), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: phoneNumber,
          code,
          ttlSeconds,
          sender: config.senderLine || undefined,
          template: config.templateName || undefined,
          providerId: config.providerId,
        }),
      });

      if (!response.ok) {
        return {
          delivered: false,
          mode: 'live',
          providerId: config.providerId,
          providerLabel: config.providerLabel,
          error: `سرویس پیامک پاسخ نامعتبر برگرداند (${response.status}).`,
        };
      }

      let referenceId: string | undefined;
      try {
        const body = (await response.json()) as { id?: string; messageId?: string; referenceId?: string };
        referenceId = body.referenceId || body.messageId || body.id;
      } catch {
        // Response may be empty 200/202
      }

      return {
        delivered: true,
        mode: 'live',
        providerId: config.providerId,
        providerLabel: config.providerLabel,
        referenceId,
      };
    } catch (err) {
      return {
        delivered: false,
        mode: 'live',
        providerId: config.providerId,
        providerLabel: config.providerLabel,
        error: err instanceof Error ? err.message : 'خطا در اتصال به سرویس پیامک.',
      };
    }
  }
}

/**
 * Sandbox Fallback Adapter
 * Active only when no external SMS provider has been configured in Admin Settings yet.
 */
export class SandboxSmsAdapter implements ISmsGatewayAdapter {
  public readonly id = 'sandbox';

  public async sendOtp(payload: SmsDispatchPayload): Promise<SmsDispatchResult> {
    return {
      delivered: true,
      mode: 'sandbox',
      providerId: payload.config.providerId || 'unconfigured',
      providerLabel: payload.config.providerLabel || 'درگاه آماده اتصال (پنل مدیریت)',
      referenceId: `sandbox_${Date.now()}`,
    };
  }
}

interface PendingOtpEntry {
  normalizedPhone: string;
  codeSalt: string;
  codeHash: string;
  expiresAtMs: number;
  lastSentAtMs: number;
  failedAttempts: number;
  mode: 'live' | 'sandbox';
}

const MAX_VERIFY_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 45 * 1000;
const PHONE_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const EPHEMERAL_PHONE_SECRET = crypto.randomBytes(32).toString('hex');

export class SmsAuthManager {
  private static pendingOtps = new Map<string, PendingOtpEntry>();
  private static configProvider: (() => SmsProviderConfig) | null = null;
  private static httpAdapter = new ConfigurableHttpSmsAdapter();
  private static sandboxAdapter = new SandboxSmsAdapter();

  private static getPhoneTokenSecret(): string {
    return (
      process.env.PHONE_SESSION_SECRET ||
      process.env.SESSION_SECRET ||
      process.env.ADMIN_MASTER_PASSWORD ||
      EPHEMERAL_PHONE_SECRET
    );
  }

  public static issuePhoneSessionToken(userId: string, phoneNumber: string): string {
    const exp = Date.now() + PHONE_TOKEN_TTL_MS;
    const payload = Buffer.from(
      JSON.stringify({ uid: userId, phone: phoneNumber, exp }),
      'utf-8'
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.getPhoneTokenSecret())
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  public static verifyPhoneSessionToken(token?: string): {
    valid: boolean;
    userId?: string;
    phoneNumber?: string;
  } {
    if (!token || !token.includes('.')) return { valid: false };
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return { valid: false };

    try {
      const expectedSig = crypto
        .createHmac('sha256', this.getPhoneTokenSecret())
        .update(payload)
        .digest('base64url');
      const a = Buffer.from(sig);
      const b = Buffer.from(expectedSig);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return { valid: false };
      }
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
        uid?: string;
        phone?: string;
        exp?: number;
      };
      if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) {
        return { valid: false };
      }
      return { valid: true, userId: parsed.uid, phoneNumber: parsed.phone };
    } catch {
      return { valid: false };
    }
  }

  public static registerConfigProvider(getter: () => SmsProviderConfig): void {
    this.configProvider = getter;
  }

  public static getConfig(): SmsProviderConfig {
    if (this.configProvider) {
      return this.configProvider();
    }
    return {
      enabled: true,
      providerId: 'unconfigured',
      providerLabel: 'پیکربندی‌نشده (آماده اتصال در پنل مدیریت)',
      apiEndpoint: '',
      senderLine: '',
      templateName: 'ketabgap-otp',
      otpLength: 5,
      otpTtlSeconds: 120,
    };
  }

  public static getPublicStatus(): {
    phoneAuthEnabled: boolean;
    configured: boolean;
    mode: 'live' | 'sandbox';
    providerLabel: string;
    otpLength: number;
    otpTtlSeconds: number;
  } {
    const cfg = this.getConfig();
    const isLiveConfigured = Boolean(
      cfg.enabled &&
      cfg.providerId &&
      cfg.providerId !== 'unconfigured' &&
      cfg.apiEndpoint?.trim()
    );
    return {
      phoneAuthEnabled: cfg.enabled !== false,
      configured: isLiveConfigured,
      mode: isLiveConfigured ? 'live' : 'sandbox',
      providerLabel: cfg.providerLabel || 'درگاه پیامک',
      otpLength: Math.min(Math.max(cfg.otpLength || 5, 4), 8),
      otpTtlSeconds: Math.min(Math.max(cfg.otpTtlSeconds || 120, 60), 600),
    };
  }

  public static toLatinDigits(raw: string): string {
    const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
    const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    return String(raw || '')
      .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)));
  }

  public static normalizePhoneNumber(rawPhone: string): {
    isValid: boolean;
    normalized?: string;
    displayPhone?: string;
    error?: string;
  } {
    const cleaned = this.toLatinDigits(rawPhone).replace(/[\s\-().]/g, '').trim();
    if (!cleaned) {
      return { isValid: false, error: 'لطفاً شماره موبایل خود را وارد کنید.' };
    }

    let normalized = cleaned;
    if (normalized.startsWith('00')) {
      normalized = `+${normalized.slice(2)}`;
    } else if (/^09\d{9}$/.test(normalized)) {
      normalized = `+98${normalized.slice(1)}`;
    } else if (/^9\d{9}$/.test(normalized)) {
      normalized = `+98${normalized}`;
    } else if (/^989\d{9}$/.test(normalized)) {
      normalized = `+${normalized}`;
    }

    if (!/^\+[1-9]\d{8,14}$/.test(normalized)) {
      return {
        isValid: false,
        error: 'شماره موبایل معتبر نیست. مثال: ۰۹۱۲۳۴۵۶۷۸۹',
      };
    }

    const displayPhone = normalized.startsWith('+98')
      ? `0${normalized.slice(3)}`
      : normalized;

    return {
      isValid: true,
      normalized,
      displayPhone,
    };
  }

  private static generateNumericOtp(length: number): string {
    const safeLen = Math.min(Math.max(length, 4), 8);
    let out = '';
    for (let i = 0; i < safeLen; i++) {
      out += String(crypto.randomInt(0, 10));
    }
    return out;
  }

  private static hashOtp(code: string, salt: string): string {
    return crypto.scryptSync(code, salt, 32).toString('hex');
  }

  public static async sendOtp(rawPhone: string): Promise<{
    success: boolean;
    normalizedPhone?: string;
    displayPhone?: string;
    ttlSeconds?: number;
    cooldownSeconds?: number;
    mode?: 'live' | 'sandbox';
    providerLabel?: string;
    previewCode?: string;
    error?: string;
  }> {
    const cfg = this.getConfig();
    if (cfg.enabled === false) {
      return {
        success: false,
        error: 'ورود با شماره موبایل در حال حاضر توسط مدیریت غیرفعال است.',
      };
    }

    const phoneCheck = this.normalizePhoneNumber(rawPhone);
    if (!phoneCheck.isValid || !phoneCheck.normalized) {
      return { success: false, error: phoneCheck.error };
    }

    const normalizedPhone = phoneCheck.normalized;
    const now = Date.now();
    const existing = this.pendingOtps.get(normalizedPhone);

    if (existing && now - existing.lastSentAtMs < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.lastSentAtMs)) / 1000);
      return {
        success: false,
        error: `لطفاً ${waitSec.toLocaleString('fa-IR')} ثانیه دیگر برای ارسال مجدد کد صبر کنید.`,
      };
    }

    const status = this.getPublicStatus();
    const code = this.generateNumericOtp(status.otpLength);
    const ttlSeconds = status.otpTtlSeconds;

    const adapter: ISmsGatewayAdapter =
      status.mode === 'live' ? this.httpAdapter : this.sandboxAdapter;

    const dispatchResult = await adapter.sendOtp({
      phoneNumber: normalizedPhone,
      code,
      ttlSeconds,
      config: cfg,
    });

    if (!dispatchResult.delivered) {
      return {
        success: false,
        error: dispatchResult.error || 'ارسال پیامک تایید با خطا مواجه شد.',
      };
    }

    const salt = crypto.randomBytes(16).toString('hex');
    this.pendingOtps.set(normalizedPhone, {
      normalizedPhone,
      codeSalt: salt,
      codeHash: this.hashOtp(code, salt),
      expiresAtMs: now + ttlSeconds * 1000,
      lastSentAtMs: now,
      failedAttempts: 0,
      mode: dispatchResult.mode,
    });

    const isProd = process.env.NODE_ENV === 'production';
    return {
      success: true,
      normalizedPhone,
      displayPhone: phoneCheck.displayPhone,
      ttlSeconds,
      cooldownSeconds: Math.ceil(RESEND_COOLDOWN_MS / 1000),
      mode: dispatchResult.mode,
      providerLabel: dispatchResult.providerLabel,
      previewCode: dispatchResult.mode === 'sandbox' && !isProd ? code : undefined,
    };
  }

  public static verifyOtp(rawPhone: string, rawCode: string): {
    success: boolean;
    sessionToken?: string;
    user?: {
      id: string;
      phoneNumber: string;
      displayPhone: string;
      displayName: string;
      username: string;
    };
    error?: string;
  } {
    const phoneCheck = this.normalizePhoneNumber(rawPhone);
    if (!phoneCheck.isValid || !phoneCheck.normalized) {
      return { success: false, error: phoneCheck.error };
    }

    const cleanCode = this.toLatinDigits(rawCode).replace(/\s+/g, '').trim();
    if (!/^\d{4,8}$/.test(cleanCode)) {
      return { success: false, error: 'لطفاً کد تایید عددی را به صورت کامل وارد کنید.' };
    }

    const normalizedPhone = phoneCheck.normalized;
    const entry = this.pendingOtps.get(normalizedPhone);
    if (!entry) {
      return {
        success: false,
        error: 'کد تاییدی برای این شماره یافت نشد. لطفاً دوباره درخواست کد دهید.',
      };
    }

    if (Date.now() > entry.expiresAtMs) {
      this.pendingOtps.delete(normalizedPhone);
      return {
        success: false,
        error: 'اعتبار کد تایید به پایان رسیده است. لطفاً کد جدید دریافت کنید.',
      };
    }

    if (entry.failedAttempts >= MAX_VERIFY_ATTEMPTS) {
      this.pendingOtps.delete(normalizedPhone);
      return {
        success: false,
        error: 'تعداد تلاش‌های ناموفق بیش از حد مجاز بود. لطفاً کد جدید دریافت کنید.',
      };
    }

    const expectedBuf = Buffer.from(entry.codeHash, 'hex');
    const actualBuf = Buffer.from(this.hashOtp(cleanCode, entry.codeSalt), 'hex');

    if (
      expectedBuf.length !== actualBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, actualBuf)
    ) {
      entry.failedAttempts += 1;
      const remaining = MAX_VERIFY_ATTEMPTS - entry.failedAttempts;
      return {
        success: false,
        error:
          remaining > 0
            ? `کد تایید نادرست است. (${remaining.toLocaleString('fa-IR')} تلاش باقی‌مانده)`
            : 'کد تایید نادرست است. لطفاً کد جدید دریافت کنید.',
      };
    }

    this.pendingOtps.delete(normalizedPhone);

    const deterministicHash = crypto
      .createHash('sha256')
      .update(`ketabgap_phone:${normalizedPhone}`)
      .digest('hex');

    const userId = `phone_${deterministicHash.slice(0, 16)}`;
    const tailDigits = normalizedPhone.slice(-4);
    const username = `reader_${deterministicHash.slice(0, 8)}`;

    const sessionToken = this.issuePhoneSessionToken(userId, normalizedPhone);

    return {
      success: true,
      sessionToken,
      user: {
        id: userId,
        phoneNumber: normalizedPhone,
        displayPhone: phoneCheck.displayPhone || normalizedPhone,
        displayName: `خواننده ${tailDigits}`,
        username,
      },
    };
  }
}

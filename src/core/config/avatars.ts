/**
 * KetabGap - Authoritative Predefined User Avatars
 * Strictly defines the 16 circular avatars (256x256 compressed WebP + PNG fallback)
 * split from the community avatar sheet. Users may only select from these 16 presets.
 */

export interface PredefinedAvatar {
  id: string;
  label: string;
  url: string;
  webpUrl: string;
}

export const PREDEFINED_AVATARS: readonly PredefinedAvatar[] = [
  { id: 'avatar-01', label: 'خواننده با کتاب باز', url: '/avatars/avatar-01.png', webpUrl: '/avatars/avatar-01.webp' },
  { id: 'avatar-02', label: 'کتاب‌خوان عینکی متفکر', url: '/avatars/avatar-02.png', webpUrl: '/avatars/avatar-02.webp' },
  { id: 'avatar-03', label: 'کتاب‌گرد با کوله‌پشتی', url: '/avatars/avatar-03.png', webpUrl: '/avatars/avatar-03.webp' },
  { id: 'avatar-04', label: 'علاقه‌مند به کتاب صوتی', url: '/avatars/avatar-04.png', webpUrl: '/avatars/avatar-04.webp' },
  { id: 'avatar-05', label: 'بانوی کتاب‌دوست با شال سرمه‌ای', url: '/avatars/avatar-05.png', webpUrl: '/avatars/avatar-05.webp' },
  { id: 'avatar-06', label: 'پژوهشگر عینکی با شال کرم', url: '/avatars/avatar-06.png', webpUrl: '/avatars/avatar-06.webp' },
  { id: 'avatar-07', label: 'اندیشمند کتاب با شال ذغالی', url: '/avatars/avatar-07.png', webpUrl: '/avatars/avatar-07.webp' },
  { id: 'avatar-08', label: 'همراه کتاب و قهوه', url: '/avatars/avatar-08.png', webpUrl: '/avatars/avatar-08.webp' },
  { id: 'avatar-09', label: 'هم‌نشین با هودی طوسی', url: '/avatars/avatar-09.png', webpUrl: '/avatars/avatar-09.webp' },
  { id: 'avatar-10', label: 'دوستدار رمان با کتاب', url: '/avatars/avatar-10.png', webpUrl: '/avatars/avatar-10.webp' },
  { id: 'avatar-11', label: 'دانشجوی عینکی با کتاب', url: '/avatars/avatar-11.png', webpUrl: '/avatars/avatar-11.webp' },
  { id: 'avatar-12', label: 'خواننده آرام با شال سفید', url: '/avatars/avatar-12.png', webpUrl: '/avatars/avatar-12.webp' },
  { id: 'avatar-13', label: 'خواننده شاعرانه با شال زرشکی', url: '/avatars/avatar-13.png', webpUrl: '/avatars/avatar-13.webp' },
  { id: 'avatar-14', label: 'خواننده متفکر با عینک آفتابی', url: '/avatars/avatar-14.png', webpUrl: '/avatars/avatar-14.webp' },
  { id: 'avatar-15', label: 'خواننده با هودی کرم', url: '/avatars/avatar-15.png', webpUrl: '/avatars/avatar-15.webp' },
  { id: 'avatar-16', label: 'کتاب‌خوان با بلوز خردلی', url: '/avatars/avatar-16.png', webpUrl: '/avatars/avatar-16.webp' },
] as const;

export const DEFAULT_PREDEFINED_AVATAR = PREDEFINED_AVATARS[0].url;

const PREDEFINED_AVATAR_SET = new Set<string>(PREDEFINED_AVATARS.map((a) => a.url));
const AVATAR_WEBP_MAP = new Map<string, string>(
  PREDEFINED_AVATARS.map((a) => [a.url, a.webpUrl])
);

const SEED_USER_AVATARS: Record<string, string> = {
  user_sara_ahmadi: '/avatars/avatar-06.png',
  user_ali_rezaei: '/avatars/avatar-02.png',
  user_maryam_tehrani: '/avatars/avatar-11.png',
  user_reza_moradi: '/avatars/avatar-03.png',
  user_mina: '/avatars/avatar-08.png',
  user_babak: '/avatars/avatar-01.png',
  user_negar: '/avatars/avatar-14.png',
  user_farhad: '/avatars/avatar-15.png',
  user_parisa: '/avatars/avatar-16.png',
  user_arash: '/avatars/avatar-09.png',
  user_niloufar: '/avatars/avatar-12.png',
};

/**
 * Checks whether a given URL is strictly one of the 16 predefined circular avatars.
 */
export function isPredefinedAvatarUrl(url?: string | null): url is string {
  if (!url || typeof url !== 'string') return false;
  return PREDEFINED_AVATAR_SET.has(url.trim());
}

/**
 * Returns the lightweight WebP URL corresponding to a predefined PNG avatar URL.
 */
export function getAvatarWebpUrl(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  return AVATAR_WEBP_MAP.get(url.trim()) ?? null;
}

let avatarsPrefetched = false;

/**
 * Warms up browser memory cache with all 16 compressed WebP avatars (~135 KB total).
 */
export function prefetchPredefinedAvatars(): void {
  if (avatarsPrefetched || typeof window === 'undefined' || typeof Image === 'undefined') {
    return;
  }
  avatarsPrefetched = true;
  for (const preset of PREDEFINED_AVATARS) {
    const img = new Image();
    img.decoding = 'async';
    img.src = preset.webpUrl;
  }
}

/**
 * Returns a valid predefined avatar URL.
 * If the provided URL is not one of the 16 predefined avatars, returns the assigned
 * preset for known seed users, deterministic preset for the optional seedId, or default.
 */
export function resolvePredefinedAvatar(url?: string | null, seedId?: string | null): string {
  if (isPredefinedAvatarUrl(url)) {
    return url.trim();
  }
  if (seedId && typeof seedId === 'string' && seedId.length > 0) {
    if (SEED_USER_AVATARS[seedId]) {
      return SEED_USER_AVATARS[seedId];
    }
    let hash = 0;
    for (let i = 0; i < seedId.length; i += 1) {
      hash = (hash * 31 + seedId.charCodeAt(i)) >>> 0;
    }
    return PREDEFINED_AVATARS[hash % PREDEFINED_AVATARS.length].url;
  }
  return DEFAULT_PREDEFINED_AVATAR;
}

/**
 * Strictly clamps any user avatar selection to one of the 16 predefined avatar URLs.
 */
export function sanitizeAvatarSelection(url?: string | null, seedId?: string | null): string {
  return resolvePredefinedAvatar(url, seedId);
}

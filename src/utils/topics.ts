/**
 * KetabGap - Topic & Category Multilingual Localization Utilities
 * Maps internal topic IDs/slugs and category keys to localized labels in FA, EN, and AR.
 */

import type { SupportedLocale } from '../core/i18n/I18nContext';

export const TOPIC_PERSIAN_LABELS: Record<string, string> = {
  psychology: 'روان‌شناسی',
  philosophy: 'فلسفه',
  literature: 'ادبیات',
  history: 'تاریخ',
  art: 'هنر',
  sociology: 'جامعه‌شناسی',
  poetry: 'شعر و غزل',
  novels: 'رمان و داستان',
  novel: 'رمان و داستان',
  self_growth: 'توسعه فردی',
  'self-growth': 'توسعه فردی',
  selfgrowth: 'توسعه فردی',
  cinema: 'سینما و درام',
  science: 'علم و دانش',
  mysticism: 'عرفان',
  classic: 'ادبیات کلاسیک',
  modern: 'ادبیات معاصر',
  criticism: 'نقد ادبی',
  biography: 'زندگی‌نامه',
  economics: 'اقتصاد',
  politics: 'اندیشه سیاسی',
  music: 'موسیقی',
  theater: 'تئاتر و نمایشنامه',
  religion: 'ادیان و اسطوره',
  mythology: 'اسطوره‌شناسی',
  short_story: 'داستان کوتاه',
  fiction: 'داستان',
  nonfiction: 'غیرداستانی',
};

export const TOPIC_ENGLISH_LABELS: Record<string, string> = {
  psychology: 'Psychology',
  philosophy: 'Philosophy',
  literature: 'Literature',
  history: 'History',
  art: 'Art & Aesthetics',
  sociology: 'Sociology',
  poetry: 'Poetry & Verse',
  novels: 'Novels & Fiction',
  novel: 'Novels & Fiction',
  self_growth: 'Personal Growth',
  'self-growth': 'Personal Growth',
  selfgrowth: 'Personal Growth',
  cinema: 'Cinema & Drama',
  science: 'Science',
  mysticism: 'Mysticism',
  classic: 'Classics',
  modern: 'Contemporary Fiction',
  criticism: 'Literary Criticism',
  biography: 'Biography',
  economics: 'Economics',
  politics: 'Political Thought',
  music: 'Music',
  theater: 'Theater & Plays',
  religion: 'Religion & Myth',
  mythology: 'Mythology',
  short_story: 'Short Stories',
  fiction: 'Fiction',
  nonfiction: 'Non-Fiction',
};

export const TOPIC_ARABIC_LABELS: Record<string, string> = {
  psychology: 'علم النفس',
  philosophy: 'الفلسفة',
  literature: 'الأدب',
  history: 'التاريخ',
  art: 'الفن والجمال',
  sociology: 'علم الاجتماع',
  poetry: 'الشعر والغزل',
  novels: 'الرواية والقصة',
  novel: 'الرواية والقصة',
  self_growth: 'تطوير الذات',
  'self-growth': 'تطوير الذات',
  selfgrowth: 'تطوير الذات',
  cinema: 'السينما والدراما',
  science: 'العلوم والمعرفة',
  mysticism: 'التصوف والعرفان',
  classic: 'الأدب الكلاسيكي',
  modern: 'الأدب المعاصر',
  criticism: 'النقد الأدبي',
  biography: 'السيرة الذاتية',
  economics: 'الاقتصاد',
  politics: 'الفكر السياسي',
  music: 'الموسيقى',
  theater: 'المسرح والدراما',
  religion: 'الأديان والأساطير',
  mythology: 'علم الأساطير',
  short_story: 'القصة القصيرة',
  fiction: 'الخيال الأدبي',
  nonfiction: 'الأدب غير الروائي',
};

const PERSIAN_TO_KEY_MAP: Record<string, string> = Object.entries(TOPIC_PERSIAN_LABELS).reduce(
  (acc, [key, faLabel]) => {
    if (!acc[faLabel]) acc[faLabel] = key;
    return acc;
  },
  {} as Record<string, string>
);

export function getTopicLocalizedLabel(
  topicOrCategory?: string | null,
  locale: SupportedLocale = 'fa',
  dynamicTopics?: Array<{ id?: string; slug?: string; name?: string }>
): string {
  if (!topicOrCategory) return '';
  const trimmed = topicOrCategory.trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();
  const normalized = lower.replace(/^topic[_-]/, '');
  const underscored = normalized.replace(/-/g, '_');

  const resolvedKey =
    PERSIAN_TO_KEY_MAP[trimmed] ||
    (TOPIC_PERSIAN_LABELS[lower] ? lower : '') ||
    (TOPIC_PERSIAN_LABELS[normalized] ? normalized : '') ||
    (TOPIC_PERSIAN_LABELS[underscored] ? underscored : '');

  if (locale === 'en') {
    if (resolvedKey && TOPIC_ENGLISH_LABELS[resolvedKey]) {
      return TOPIC_ENGLISH_LABELS[resolvedKey];
    }
    if (TOPIC_ENGLISH_LABELS[lower]) return TOPIC_ENGLISH_LABELS[lower];
    if (TOPIC_ENGLISH_LABELS[underscored]) return TOPIC_ENGLISH_LABELS[underscored];
  }

  if (locale === 'ar') {
    if (resolvedKey && TOPIC_ARABIC_LABELS[resolvedKey]) {
      return TOPIC_ARABIC_LABELS[resolvedKey];
    }
    if (TOPIC_ARABIC_LABELS[lower]) return TOPIC_ARABIC_LABELS[lower];
    if (TOPIC_ARABIC_LABELS[underscored]) return TOPIC_ARABIC_LABELS[underscored];
  }

  if (locale === 'fa') {
    return getTopicPersianLabel(trimmed, dynamicTopics);
  }

  if (dynamicTopics && dynamicTopics.length > 0) {
    const matched = dynamicTopics.find(
      (t) =>
        t.id?.toLowerCase() === lower ||
        t.id?.toLowerCase() === normalized ||
        t.slug?.toLowerCase() === lower ||
        t.slug?.toLowerCase() === normalized
    );
    if (matched?.name) return matched.name;
  }

  return trimmed;
}

/**
 * Translates a topic ID, slug, or English category name to its Persian display label.
 * Also supports an optional list of dynamic topics (e.g. admin-created topics).
 */
export function getTopicPersianLabel(
  topicOrCategory?: string | null,
  dynamicTopics?: Array<{ id?: string; slug?: string; name?: string }>
): string {
  if (!topicOrCategory) return '';
  const trimmed = topicOrCategory.trim();
  if (!trimmed) return '';

  // Already contains Persian/Arabic characters
  if (/[\u0600-\u06FF]/.test(trimmed)) {
    return trimmed;
  }

  const lower = trimmed.toLowerCase();
  const normalized = lower.replace(/^topic[_-]/, '');

  if (dynamicTopics && dynamicTopics.length > 0) {
    const matched = dynamicTopics.find(
      (t) =>
        t.id?.toLowerCase() === lower ||
        t.id?.toLowerCase() === normalized ||
        t.slug?.toLowerCase() === lower ||
        t.slug?.toLowerCase() === normalized
    );
    if (matched?.name) {
      return matched.name;
    }
  }

  if (TOPIC_PERSIAN_LABELS[lower]) {
    return TOPIC_PERSIAN_LABELS[lower];
  }

  if (TOPIC_PERSIAN_LABELS[normalized]) {
    return TOPIC_PERSIAN_LABELS[normalized];
  }

  const underscored = normalized.replace(/-/g, '_');
  if (TOPIC_PERSIAN_LABELS[underscored]) {
    return TOPIC_PERSIAN_LABELS[underscored];
  }

  return trimmed;
}

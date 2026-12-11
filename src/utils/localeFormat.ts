/**
 * Locale-Aware Number, Currency, Date & Relative Time Formatting Utilities
 * Supports Persian (fa), English (en), and Arabic (ar) uniformly across Web & Android.
 */

import type { SupportedLocale } from '../core/i18n/I18nContext';
import { toPersianDigits } from './persian';

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => ARABIC_INDIC_DIGITS[parseInt(d, 10)] || d);
}

export function formatLocaleNumber(
  value: number,
  locale: SupportedLocale,
  options?: Intl.NumberFormatOptions
): string {
  try {
    if (locale === 'fa') {
      const formatted = value.toLocaleString('en-US', options);
      return toPersianDigits(formatted);
    }
    if (locale === 'ar') {
      return new Intl.NumberFormat('ar-EG', options).format(value);
    }
    return new Intl.NumberFormat('en-US', options).format(value);
  } catch {
    return String(value);
  }
}

export function formatLocaleDigits(input: string | number, locale: SupportedLocale): string {
  if (locale === 'fa') return toPersianDigits(input);
  if (locale === 'ar') return toArabicDigits(input);
  return String(input);
}

export function formatLocaleDate(
  date: string | Date | number,
  locale: SupportedLocale,
  options?: Intl.DateTimeFormatOptions
): string {
  try {
    const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
    if (Number.isNaN(d.getTime())) return String(date);

    if (locale === 'fa') {
      return new Intl.DateTimeFormat('fa-IR', {
        calendar: 'persian',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        ...options,
      }).format(d);
    }

    if (locale === 'ar') {
      return new Intl.DateTimeFormat('ar', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        ...options,
      }).format(d);
    }

    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      ...options,
    }).format(d);
  } catch {
    return String(date);
  }
}

export function formatLocaleTime(date: string | Date | number, locale: SupportedLocale): string {
  try {
    const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
    if (Number.isNaN(d.getTime())) return '';

    if (locale === 'fa') {
      const formatted = new Intl.DateTimeFormat('fa-IR', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(d);
      return toPersianDigits(formatted);
    }

    if (locale === 'ar') {
      return new Intl.DateTimeFormat('ar', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(d);
    }

    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return '';
  }
}

export function formatLocaleDateTime(date: string | Date | number, locale: SupportedLocale): string {
  const datePart = formatLocaleDate(date, locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const timePart = formatLocaleTime(date, locale);
  if (!timePart) return datePart;
  return `${datePart} · ${timePart}`;
}

export function formatLocaleRelativeTime(isoDate: string, locale: SupportedLocale): string {
  try {
    const date = new Date(isoDate);
    const diffMs = Date.now() - date.getTime();
    const diffMinutes = Math.floor(diffMs / 60000);

    if (diffMinutes < 1) {
      if (locale === 'en') return 'Just now';
      if (locale === 'ar') return 'الآن';
      return 'چند لحظه پیش';
    }
    if (diffMinutes < 60) {
      const n = formatLocaleNumber(diffMinutes, locale);
      if (locale === 'en') return `${n}m ago`;
      if (locale === 'ar') return `منذ ${n} دقيقة`;
      return `${n} دقیقه پیش`;
    }
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) {
      const n = formatLocaleNumber(diffHours, locale);
      if (locale === 'en') return `${n}h ago`;
      if (locale === 'ar') return `منذ ${n} ساعة`;
      return `${n} ساعت پیش`;
    }
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) {
      const n = formatLocaleNumber(diffDays, locale);
      if (locale === 'en') return `${n}d ago`;
      if (locale === 'ar') return `منذ ${n} يوم`;
      return `${n} روز پیش`;
    }
    return formatLocaleDate(date, locale, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function formatUsdPrice(amount: number): string {
  if (amount === 0) return '$0';
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

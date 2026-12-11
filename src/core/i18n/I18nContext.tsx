import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { fa, TranslationKeys } from './locales/fa';
import { en } from './locales/en';
import { ar } from './locales/ar';
import { appConfig } from '../config/app.config';
import { storageAdapter } from '../platform/StorageAdapter';
import { PlatformDetector } from '../platform/PlatformDetector';
import {
  formatLocaleNumber,
  formatLocaleDate,
  formatLocaleTime,
  formatLocaleDateTime,
  formatLocaleRelativeTime,
} from '../../utils/localeFormat';

export type SupportedLocale = 'fa' | 'en' | 'ar';
export type TextDirection = 'rtl' | 'ltr';

export const LOCALE_STORAGE_KEY = 'ketabgap_locale_v1';

const VALID_LOCALES: SupportedLocale[] = ['fa', 'en', 'ar'];

function isSupportedLocale(value: unknown): value is SupportedLocale {
  return typeof value === 'string' && VALID_LOCALES.includes(value as SupportedLocale);
}

function readSyncLocale(): { locale: SupportedLocale; hasSaved: boolean | null } {
  if (typeof window === 'undefined') {
    return { locale: appConfig.defaultLocale, hasSaved: true };
  }
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isSupportedLocale(raw)) {
      return { locale: raw, hasSaved: true };
    }
  } catch {
    // Ignore localStorage access failure
  }
  if (PlatformDetector.isCapacitor()) {
    return { locale: appConfig.defaultLocale, hasSaved: null };
  }
  return { locale: appConfig.defaultLocale, hasSaved: false };
}

interface I18nContextValue {
  locale: SupportedLocale;
  direction: TextDirection;
  isRtl: boolean;
  hasSelectedLocale: boolean | null;
  t: (path: string, vars?: Record<string, string | number>) => string;
  setLocale: (locale: SupportedLocale) => Promise<void>;
  selectLocale: (locale: SupportedLocale) => Promise<void>;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatDate: (date: string | Date | number, options?: Intl.DateTimeFormatOptions) => string;
  formatTime: (date: string | Date | number) => string;
  formatDateTime: (date: string | Date | number) => string;
  formatRelativeTime: (isoDate: string) => string;
}

const dictionaries: Record<SupportedLocale, TranslationKeys> = { fa, en, ar };

const I18nContext = createContext<I18nContextValue | null>(null);

function resolvePath(obj: Record<string, unknown>, path: string): unknown {
  const keys = path.split('.');
  let current: unknown = obj;
  for (const key of keys) {
    if (current && typeof current === 'object' && key in current) {
      current = (current as Record<string, unknown>)[key];
    } else {
      return undefined;
    }
  }
  return current;
}

function interpolateVars(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{{${key}}}`
  );
}

export const I18nProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const initial = readSyncLocale();
  const [locale, setLocaleState] = useState<SupportedLocale>(initial.locale);
  const [hasSelectedLocale, setHasSelectedLocale] = useState<boolean | null>(initial.hasSaved);

  const direction: TextDirection = locale === 'en' ? 'ltr' : 'rtl';
  const isRtl = direction === 'rtl';

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      document.documentElement.dir = direction;
    }
  }, [locale, direction]);

  useEffect(() => {
    let active = true;
    if (hasSelectedLocale !== null) return;
    storageAdapter
      .getItem(LOCALE_STORAGE_KEY)
      .then((saved) => {
        if (!active) return;
        if (isSupportedLocale(saved)) {
          setLocaleState(saved);
          setHasSelectedLocale(true);
          try {
            window.localStorage.setItem(LOCALE_STORAGE_KEY, saved);
          } catch {}
        } else {
          setHasSelectedLocale(false);
        }
      })
      .catch(() => {
        if (active) setHasSelectedLocale(false);
      });
    return () => {
      active = false;
    };
  }, [hasSelectedLocale]);

  const persistLocale = useCallback(async (newLocale: SupportedLocale) => {
    setLocaleState(newLocale);
    setHasSelectedLocale(true);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, newLocale);
    } catch {}
    await storageAdapter.setItem(LOCALE_STORAGE_KEY, newLocale);
  }, []);

  const setLocale = useCallback(
    async (newLocale: SupportedLocale) => {
      await persistLocale(newLocale);
    },
    [persistLocale]
  );

  const selectLocale = useCallback(
    async (newLocale: SupportedLocale) => {
      await persistLocale(newLocale);
    },
    [persistLocale]
  );

  const t = useCallback(
    (path: string, vars?: Record<string, string | number>): string => {
      const currentDict = dictionaries[locale] as unknown as Record<string, unknown>;
      const resolved = resolvePath(currentDict, path);
      if (typeof resolved === 'string') {
        return interpolateVars(resolved, vars);
      }
      const fallbackDict = dictionaries.fa as unknown as Record<string, unknown>;
      const fallback = resolvePath(fallbackDict, path);
      if (typeof fallback === 'string') {
        return interpolateVars(fallback, vars);
      }
      return path;
    },
    [locale]
  );

  const formatNumber = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) =>
      formatLocaleNumber(value, locale, options),
    [locale]
  );

  const formatDate = useCallback(
    (date: string | Date | number, options?: Intl.DateTimeFormatOptions) =>
      formatLocaleDate(date, locale, options),
    [locale]
  );

  const formatTime = useCallback(
    (date: string | Date | number) => formatLocaleTime(date, locale),
    [locale]
  );

  const formatDateTime = useCallback(
    (date: string | Date | number) => formatLocaleDateTime(date, locale),
    [locale]
  );

  const formatRelativeTime = useCallback(
    (isoDate: string) => formatLocaleRelativeTime(isoDate, locale),
    [locale]
  );

  return (
    <I18nContext.Provider
      value={{
        locale,
        direction,
        isRtl,
        hasSelectedLocale,
        t,
        setLocale,
        selectLocale,
        formatNumber,
        formatDate,
        formatTime,
        formatDateTime,
        formatRelativeTime,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
}

export function getDictionaryList(locale: SupportedLocale, path: string): string[] {
  const dict = dictionaries[locale] as unknown as Record<string, unknown>;
  const val = resolvePath(dict, path);
  if (Array.isArray(val)) return val.map(String);
  const fallback = resolvePath(dictionaries.fa as unknown as Record<string, unknown>, path);
  return Array.isArray(fallback) ? fallback.map(String) : [];
}

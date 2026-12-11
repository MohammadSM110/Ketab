import React from 'react';
import { Globe } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PlatformDetector } from '../../core/platform/PlatformDetector';
import { useI18n } from '../../core/i18n/I18nContext';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { Badge } from '../common/Badge';
import { BrandLogo } from '../ui/BrandLogo';

export const AppHeader: React.FC = () => {
  const { locale, setLocale, t } = useI18n();
  const platform = PlatformDetector.getPlatform();

  const toggleLanguage = () => {
    setLocale(locale === 'fa' ? 'en' : 'fa');
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E5DFD3] dark:border-[#2F435C] bg-[#FAF8F5]/90 dark:bg-[#141B24]/90 backdrop-blur-md px-4 sm:px-6 py-3">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
        {/* Brand & Identity */}
        <Link to="/" className="flex items-center gap-2.5 text-[#26364A] dark:text-[#F5F0E6] hover:opacity-90 transition">
          <BrandLogo size="sm" alt={t('app.name')} />
          <div>
            <span className="font-bold text-base sm:text-lg tracking-tight block">
              {t('app.name')}
            </span>
            <span className="text-[11px] text-[#758496] dark:text-[#9EAAB8] hidden sm:block">
              {t('app.tagline')}
            </span>
          </div>
        </Link>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2.5">
          <PWAInstallButton />

          <Badge variant="neutral" className="hidden sm:inline-flex font-mono text-[11px]">
            {platform}
          </Badge>

          {/* Language Switcher */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] dark:border-[#2F435C] bg-[#FFFFFF] dark:bg-[#1B2735] hover:border-[#C1A46B] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium transition"
            title="تغییر زبان / Switch Language"
          >
            <Globe className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
            <span className="uppercase font-mono text-[11px]">
              {locale === 'fa' ? 'FA' : 'EN'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};

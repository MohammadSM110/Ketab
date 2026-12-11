import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun, Menu, X, ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import { useTheme } from '../../core/theme/ThemeContext';
import { useI18n } from '../../core/i18n/I18nContext';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { BrandLogo } from '../ui/BrandLogo';

export const LandingTopBar: React.FC = () => {
  const { resolvedTheme, setThemeMode } = useTheme();
  const { direction, isRtl, t } = useI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { href: '#features', label: t('landing.navFeatures') },
    { href: '#live-preview', label: t('landing.navLive') },
    { href: '#monetization', label: t('landing.navMonetization') },
    { href: '#plans', label: t('landing.navPlans') },
    { href: '#testimonials', label: t('landing.navTestimonials') },
  ];

  const toggleTheme = () => {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const target = document.querySelector(href);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const EnterIcon = isRtl ? ArrowUpLeft : ArrowUpRight;

  return (
    <header
      className="sticky top-0 z-40 w-full bg-[#FAF8F5]/88 dark:bg-[#141B24]/88 backdrop-blur-md border-b border-[#E5DFD3]/80 dark:border-[#2F435C]/80 transition-colors duration-300"
      dir={direction}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-3 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark (moves to Left in LTR, Right in RTL) */}
        <Link
          to="/landing"
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C1A46B] rounded-xl"
          aria-label={t('app.name')}
        >
          <BrandLogo
            size="sm"
            alt={t('app.name')}
            className="shadow-sm transition-transform duration-200 group-hover:scale-[1.03]"
          />
          <span className="text-xl font-black text-[#26364A] dark:text-[#F5F0E6] tracking-tight whitespace-nowrap shrink-0">
            {t('app.name')}
          </span>
        </Link>

        {/* Zone 2: Concise Single-Line Anchor Links */}
        <nav
          aria-label={t('nav.desktopAria')}
          className="hidden lg:flex items-center gap-7 text-sm font-bold text-[#4B627F] dark:text-[#9EAAB8]"
        >
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleAnchorClick(e, item.href)}
              className="relative py-2 whitespace-nowrap shrink-0 hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition-colors duration-150 after:content-[''] after:absolute after:bottom-0 after:inset-x-0 after:h-[2px] after:rounded-full after:bg-[#C1A46B] after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-200"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Language Switcher + Theme Toggle + Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher variant="compact" />

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? t('landing.lightModeAria') : t('landing.darkModeAria')}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6] hover:border-[#C1A46B] transition cursor-pointer shrink-0"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-[18px] h-[18px] stroke-[1.9] text-[#D4BC84]" />
            ) : (
              <Moon className="w-[18px] h-[18px] stroke-[1.9]" />
            )}
          </button>

          <Link
            to="/web"
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[14px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors duration-200 shadow-sm"
          >
            <span>{t('landing.enterWeb')}</span>
            <EnterIcon className="w-4 h-4 stroke-[2]" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? t('landing.closeMenuAria') : t('landing.openMenuAria')}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#26364A] dark:text-[#F5F0E6] cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E5DFD3] dark:border-[#2F435C] bg-[#FAF8F5] dark:bg-[#141B24] px-4 py-4">
          <nav aria-label={t('nav.mainAria')} className="flex flex-col gap-2">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleAnchorClick(e, item.href)}
                className="px-3 py-2.5 rounded-xl text-sm font-bold text-[#26364A] dark:text-[#F5F0E6] hover:bg-[#F2EEE5] dark:hover:bg-[#1B2735] transition-colors"
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/web"
              onClick={() => setMobileMenuOpen(false)}
              className="sm:hidden mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] text-sm font-bold"
            >
              <span>{t('landing.enterWeb')}</span>
              <EnterIcon className="w-4 h-4 stroke-[2]" />
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
};

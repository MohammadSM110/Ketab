import React from 'react';
import { Bell, Plus, Sun, Moon, User as UserIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useNotifications } from '../../hooks/useNotifications';
import { useAuth } from '../../core/auth/AuthContext';
import { useTheme } from '../../core/theme/ThemeContext';
import { useI18n } from '../../core/i18n/I18nContext';
import { resolvePredefinedAvatar } from '../../core/config/avatars';
import { handleAvatarImgError } from '../../types';
import { BrandLogo } from '../ui/BrandLogo';

export interface WebTopNavProps {
  onOpenCreateRoom: () => void;
}

export const WebTopNav: React.FC<WebTopNavProps> = ({ onOpenCreateRoom }) => {
  const location = useLocation();
  const { unreadCount } = useNotifications();
  const { user, isAuthenticated } = useAuth();
  const { resolvedTheme, setThemeMode } = useTheme();
  const { direction, t, formatNumber } = useI18n();

  const navLinks = [
    { to: '/web', label: t('nav.home') },
    { to: '/web/explore', label: t('nav.exploreLibrary') },
    { to: '/web/topics', label: t('nav.topics') },
    { to: '/web/rooms', label: t('nav.rooms') },
    { to: '/web/monetization', label: t('nav.monetization') },
  ];

  const toggleTheme = () => {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <header
      className="sticky top-0 z-40 w-full bg-[#FAF8F5]/92 dark:bg-[#141B24]/92 backdrop-blur-md border-b border-[#E5DFD3] dark:border-[#2F435C] transition-colors duration-300"
      dir={direction}
    >
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/web"
          className="flex items-center gap-3 group focus:outline-none whitespace-nowrap shrink-0"
          aria-label={t('nav.homeAria')}
        >
          <BrandLogo
            size="md"
            alt={t('app.name')}
            className="!w-10 !h-10 !rounded-[13px] shadow-sm transition-transform duration-200 group-hover:scale-[1.03] group-active:scale-95"
          />
          <span className="text-xl font-black text-[#26364A] dark:text-[#F5F0E6] tracking-tight whitespace-nowrap shrink-0">
            {t('app.name')}
          </span>
        </Link>

        {/* Zone 2: Desktop Navigation Links */}
        <nav
          aria-label={t('nav.desktopAria')}
          className="hidden lg:flex items-center gap-7 text-sm font-bold text-[#4B627F] dark:text-[#9EAAB8]"
        >
          {navLinks.map((item) => {
            const isActive =
              item.to === '/web'
                ? location.pathname === '/web' || location.pathname === '/web/'
                : item.to === '/web/explore'
                  ? location.pathname.startsWith('/web/explore') ||
                    location.pathname.startsWith('/web/book') ||
                    location.pathname.startsWith('/web/books')
                  : item.to === '/web/topics'
                    ? location.pathname.startsWith('/web/topics') ||
                      location.pathname.startsWith('/web/topic/')
                    : location.pathname.startsWith(item.to);

            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive
                    ? 'text-[#26364A] dark:text-[#F5F0E6] font-black'
                    : 'hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
                }`}
              >
                <span>{item.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-[#C1A46B]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Actions & Primary CTA */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? t('landing.lightModeAria') : t('landing.darkModeAria')}
            title={resolvedTheme === 'dark' ? t('profile.quickLight') : t('profile.quickDark')}
            className="w-10 h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6] hover:border-[#C1A46B] transition cursor-pointer"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-[18px] h-[18px] stroke-[1.9] text-[#D4BC84]" />
            ) : (
              <Moon className="w-[18px] h-[18px] stroke-[1.9]" />
            )}
          </button>

          {/* Notifications Bell */}
          <Link
            to="/web/notifications"
            aria-label={t('nav.notifications')}
            className="relative w-10 h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6] hover:border-[#C1A46B] transition"
          >
            <Bell className="w-[18px] h-[18px] stroke-[1.9]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -start-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] font-black text-[10px] flex items-center justify-center ring-2 ring-[#FAF8F5] dark:ring-[#141B24] tabular-nums">
                {formatNumber(unreadCount)}
              </span>
            )}
          </Link>

          {/* Profile Link (hidden on < lg where BottomTabBar carries profile) */}
          <Link
            to="/web/profile"
            aria-label={t('nav.profile')}
            className="hidden lg:flex w-10 h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] items-center justify-center overflow-hidden hover:border-[#C1A46B] transition"
          >
            {isAuthenticated && user ? (
              <img
                src={resolvePredefinedAvatar(user.photoURL, user.id)}
                alt={user.displayName || t('nav.profile')}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={handleAvatarImgError}
              />
            ) : (
              <UserIcon className="w-[18px] h-[18px] stroke-[1.9] text-[#4B627F] dark:text-[#9EAAB8]" />
            )}
          </Link>

          {/* Primary Action CTA (desktop) */}
          <button
            type="button"
            onClick={onOpenCreateRoom}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-extrabold shadow-sm transition active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5] text-[#D4BC84] dark:text-[#141B24]" />
            <span>{t('nav.createGathering')}</span>
          </button>
        </div>
      </div>
    </header>
  );
};

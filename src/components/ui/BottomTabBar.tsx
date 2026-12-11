import React from 'react';
import { Home, Search, Plus, Wallet, User as UserIcon } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../core/auth/AuthContext';
import { useI18n } from '../../core/i18n/I18nContext';
import { resolvePredefinedAvatar } from '../../core/config/avatars';
import { handleAvatarImgError } from '../../types';

export type BottomNavTabId = 'home' | 'explore' | 'create' | 'monetization' | 'saved' | 'profile';

export interface BottomTabBarProps {
  activeTab?: BottomNavTabId;
  onTabChange?: (tab: BottomNavTabId) => void;
  onOpenCreateRoom?: () => void;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab: activeTabOverride,
  onTabChange,
  onOpenCreateRoom,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { direction, t } = useI18n();

  const resolveActiveTab = (): BottomNavTabId | null => {
    if (activeTabOverride) return activeTabOverride;
    const path = location.pathname;
    if (path === '/' || path === '/home') return 'home';
    if (
      path.startsWith('/explore') ||
      path.startsWith('/book') ||
      path.startsWith('/topic') ||
      path.startsWith('/books') ||
      path.startsWith('/topics')
    ) {
      return 'explore';
    }
    if (path.startsWith('/monetization')) return 'monetization';
    if (
      path.startsWith('/profile') ||
      path.startsWith('/login') ||
      path.startsWith('/register') ||
      path.startsWith('/auth')
    ) {
      return 'profile';
    }
    return null;
  };

  const currentTab = resolveActiveTab();

  const handleSelect = (tab: BottomNavTabId) => {
    if (tab === 'create') {
      if (onOpenCreateRoom) {
        onOpenCreateRoom();
      } else if (onTabChange) {
        onTabChange('create');
      } else {
        window.dispatchEvent(new CustomEvent('ketabgap:open-create-room'));
      }
      return;
    }

    if (onTabChange) {
      onTabChange(tab);
      return;
    }

    if (tab === 'home') {
      if (location.pathname === '/' || location.pathname === '/home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        navigate('/');
      }
    } else if (tab === 'explore') {
      navigate('/explore');
    } else if (tab === 'monetization') {
      navigate('/monetization');
    } else if (tab === 'profile') {
      navigate('/profile');
    }
  };

  const hasCustomAvatar = Boolean(isAuthenticated && user?.photoURL && user.photoURL.trim());

  return (
    <nav
      aria-label={t('nav.mainAria')}
      dir={direction}
      className="fixed bottom-3 sm:bottom-4 inset-x-0 z-40 px-3 sm:px-4 pointer-events-none android-hide-on-keyboard"
    >
      <div className="pointer-events-auto max-w-[440px] mx-auto h-[66px] rounded-[32px] bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 backdrop-blur-xl border border-[#E5DFD3] dark:border-[#2F435C] shadow-[0_12px_36px_-8px_rgba(38,54,74,0.16)] dark:shadow-[0_14px_38px_-8px_rgba(0,0,0,0.6)] px-2 grid grid-cols-5 items-center">
        {/* 1. Home */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          aria-current={currentTab === 'home' ? 'page' : undefined}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl whitespace-nowrap shrink-0 transition active:scale-95 cursor-pointer ${
            currentTab === 'home'
              ? 'text-[#26364A] dark:text-[#D4BC84]'
              : 'text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
          }`}
        >
          <Home
            className={`w-5 h-5 transition-transform ${
              currentTab === 'home' ? 'stroke-[2.4] scale-105' : 'stroke-[1.9]'
            }`}
          />
          <span className={`text-[10px] leading-tight ${currentTab === 'home' ? 'font-extrabold' : 'font-medium'}`}>
            {t('nav.home')}
          </span>
        </button>

        {/* 2. Explore */}
        <button
          type="button"
          onClick={() => handleSelect('explore')}
          aria-current={currentTab === 'explore' ? 'page' : undefined}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl whitespace-nowrap shrink-0 transition active:scale-95 cursor-pointer ${
            currentTab === 'explore'
              ? 'text-[#26364A] dark:text-[#D4BC84]'
              : 'text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
          }`}
        >
          <Search
            className={`w-5 h-5 transition-transform ${
              currentTab === 'explore' ? 'stroke-[2.4] scale-105' : 'stroke-[1.9]'
            }`}
          />
          <span className={`text-[10px] leading-tight ${currentTab === 'explore' ? 'font-extrabold' : 'font-medium'}`}>
            {t('nav.explore')}
          </span>
        </button>

        {/* 3. Create Room (+) — Elevated Center CTA */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => handleSelect('create')}
            aria-label={t('nav.createRoom')}
            title={t('nav.createRoom')}
            className="w-12 h-12 -mt-2 rounded-[18px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#D4BC84] dark:text-[#141B24] shadow-[0_8px_22px_-4px_rgba(38,54,74,0.4)] dark:shadow-[0_8px_22px_-4px_rgba(193,164,107,0.35)] border border-[#C1A46B]/50 dark:border-[#FAF8F5]/20 flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer shrink-0"
          >
            <Plus className="w-6 h-6 stroke-[2.6]" />
          </button>
        </div>

        {/* 4. Monetization */}
        <button
          type="button"
          onClick={() => handleSelect('monetization')}
          aria-current={currentTab === 'monetization' ? 'page' : undefined}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl whitespace-nowrap shrink-0 transition active:scale-95 cursor-pointer ${
            currentTab === 'monetization'
              ? 'text-[#26364A] dark:text-[#D4BC84]'
              : 'text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
          }`}
        >
          <Wallet
            className={`w-5 h-5 transition-transform ${
              currentTab === 'monetization' ? 'stroke-[2.4] scale-105' : 'stroke-[1.9]'
            }`}
          />
          <span className={`text-[10px] leading-tight ${currentTab === 'monetization' ? 'font-extrabold' : 'font-medium'}`}>
            {t('nav.monetization')}
          </span>
        </button>

        {/* 5. Profile */}
        <button
          type="button"
          onClick={() => handleSelect('profile')}
          aria-current={currentTab === 'profile' ? 'page' : undefined}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl whitespace-nowrap shrink-0 transition active:scale-95 cursor-pointer ${
            currentTab === 'profile'
              ? 'text-[#26364A] dark:text-[#D4BC84]'
              : 'text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
          }`}
        >
          {isAuthenticated && user ? (
            <div
              className={`w-6 h-6 rounded-full overflow-hidden border-2 transition ${
                currentTab === 'profile'
                  ? 'border-[#C1A46B] dark:border-[#D4BC84] ring-2 ring-[#C1A46B]/25'
                  : 'border-[#E5DFD3] dark:border-[#2F435C]'
              }`}
            >
              <img
                src={resolvePredefinedAvatar(user.photoURL, user.id)}
                alt={user.displayName || t('nav.profile')}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={handleAvatarImgError}
              />
            </div>
          ) : (
            <UserIcon
              className={`w-5 h-5 transition-transform ${
                currentTab === 'profile' ? 'stroke-[2.4] scale-105' : 'stroke-[1.9]'
              }`}
            />
          )}
          <span className={`text-[10px] leading-tight ${currentTab === 'profile' ? 'font-extrabold' : 'font-medium'}`}>
            {t('nav.profile')}
          </span>
        </button>
      </div>
    </nav>
  );
};

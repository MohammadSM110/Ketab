/**
 * KetabGap - Guest Access Route Guard
 * Permits guests to browse general feeds freely, while redirecting unauthenticated
 * visitors attempting to access Monetization or Live Book Rooms to the Sign-In screen
 * and preserving their exact requested destination (`returnTo`).
 */

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../core/auth/AuthContext';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { useI18n } from '../../core/i18n/I18nContext';

export interface GuestAuthGateProps {
  children: React.ReactElement;
}

export const GuestAuthGate: React.FC<GuestAuthGateProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const { locale, direction } = useI18n();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        dir={direction}
        className="min-h-[60vh] flex flex-col items-center justify-center gap-3 bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6]"
      >
        <LoadingSpinner />
        <p className="text-xs font-bold text-[#4B627F] dark:text-[#9EAAB8]">
          {locale === 'en'
            ? 'Checking account status...'
            : locale === 'ar'
              ? 'جارٍ التحقق من حالة الحساب...'
              : 'در حال بررسی وضعیت حساب کاربری...'}
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    const intendedPath = `${location.pathname}${location.search}${location.hash}`;
    const isWebRoute = location.pathname.startsWith('/web');
    const loginBase = isWebRoute ? '/web/login' : '/login';
    const target = `${loginBase}?returnTo=${encodeURIComponent(intendedPath)}`;
    return <Navigate to={target} replace />;
  }

  return children;
};

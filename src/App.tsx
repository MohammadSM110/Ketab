/**
 * KetabGap - Root Application Component
 * Unified Entry Point for Web, PWA, and Android
 */

import React, { useEffect, useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { IonApp } from '@ionic/react';
import { I18nProvider, useI18n } from './core/i18n/I18nContext';
import { ThemeProvider } from './core/theme/ThemeContext';
import { AuthProvider } from './core/auth/AuthContext';
import { UserProvider } from './core/user/UserContext';
import { PublicProfileProvider } from './core/user/PublicProfileContext';
import { PublicProfileOverlay } from './components/profile/PublicProfileOverlay';
import { HostResponsibilityModal } from './components/modals/HostResponsibilityModal';
import { GuestAuthGate } from './components/auth/GuestAuthGate';
import { IntroOnboarding } from './components/onboarding/IntroOnboarding';
import { LanguageSelectionGate } from './components/onboarding/LanguageSelectionGate';
import { OnboardingService } from './services/onboarding.service';
import { AppLayout } from './components/layout/AppLayout';
import { WebLayout } from './components/web/WebLayout';
import { initAndroidLifecycleBridge } from './core/platform/AndroidLifecycleBridge';
import { CrossPlatformPushAdapter } from './core/platform/PushAdapter';
import { HomePage } from './pages/HomePage';
import { WebHomePage } from './pages/WebHomePage';
import { TopicsPage } from './pages/TopicsPage';
import { BooksPage } from './pages/BooksPage';
import { RoomsPage } from './pages/RoomsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ActivityHistoryPage } from './pages/ActivityHistoryPage';
import { LoginPage } from './pages/LoginPage';
import { LiveRoomPage } from './pages/LiveRoomPage';
import { ExplorePage } from './pages/ExplorePage';
import { BookDetailsPage } from './pages/BookDetailsPage';
import { TopicDetailsPage } from './pages/TopicDetailsPage';
import { MonetizationPage } from './pages/MonetizationPage';
import { OperatorReviewPage } from './pages/OperatorReviewPage';
import { AdminMonetizationPage } from './pages/AdminMonetizationPage';
import { AdminControlCenterPage } from './pages/AdminControlCenterPage';
import { PublicProfilePage } from './pages/PublicProfilePage';
import { LandingPage } from './pages/LandingPage';
import { logger } from './core/logger/logger';

interface ErrorBoundaryState {
  hasError: boolean;
}

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    logger.error('RootErrorBoundary', 'Unhandled UI exception caught', {
      message: error?.message,
      componentStack: info?.componentStack,
    });
  }

  render() {
    if (this.state.hasError) {
      const lang = typeof document !== 'undefined' ? document.documentElement.lang : 'fa';
      const isEn = lang === 'en';
      const isAr = lang === 'ar';
      return (
        <div
          dir={isEn ? 'ltr' : 'rtl'}
          className="min-h-screen flex items-center justify-center p-6 bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6]"
        >
          <div className="max-w-sm w-full rounded-[28px] p-6 bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] text-center space-y-4 shadow-md">
            <h1 className="text-lg font-black">
              {isEn
                ? 'Something went wrong'
                : isAr
                  ? 'حدث خطأ غير متوقع'
                  : 'خطای غیرمنتظره‌ای رخ داد'}
            </h1>
            <p className="text-xs text-[#4B627F] dark:text-[#9EAAB8] leading-relaxed">
              {isEn
                ? 'Please reload the app to recover cleanly.'
                : isAr
                  ? 'يرجى إعادة تحميل التطبيق للمتابعة.'
                  : 'لطفاً برنامه را مجدداً بارگذاری کنید.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-[18px] bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] text-sm font-black cursor-pointer"
            >
              {isEn ? 'Reload' : isAr ? 'إعادة التحميل' : 'بارگذاری مجدد'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const NavigationBridge: React.FC = () => {
  const navigate = useNavigate();
  useEffect(() => {
    initAndroidLifecycleBridge();
    const pendingUrl = CrossPlatformPushAdapter.consumePendingActionUrl();
    if (pendingUrl && pendingUrl.startsWith('/')) {
      navigate(pendingUrl);
    }
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ url?: string }>).detail;
      if (detail?.url && detail.url.startsWith('/')) {
        navigate(detail.url);
      }
    };
    window.addEventListener('ketabgap:navigate', handler);
    return () => window.removeEventListener('ketabgap:navigate', handler);
  }, [navigate]);
  return null;
};

const AdminSurfaceWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { locale, direction } = useI18n();
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = 'fa';
      document.documentElement.dir = 'rtl';
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.documentElement.lang = locale;
        document.documentElement.dir = direction;
      }
    };
  }, [locale, direction]);

  return (
    <div dir="rtl" lang="fa" data-admin-surface="true" className="min-h-screen">
      {children}
    </div>
  );
};

const FirstLaunchOnboardingGate: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { hasSelectedLocale } = useI18n();
  const [isEligibleDevice, setIsEligibleDevice] = useState<boolean>(() =>
    OnboardingService.shouldShowOnboardingForPlatform(location.pathname)
  );
  const [introCompleted, setIntroCompleted] = useState<boolean | null>(() =>
    OnboardingService.hasCompletedIntroSync()
  );

  useEffect(() => {
    const evaluateEligibility = () => {
      setIsEligibleDevice(
        OnboardingService.shouldShowOnboardingForPlatform(location.pathname)
      );
    };

    evaluateEligibility();

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(OnboardingService.PHONE_WEB_MEDIA_QUERY);
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', evaluateEligibility);
      return () => mediaQuery.removeEventListener('change', evaluateEligibility);
    }
    mediaQuery.addListener(evaluateEligibility);
    return () => mediaQuery.removeListener(evaluateEligibility);
  }, [location.pathname]);

  useEffect(() => {
    if (!isEligibleDevice || introCompleted !== null) return;
    let active = true;
    OnboardingService.hasCompletedIntro()
      .then((done) => {
        if (active) setIntroCompleted(done);
      })
      .catch(() => {
        if (active) setIntroCompleted(false);
      });
    return () => {
      active = false;
    };
  }, [isEligibleDevice, introCompleted]);

  const handleCompleteAuth = useCallback(async () => {
    await OnboardingService.markIntroCompleted('completed');
    setIntroCompleted(true);
    if (
      location.pathname === '/login' ||
      location.pathname === '/auth' ||
      location.pathname === '/register'
    ) {
      navigate('/', { replace: true });
    }
  }, [location.pathname, navigate]);

  const handleSkipSignIn = useCallback(async () => {
    await OnboardingService.markIntroCompleted('skipped');
    setIntroCompleted(true);
    if (location.pathname !== '/') {
      navigate('/', { replace: true });
    }
  }, [location.pathname, navigate]);

  if (!isEligibleDevice) {
    return <>{children}</>;
  }

  if (introCompleted === null || hasSelectedLocale === null) {
    return (
      <div className="min-h-screen bg-[#F2EEE5] dark:bg-[#141B24] transition-colors duration-300" />
    );
  }

  if (!introCompleted) {
    if (!hasSelectedLocale) {
      return <LanguageSelectionGate onComplete={() => {}} />;
    }
    return (
      <IntroOnboarding
        onCompleteAuth={handleCompleteAuth}
        onSkipSignIn={handleSkipSignIn}
      />
    );
  }

  return <>{children}</>;
};

export default function App() {
  return (
    <IonApp>
      <I18nProvider>
        <ThemeProvider>
          <AuthProvider>
            <UserProvider>
              <PublicProfileProvider>
                <RootErrorBoundary>
                <BrowserRouter>
                  <NavigationBridge />
                  <PublicProfileOverlay />
                  <HostResponsibilityModal />
                  <FirstLaunchOnboardingGate>
                  <Routes>
                  {/* Standalone Landing Page */}
                  <Route path="/landing" element={<LandingPage />} />
                  <Route path="/landing/*" element={<LandingPage />} />

                  {/* Standalone Desktop-First Admin Control Center (Locked Persian RTL) */}
                  <Route path="/admin" element={<AdminSurfaceWrapper><AdminControlCenterPage /></AdminSurfaceWrapper>} />
                  <Route path="/admin/*" element={<AdminSurfaceWrapper><AdminControlCenterPage /></AdminSurfaceWrapper>} />

                  {/* Standalone Live Audio Room (Clubhouse / Spaces style) - Protected from Guest entry */}
                  <Route path="/room/:roomId" element={<GuestAuthGate><LiveRoomPage /></GuestAuthGate>} />
                  <Route path="/room/live" element={<GuestAuthGate><LiveRoomPage /></GuestAuthGate>} />
                  <Route path="/room" element={<GuestAuthGate><LiveRoomPage /></GuestAuthGate>} />

                  {/* Standalone Desktop Web Live Audio Room - Protected from Guest entry */}
                  <Route path="/web/room/:roomId" element={<GuestAuthGate><LiveRoomPage /></GuestAuthGate>} />
                  <Route path="/web/room/live" element={<GuestAuthGate><LiveRoomPage /></GuestAuthGate>} />
                  <Route path="/web/room" element={<GuestAuthGate><LiveRoomPage /></GuestAuthGate>} />

                  {/* Desktop Web Experience Layout (/web/*) */}
                  <Route path="/web" element={<WebLayout />}>
                    <Route index element={<WebHomePage />} />
                    <Route path="home" element={<Navigate to="/web" replace />} />
                    <Route path="explore" element={<ExplorePage />} />
                    <Route path="user/:userId" element={<PublicProfilePage />} />
                    <Route path="book/:bookId" element={<BookDetailsPage />} />
                    <Route path="topic/:topicId" element={<TopicDetailsPage />} />
                    <Route path="topics" element={<TopicsPage />} />
                    <Route path="books" element={<BooksPage />} />
                    <Route path="rooms" element={<RoomsPage />} />
                    <Route path="monetization" element={<GuestAuthGate><MonetizationPage /></GuestAuthGate>} />
                    <Route path="notifications" element={<NotificationsPage />} />
                    <Route path="profile" element={<ProfilePage />} />
                    <Route path="profile/history" element={<ActivityHistoryPage />} />
                    <Route path="login" element={<LoginPage />} />
                    <Route path="register" element={<LoginPage />} />
                    <Route path="auth" element={<LoginPage />} />
                    <Route path="*" element={<Navigate to="/web" replace />} />
                  </Route>

                  {/* Main App Layout (Mobile / Default) */}
                  <Route path="/" element={<AppLayout />}>
                    <Route index element={<HomePage />} />
                    <Route path="home" element={<Navigate to="/" replace />} />
                    <Route path="explore" element={<ExplorePage />} />
                    <Route path="user/:userId" element={<PublicProfilePage />} />
                    <Route path="book/:bookId" element={<BookDetailsPage />} />
                    <Route path="topic/:topicId" element={<TopicDetailsPage />} />
                    <Route path="topics" element={<TopicsPage />} />
                    <Route path="books" element={<BooksPage />} />
                    <Route path="rooms" element={<RoomsPage />} />
                    <Route path="monetization" element={<GuestAuthGate><MonetizationPage /></GuestAuthGate>} />
                    <Route path="monetization/operator" element={<GuestAuthGate><AdminSurfaceWrapper><OperatorReviewPage /></AdminSurfaceWrapper></GuestAuthGate>} />
                    <Route path="monetization/admin" element={<GuestAuthGate><AdminSurfaceWrapper><AdminMonetizationPage /></AdminSurfaceWrapper></GuestAuthGate>} />
                    <Route path="notifications" element={<NotificationsPage />} />
                    <Route path="profile" element={<ProfilePage />} />
                    <Route path="profile/history" element={<ActivityHistoryPage />} />
                    <Route path="login" element={<LoginPage />} />
                    <Route path="register" element={<LoginPage />} />
                    <Route path="auth" element={<LoginPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Routes>
                </FirstLaunchOnboardingGate>
              </BrowserRouter>
              </RootErrorBoundary>
              </PublicProfileProvider>
            </UserProvider>
          </AuthProvider>
        </ThemeProvider>
      </I18nProvider>
    </IonApp>
  );
}

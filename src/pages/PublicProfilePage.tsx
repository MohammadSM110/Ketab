/**
 * KetabGap - Full-Screen Public Profile Route Page (/user/:userId & /web/user/:userId)
 * Handles direct URL navigation, deep links, or page refreshes cleanly.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCurrentUser } from '../core/user/UserContext';
import { usePublicProfile } from '../core/user/PublicProfileContext';
import { PublicProfileContent } from '../components/profile/PublicProfileContent';
import { PublicProfileService } from '../services/publicProfile.service';
import { PublicUserProfile } from '../types/user';
import { useWebRoute } from '../utils/webRoute';
import { useI18n } from '../core/i18n/I18nContext';

export const PublicProfilePage: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { webPath } = useWebRoute();
  const { locale, direction } = useI18n();
  const { currentUser } = useCurrentUser();
  const {
    playingRecordingId,
    isAudioPlaying,
    toggleRecordingPlayback,
    stopAudioPlayback,
  } = usePublicProfile();

  const decodedUserId = userId ? decodeURIComponent(userId) : '';
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isTogglingNotifyMe, setIsTogglingNotifyMe] = useState(false);
  const [notifyHint, setNotifyHint] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!decodedUserId) {
      setIsLoading(false);
      setError(
        locale === 'en'
          ? 'Invalid user ID.'
          : locale === 'ar'
            ? 'معرّف المستخدم غير صالح.'
            : 'شناسه کاربر نامعتبر است.'
      );
      return;
    }

    setIsLoading(true);
    setError(null);
    PublicProfileService.getPublicProfile(decodedUserId, currentUser?.id)
      .then((fetched) => {
        if (!active) return;
        if (!fetched) {
          setError(
            locale === 'en'
              ? 'Public profile not found.'
              : locale === 'ar'
                ? 'لم يتم العثور على الملف الشخصي العام.'
                : 'اطلاعات پروفایل عمومی این کاربر یافت نشد.'
          );
          setProfile(null);
        } else {
          setProfile(fetched);
        }
      })
      .catch(() => {
        if (active) {
          setError(
            locale === 'en'
              ? 'Could not load public profile.'
              : locale === 'ar'
                ? 'تعذر تحميل الملف الشخصي العام.'
                : 'خطا در دریافت اطلاعات پروفایل عمومی'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      stopAudioPlayback();
    };
  }, [currentUser?.id, decodedUserId, locale, stopAudioPlayback]);

  const handleToggleNotifyMe = useCallback(async () => {
    const targetId = profile?.id || decodedUserId;
    if (!targetId || isTogglingNotifyMe || targetId === currentUser?.id) return;

    const nextEnabled = !profile?.viewerNotifyMeEnabled;
    setIsTogglingNotifyMe(true);
    setNotifyHint(null);
    try {
      const res = await PublicProfileService.setHostAlert(
        targetId,
        nextEnabled,
        currentUser?.id
      );
      setProfile((prev) =>
        prev ? { ...prev, viewerNotifyMeEnabled: res.isSubscribed } : prev
      );
      if (res.isSubscribed) {
        setNotifyHint(
          res.permissionStatus === 'denied'
            ? locale === 'en'
              ? 'In-app alert enabled, though device push permission is blocked.'
              : locale === 'ar'
                ? 'تم تفعيل التنبيه داخل التطبيق، لكن إذن إشعارات الجهاز محظور.'
                : 'هشدار درون‌برنامه‌ای فعال شد، اما مجوز اعلان دستگاه مسدود است؛ می‌توانید از تنظیمات مرورگر یا گوشی آن را فعال کنید.'
            : locale === 'en'
              ? 'You will be notified when this host opens a live salon.'
              : locale === 'ar'
                ? 'سيتم إشعارك عندما يبدأ هذا المضيف جلسة مباشرة.'
                : 'هنگام شروع هم‌نشینی زنده توسط این میزبان، به شما اطلاع داده می‌شود.'
        );
      } else {
        setNotifyHint(
          locale === 'en'
            ? 'Host live alerts disabled.'
            : locale === 'ar'
              ? 'تم إيقاف تنبيهات بدء المجالس لهذا المضيف.'
              : 'اطلاع‌رسانی شروع روم‌های این کاربر غیرفعال شد.'
        );
      }
    } finally {
      setIsTogglingNotifyMe(false);
    }
  }, [currentUser?.id, decodedUserId, isTogglingNotifyMe, locale, profile?.id, profile?.viewerNotifyMeEnabled]);

  const resolvedId = profile?.id || decodedUserId;
  const isOwnProfile = Boolean(resolvedId && currentUser?.id && resolvedId === currentUser.id);

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#1B2735]" dir={direction}>
      <PublicProfileContent
        mode="expanded"
        isStandalonePage
        targetUser={{ id: decodedUserId }}
        profile={profile}
        isLoading={isLoading}
        error={error}
        isOwnProfile={isOwnProfile}
        isTogglingNotifyMe={isTogglingNotifyMe}
        notifyHint={notifyHint}
        playingRecordingId={playingRecordingId}
        isAudioPlaying={isAudioPlaying}
        onClose={() => {
          stopAudioPlayback();
          if (window.history.length > 1) {
            navigate(-1);
          } else {
            navigate(webPath('/explore'));
          }
        }}
        onToggleNotifyMe={handleToggleNotifyMe}
        onToggleRecording={toggleRecordingPlayback}
        onNavigateToBook={(bookId) => {
          stopAudioPlayback();
          navigate(webPath(`/book/${bookId}`));
        }}
      />
    </div>
  );
};

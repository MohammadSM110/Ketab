/**
 * KetabGap - Public User Profile Viewer Context
 * Manages the seamless Quick-Preview Modal -> Smooth Full-Screen Expansion flow,
 * preserving loaded profile data, audio playback, and URL history without hard reloads.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { resolveApiUrl } from '../../core/config/app.config';
import { PublicProfileService } from '../../services/publicProfile.service';
import {
  PublicUserProfile,
  PublicVoiceRecordingItem,
} from '../../types/user';
import { useCurrentUser } from './UserContext';

export interface PublicProfileSeedTarget {
  id: string;
  displayName?: string;
  username?: string;
  photoURL?: string | null;
  bio?: string;
}

export type PublicProfileViewMode = 'preview' | 'expanded';

interface PublicProfileContextValue {
  isOpen: boolean;
  mode: PublicProfileViewMode;
  targetUser: PublicProfileSeedTarget | null;
  profile: PublicUserProfile | null;
  isLoading: boolean;
  error: string | null;
  isTogglingNotifyMe: boolean;
  notifyHint: string | null;
  playingRecordingId: string | null;
  isAudioPlaying: boolean;
  openPublicProfile: (
    target: PublicProfileSeedTarget,
    options?: { mode?: PublicProfileViewMode; pushUrl?: boolean }
  ) => void;
  expandToFullScreen: () => void;
  collapseToPreview: () => void;
  closePublicProfile: () => void;
  toggleNotifyMe: () => Promise<void>;
  toggleRecordingPlayback: (recording: PublicVoiceRecordingItem) => void;
  stopAudioPlayback: () => void;
}

const PublicProfileContext = createContext<PublicProfileContextValue | null>(null);

export const PublicProfileProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { currentUser } = useCurrentUser();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<PublicProfileViewMode>('preview');
  const [targetUser, setTargetUser] = useState<PublicProfileSeedTarget | null>(null);
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isTogglingNotifyMe, setIsTogglingNotifyMe] = useState(false);
  const [notifyHint, setNotifyHint] = useState<string | null>(null);

  // Persistent audio playback across modal -> full-screen morph
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingRecordingId, setPlayingRecordingId] = useState<string | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const returnUrlRef = useRef<string | null>(null);

  const stopAudioPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    setPlayingRecordingId(null);
    setIsAudioPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
    };
  }, []);

  const loadProfileData = useCallback(
    async (userIdOrUsername: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const fetched = await PublicProfileService.getPublicProfile(
          userIdOrUsername,
          currentUser?.id
        );
        if (!fetched) {
          setError('اطلاعات پروفایل عمومی این کاربر یافت نشد.');
        } else {
          setProfile(fetched);
        }
      } catch {
        setError('خطا در دریافت اطلاعات پروفایل عمومی');
      } finally {
        setIsLoading(false);
      }
    },
    [currentUser?.id]
  );

  const openPublicProfile = useCallback(
    (
      target: PublicProfileSeedTarget,
      options?: { mode?: PublicProfileViewMode; pushUrl?: boolean }
    ) => {
      if (!target?.id) return;
      const initialMode = options?.mode || 'preview';

      if (targetUser?.id !== target.id) {
        stopAudioPlayback();
        setProfile(null);
        setNotifyHint(null);
      }

      setTargetUser(target);
      setMode(initialMode);
      setIsOpen(true);

      if (options?.pushUrl && typeof window !== 'undefined') {
        const isWeb = window.location.pathname.startsWith('/web');
        const nextPath = `${isWeb ? '/web' : ''}/user/${encodeURIComponent(target.id)}`;
        if (window.location.pathname !== nextPath) {
          returnUrlRef.current = window.location.pathname + window.location.search;
          window.history.pushState({ publicProfileOverlay: target.id }, '', nextPath);
        }
      }

      loadProfileData(target.id);
    },
    [loadProfileData, stopAudioPlayback, targetUser?.id]
  );

  const expandToFullScreen = useCallback(() => {
    setMode('expanded');
    const resolvedId = profile?.id || targetUser?.id;
    if (resolvedId && typeof window !== 'undefined') {
      const isWeb = window.location.pathname.startsWith('/web');
      const nextPath = `${isWeb ? '/web' : ''}/user/${encodeURIComponent(resolvedId)}`;
      if (window.location.pathname !== nextPath) {
        returnUrlRef.current = window.location.pathname + window.location.search;
        window.history.pushState({ publicProfileOverlay: resolvedId }, '', nextPath);
      }
    }
  }, [profile?.id, targetUser?.id]);

  const collapseToPreview = useCallback(() => {
    setMode('preview');
    if (typeof window !== 'undefined' && returnUrlRef.current) {
      const targetReturn = returnUrlRef.current;
      returnUrlRef.current = null;
      window.history.replaceState({}, '', targetReturn);
    }
  }, []);

  const closePublicProfile = useCallback(() => {
    setIsOpen(false);
    setNotifyHint(null);
    stopAudioPlayback();
    if (typeof window !== 'undefined' && returnUrlRef.current) {
      const targetReturn = returnUrlRef.current;
      returnUrlRef.current = null;
      window.history.replaceState({}, '', targetReturn);
    }
  }, [stopAudioPlayback]);

  // Support browser / Android hardware back button cleanly when overlay is expanded
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      if (isOpen) {
        if (mode === 'expanded' && returnUrlRef.current === null) {
          setIsOpen(false);
          stopAudioPlayback();
        } else {
          setIsOpen(false);
          stopAudioPlayback();
          returnUrlRef.current = null;
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isOpen, mode, stopAudioPlayback]);

  const toggleNotifyMe = useCallback(async () => {
    const resolvedTargetId = profile?.id || targetUser?.id;
    if (!resolvedTargetId || isTogglingNotifyMe) return;
    if (resolvedTargetId === currentUser?.id) return;

    const currentEnabled = Boolean(profile?.viewerNotifyMeEnabled);
    const nextEnabled = !currentEnabled;

    setIsTogglingNotifyMe(true);
    setNotifyHint(null);
    try {
      const result = await PublicProfileService.setHostAlert(
        resolvedTargetId,
        nextEnabled,
        currentUser?.id
      );

      setProfile((prev) =>
        prev ? { ...prev, viewerNotifyMeEnabled: result.isSubscribed } : prev
      );

      if (result.isSubscribed) {
        if (result.permissionStatus === 'denied') {
          setNotifyHint(
            'هشدار درون‌برنامه‌ای فعال شد، اما مجوز اعلان دستگاه مسدود است؛ می‌توانید از تنظیمات مرورگر یا گوشی آن را فعال کنید.'
          );
        } else {
          setNotifyHint('هنگام شروع هم‌نشینی زنده توسط این میزبان، به شما اطلاع داده می‌شود.');
        }
      } else {
        setNotifyHint('اطلاع‌رسانی شروع روم‌های این کاربر غیرفعال شد.');
      }
    } finally {
      setIsTogglingNotifyMe(false);
    }
  }, [currentUser?.id, isTogglingNotifyMe, profile?.id, profile?.viewerNotifyMeEnabled, targetUser?.id]);

  const toggleRecordingPlayback = useCallback(
    (recording: PublicVoiceRecordingItem) => {
      if (!recording?.audioUrl) return;
      if (playingRecordingId === recording.id && audioRef.current) {
        if (audioRef.current.paused) {
          audioRef.current.play().then(() => setIsAudioPlaying(true)).catch(() => {});
        } else {
          audioRef.current.pause();
          setIsAudioPlaying(false);
        }
        return;
      }

      if (!audioRef.current) {
        audioRef.current = new Audio();
        audioRef.current.addEventListener('ended', () => {
          setIsAudioPlaying(false);
          setPlayingRecordingId(null);
        });
        audioRef.current.addEventListener('pause', () => {
          setIsAudioPlaying(false);
        });
        audioRef.current.addEventListener('play', () => {
          setIsAudioPlaying(true);
        });
      }

      audioRef.current.src = resolveApiUrl(recording.audioUrl);
      setPlayingRecordingId(recording.id);
      audioRef.current
        .play()
        .then(() => setIsAudioPlaying(true))
        .catch(() => {
          setIsAudioPlaying(false);
        });
    },
    [playingRecordingId]
  );

  return (
    <PublicProfileContext.Provider
      value={{
        isOpen,
        mode,
        targetUser,
        profile,
        isLoading,
        error,
        isTogglingNotifyMe,
        notifyHint,
        playingRecordingId,
        isAudioPlaying,
        openPublicProfile,
        expandToFullScreen,
        collapseToPreview,
        closePublicProfile,
        toggleNotifyMe,
        toggleRecordingPlayback,
        stopAudioPlayback,
      }}
    >
      {children}
    </PublicProfileContext.Provider>
  );
};

export function usePublicProfile() {
  const ctx = useContext(PublicProfileContext);
  if (!ctx) {
    throw new Error('usePublicProfile must be used within PublicProfileProvider');
  }
  return ctx;
}

/**
 * KetabGap - Public Profile Overlay (Modal Quick-Preview -> Seamless Full-Screen Expansion)
 * Preserves loaded profile content and audio playback across the layout transition without hard page reloads.
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useCurrentUser } from '../../core/user/UserContext';
import { usePublicProfile } from '../../core/user/PublicProfileContext';
import { useWebRoute } from '../../utils/webRoute';
import { PublicProfileContent } from './PublicProfileContent';

export const PublicProfileOverlay: React.FC = () => {
  const navigate = useNavigate();
  const { webPath } = useWebRoute();
  const { currentUser } = useCurrentUser();
  const {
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
    expandToFullScreen,
    collapseToPreview,
    closePublicProfile,
    toggleNotifyMe,
    toggleRecordingPlayback,
  } = usePublicProfile();

  const resolvedId = profile?.id || targetUser?.id;
  const isOwnProfile = Boolean(resolvedId && currentUser?.id && resolvedId === currentUser.id);
  const isExpanded = mode === 'expanded';

  return (
    <AnimatePresence>
      {isOpen && targetUser && (
        <motion.div
          key="public-profile-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (!isExpanded && e.target === e.currentTarget) {
              closePublicProfile();
            }
          }}
          className={`fixed inset-0 z-[60] flex ${
            isExpanded
              ? 'items-stretch justify-stretch p-0 bg-[#FAF8F5] dark:bg-[#1B2735]'
              : 'items-end sm:items-center justify-center p-0 sm:p-4 bg-[#141B24]/60 backdrop-blur-xs'
          }`}
        >
          <motion.div
            key="public-profile-surface"
            layout
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className={
              isExpanded
                ? 'w-full h-full overflow-hidden flex flex-col bg-[#FAF8F5] dark:bg-[#1B2735]'
                : 'w-full max-w-md max-h-[88vh] rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl border border-[#E5DFD3] dark:border-[#2F435C] flex flex-col bg-[#FAF8F5] dark:bg-[#1B2735]'
            }
          >
            <PublicProfileContent
              mode={mode}
              targetUser={targetUser}
              profile={profile}
              isLoading={isLoading}
              error={error}
              isOwnProfile={isOwnProfile}
              isTogglingNotifyMe={isTogglingNotifyMe}
              notifyHint={notifyHint}
              playingRecordingId={playingRecordingId}
              isAudioPlaying={isAudioPlaying}
              onExpand={expandToFullScreen}
              onCollapse={collapseToPreview}
              onClose={closePublicProfile}
              onToggleNotifyMe={toggleNotifyMe}
              onToggleRecording={toggleRecordingPlayback}
              onNavigateToBook={(bookId) => {
                closePublicProfile();
                navigate(webPath(`/book/${bookId}`));
              }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/**
 * KetabGap - HostProfileModal Bridge
 * Delegates seamlessly to the real PublicProfileContext (Quick-Preview Modal -> Full-Screen Profile),
 * replacing legacy mock stats and follow controls with authentic database-backed profiles.
 */

import React, { useEffect } from 'react';
import { UserSnapshot } from '../../types';
import { usePublicProfile } from '../../core/user/PublicProfileContext';

interface HostProfileModalProps {
  hostUser: (UserSnapshot & { bio?: string }) | null;
  isOpen: boolean;
  onClose: () => void;
}

export const HostProfileModal: React.FC<HostProfileModalProps> = ({
  hostUser,
  isOpen,
  onClose,
}) => {
  const { openPublicProfile } = usePublicProfile();

  useEffect(() => {
    if (isOpen && hostUser?.id) {
      openPublicProfile(
        {
          id: hostUser.id,
          displayName: hostUser.displayName,
          username: hostUser.username,
          photoURL: hostUser.photoURL,
          bio: hostUser.bio,
        },
        { mode: 'preview' }
      );
      onClose();
    }
  }, [hostUser, isOpen, onClose, openPublicProfile]);

  return null;
};

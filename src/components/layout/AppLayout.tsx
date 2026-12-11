import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { OfflineIndicator } from '../pwa/OfflineIndicator';
import { BotanicalEditorialBackground } from './BotanicalEditorialBackground';
import { BottomTabBar } from '../ui/BottomTabBar';
import { CreateRoomModal } from '../modals/CreateRoomModal';
import { RoomService } from '../../services/room.service';
import { useCurrentUser } from '../../core/user/UserContext';
import { useAuth } from '../../core/auth/AuthContext';
import { useI18n } from '../../core/i18n/I18nContext';

export const AppLayout: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useCurrentUser();
  const { user, isAuthenticated } = useAuth();
  const { direction, t } = useI18n();
  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const openHandler = () => setIsCreateRoomOpen(true);
    window.addEventListener('ketabgap:open-create-room', openHandler);
    return () => window.removeEventListener('ketabgap:open-create-room', openHandler);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  return (
    <div
      className="relative min-h-screen bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] flex flex-col font-sans overflow-x-hidden selection:bg-[#C1A46B]/25 selection:text-[#26364A] dark:selection:text-[#F5F0E6] transition-colors duration-300"
      dir={direction}
    >
      {/* Subtle Top Header Warm Gold Radiance fading into Warm Bone / Dark Ink Canvas */}
      <BotanicalEditorialBackground />

      {/* Global Toast Notification for Shell-Level Actions */}
      {toastMessage && (
        <div className="fixed top-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-[#26364A] dark:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C1A46B]/50">
            <Sparkles className="w-4 h-4 text-[#D4BC84]" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <main className="relative z-10 flex-1 w-full">
        <Outlet />
      </main>

      {/* Persistent 5-Item Floating Capsule Navigation */}
      <BottomTabBar onOpenCreateRoom={() => setIsCreateRoomOpen(true)} />

      {/* Shell-Level Create Room Modal triggered from the center '+' dock button */}
      <CreateRoomModal
        isOpen={isCreateRoomOpen}
        onClose={() => setIsCreateRoomOpen(false)}
        onCreateRoom={(newRoom) => {
          const activeUser = isAuthenticated && user ? user : currentUser;
          const created = RoomService.createRoom({
            ...newRoom,
            creatorId: activeUser.id,
            hostUser: {
              id: activeUser.id,
              displayName: activeUser.displayName,
              username: activeUser.username,
              photoURL: activeUser.photoURL,
            },
          });
          setIsCreateRoomOpen(false);
          window.dispatchEvent(new CustomEvent('ketabgap:rooms-updated'));
          if (created.status === 'live') {
            navigate(`/room/${created.id}`);
          } else {
            showToast(t('home.roomCreatedToast'));
          }
        }}
      />

      <OfflineIndicator />
    </div>
  );
};

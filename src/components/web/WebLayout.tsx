import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { WebTopNav } from './WebTopNav';
import { BottomTabBar } from '../ui/BottomTabBar';
import { CreateRoomModal } from '../modals/CreateRoomModal';
import { OfflineIndicator } from '../pwa/OfflineIndicator';
import { RoomService } from '../../services/room.service';
import { useCurrentUser } from '../../core/user/UserContext';
import { useAuth } from '../../core/auth/AuthContext';
import { useI18n } from '../../core/i18n/I18nContext';

export const WebLayout: React.FC = () => {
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
      {/* Subtle Warm Editorial Paper Atmosphere */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_85%_40%_at_50%_0%,rgba(193,164,107,0.16)_0%,rgba(242,238,229,0.2)_55%,transparent_85%)] dark:bg-[radial-gradient(ellipse_80%_40%_at_50%_0%,rgba(193,164,107,0.08)_0%,transparent_75%)]"
      />

      {/* Global Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 inset-x-0 z-50 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-[#26364A] dark:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C1A46B]/50">
            <Sparkles className="w-4 h-4 text-[#D4BC84]" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Editorial Desktop / Tablet Top Navigation */}
      <WebTopNav onOpenCreateRoom={() => setIsCreateRoomOpen(true)} />

      {/* Main Content Viewport */}
      <main className="relative z-10 flex-1 w-full">
        <Outlet />
      </main>

      {/* Mobile & Tablet Fallback Navigation (Hidden on Desktop lg+) */}
      <div className="lg:hidden">
        <BottomTabBar
          onOpenCreateRoom={() => setIsCreateRoomOpen(true)}
          onTabChange={(tab) => {
            if (tab === 'create') {
              setIsCreateRoomOpen(true);
            } else if (tab === 'home') {
              navigate('/web');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (tab === 'explore') {
              navigate('/web/explore');
            } else if (tab === 'monetization' || tab === 'saved') {
              navigate('/web/monetization');
            } else if (tab === 'profile') {
              navigate('/web/profile');
            }
          }}
        />
      </div>

      {/* Shell-Level Create Room Modal */}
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
            navigate(`/web/room/${created.id}`);
          } else {
            showToast(t('home.roomCreatedToast'));
          }
        }}
      />

      <OfflineIndicator />
    </div>
  );
};

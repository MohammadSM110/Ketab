import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles, BookOpen, RefreshCw } from 'lucide-react';
import { BrandHeader } from '../components/ui/BrandHeader';
import { TopicsCarousel } from '../components/ui/TopicsCarousel';
import { RoomCard } from '../components/ui/RoomCard';
import { RoomDetailsModal } from '../components/modals/RoomDetailsModal';
import { HostProfileModal } from '../components/modals/HostProfileModal';
import { ExploreTopicsModal } from '../components/modals/ExploreTopicsModal';
import { CreateRoomModal } from '../components/modals/CreateRoomModal';
import { LiveAudioRoomModal } from '../components/audio/LiveAudioRoomModal';
import { useHomeFeed } from '../hooks/useHomeFeed';
import { FeedRoomData } from '../services/mock/mockFeedData';
import { DEFAULT_AVATAR } from '../types';
import { useAuth } from '../core/auth/AuthContext';
import { useCurrentUser } from '../core/user/UserContext';
import { OnboardingModal } from '../components/auth/OnboardingModal';
import { AuthModal } from '../components/auth/AuthModal';
import { PullToRefresh } from '../components/common/PullToRefresh';
import { getTopicLocalizedLabel } from '../utils/topics';
import { useI18n } from '../core/i18n/I18nContext';
import { localizeRoom, localizeHostName } from '../core/i18n/localizedCatalog';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentUser } = useCurrentUser();
  const { isOnboardingRequired } = useAuth();
  const { locale, direction, t } = useI18n();
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [activeLiveAudioRoom, setActiveLiveAudioRoom] = useState<FeedRoomData | null>(null);

  useEffect(() => {
    if (isOnboardingRequired) {
      setIsOnboardingOpen(true);
    }
  }, [isOnboardingRequired]);

  const {
    topics,
    rooms,
    selectedTopicId,
    isLoading,
    error,
    toastMessage,
    activeRoomDetails,
    activeHostProfile,
    isExploreTopicsOpen,
    isCreateRoomOpen,
    setActiveRoomDetails,
    setActiveHostProfile,
    setIsExploreTopicsOpen,
    setIsCreateRoomOpen,
    handleSelectTopic,
    handleToggleFollow,
    handleToggleBookmark,
    handleToggleLike,
    handleToggleFollowTopic,
    handleCreateRoom,
    refreshRooms,
    refreshFeed,
  } = useHomeFeed();

  useEffect(() => {
    if (searchParams.get('create') === 'true') {
      setIsCreateRoomOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setIsCreateRoomOpen, setSearchParams]);

  const mapRoomType = (status: FeedRoomData['status']): 'live' | 'upcoming' | 'completed' => {
    if (status === 'live') return 'live';
    if (status === 'ended' || status === 'completed') return 'completed';
    return 'upcoming';
  };

  return (
    <div
      className="min-h-screen bg-transparent flex flex-col items-center justify-start select-none"
      dir={direction}
    >
      {/* Interactive Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-[#26364A] dark:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C1A46B]/50">
            <Sparkles className="w-4 h-4 text-[#D4BC84]" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Main Timeline Container with Pull-to-Refresh */}
      <PullToRefresh onRefresh={refreshFeed}>
        <div className="w-full max-w-[480px] sm:max-w-[540px] mx-auto px-4 sm:px-5 pt-2 pb-28 space-y-5">
          {/* 1. Brand Header (Logo + Title + Notification Bell) */}
          <BrandHeader />

        {/* 2. Horizontal Circular Topics Carousel */}
        <TopicsCarousel
          topics={topics}
          selectedTopicId={selectedTopicId}
          onSelectTopic={handleSelectTopic}
          onOpenExploreAll={() => setIsExploreTopicsOpen(true)}
        />

        {/* 3. Main Timeline Feed of Gathering Cards */}
        <section aria-label={t('home.timelineAria')} className="space-y-4">
          {isLoading && rooms.length === 0 ? (
            <div className="space-y-4">
              {[0, 1, 2].map((skeletonIdx) => (
                <div
                  key={`home-skeleton-${skeletonIdx}`}
                  className="w-full bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-5 border border-[#E5DFD3] dark:border-[#2F435C] animate-pulse space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-5 w-28 rounded-full bg-[#EAE4D8] dark:bg-[#26364A]" />
                    <div className="h-4 w-6 rounded bg-[#F2EEE5] dark:bg-[#26364A]" />
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2.5">
                      <div className="h-5 w-3/4 rounded-lg bg-[#E5DFD3] dark:bg-[#26364A]" />
                      <div className="h-3.5 w-1/2 rounded bg-[#F2EEE5] dark:bg-[#26364A]" />
                      <div className="h-6 w-28 rounded-full bg-[#F2EEE5] dark:bg-[#26364A]" />
                    </div>
                    <div className="w-[96px] h-[134px] rounded-xl bg-[#E5DFD3] dark:bg-[#26364A]" />
                  </div>
                </div>
              ))}
            </div>
          ) : error && rooms.length === 0 ? (
            <div className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-8 border border-[#E5DFD3] dark:border-[#2F435C] text-center space-y-3">
              <p className="text-sm font-bold text-[#26364A] dark:text-[#F5F0E6]">{error}</p>
              <button
                type="button"
                onClick={refreshRooms}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[18px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold transition active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('app.retry')}</span>
              </button>
            </div>
          ) : rooms.length === 0 ? (
            <div className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-8 border border-[#E5DFD3] dark:border-[#2F435C] text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/30 mx-auto flex items-center justify-center">
                <BookOpen className="w-6 h-6 stroke-[2]" />
              </div>
              <h2 className="text-base font-black text-[#26364A] dark:text-[#F5F0E6]">
                {t('home.emptyTitle')}
              </h2>
              <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2]">
                {t('home.emptySubtitle')}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                {selectedTopicId && (
                  <button
                    type="button"
                    onClick={() => handleSelectTopic(null)}
                    className="px-4 py-2 rounded-[18px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] hover:border-[#C1A46B] transition"
                  >
                    {t('home.showAllRooms')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsCreateRoomOpen(true)}
                  className="px-4 py-2 rounded-[18px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold transition"
                >
                  {t('home.createNewRoom')}
                </button>
              </div>
            </div>
          ) : (
            rooms.map((rawRoom) => {
              const room = localizeRoom(rawRoom, locale);
              return (
                <RoomCard
                  key={room.id}
                  id={room.id}
                  type={mapRoomType(room.status)}
                  category={getTopicLocalizedLabel(room.categoryName, locale, topics)}
                  title={room.title}
                  subtitle={room.subtitle}
                  hostName={localizeHostName(room.hostUser?.id || room.creatorId, room.hostUser?.displayName || t('home.hostFallback'), locale)}
                  hostAvatarUrl={room.hostUser?.photoURL || DEFAULT_AVATAR}
                  coverType={room.coverType}
                  coverImageUrl={room.coverImageUrl}
                  synopsis={room.synopsis}
                  description={room.description}
                  sessionSummary={room.sessionSummary}
                  isSeed={room.isSeed}
                  isPrivatePaid={room.isPrivatePaid}
                  entryFee={room.entryFee}
                  activityText={room.activityText}
                  friendsText={room.friendsText}
                  friendsAvatars={room.friendsAvatars}
                  likesCount={room.likesCount}
                  isLiked={room.isLiked}
                  isBookmarked={room.isBookmarked}
                  isFollowed={room.isFollowed}
                  onClickCard={() => setActiveRoomDetails(rawRoom)}
                  onOpenHostProfile={() => setActiveHostProfile(rawRoom.hostUser)}
                  onToggleFollow={() => handleToggleFollow(room.id)}
                  onToggleBookmark={() => handleToggleBookmark(room.id)}
                  onToggleLike={() => handleToggleLike(room.id)}
                />
              );
            })
          )}
        </section>
        </div>
      </PullToRefresh>

      {/* MODALS */}
      <RoomDetailsModal
        isOpen={activeRoomDetails !== null}
        room={activeRoomDetails}
        onClose={() => setActiveRoomDetails(null)}
        onToggleFollow={handleToggleFollow}
        onToggleBookmark={handleToggleBookmark}
        onToggleLike={handleToggleLike}
        onJoinRoom={(roomId) => navigate(`/room/${roomId}`)}
        onEnterLiveAudioRoom={() => {
          if (activeRoomDetails) {
            navigate(`/room/${activeRoomDetails.id}`);
          }
        }}
      />

      <HostProfileModal
        isOpen={activeHostProfile !== null}
        hostUser={activeHostProfile}
        onClose={() => setActiveHostProfile(null)}
      />

      <ExploreTopicsModal
        isOpen={isExploreTopicsOpen}
        topics={topics}
        selectedTopicId={selectedTopicId}
        onClose={() => setIsExploreTopicsOpen(false)}
        onSelectTopic={handleSelectTopic}
        onToggleFollowTopic={handleToggleFollowTopic}
      />

      <CreateRoomModal
        isOpen={isCreateRoomOpen}
        onClose={() => setIsCreateRoomOpen(false)}
        onCreateRoom={handleCreateRoom}
      />

      <LiveAudioRoomModal
        isOpen={activeLiveAudioRoom !== null}
        room={activeLiveAudioRoom}
        currentUser={currentUser}
        onClose={() => setActiveLiveAudioRoom(null)}
      />

      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onComplete={() => refreshRooms()}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => refreshRooms()}
      />
    </div>
  );
};

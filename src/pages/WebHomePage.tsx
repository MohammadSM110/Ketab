import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, RefreshCw, Sparkles, SlidersHorizontal } from 'lucide-react';
import { WebTopicStoryBar } from '../components/web/WebTopicStoryBar';
import { WebUtilityWidgets, WebFeedMode } from '../components/web/WebUtilityWidgets';
import { WebRoomCard } from '../components/web/WebRoomCard';
import { RoomDetailsModal } from '../components/modals/RoomDetailsModal';
import { HostProfileModal } from '../components/modals/HostProfileModal';
import { ExploreTopicsModal } from '../components/modals/ExploreTopicsModal';
import { CreateRoomModal } from '../components/modals/CreateRoomModal';
import { LiveAudioRoomModal } from '../components/audio/LiveAudioRoomModal';
import { OnboardingModal } from '../components/auth/OnboardingModal';
import { AuthModal } from '../components/auth/AuthModal';
import { useHomeFeed } from '../hooks/useHomeFeed';
import { FeedRoomData } from '../services/mock/mockFeedData';
import { VERIFIED_BOOK_CATALOG } from '../services/book.service';
import { DEFAULT_AVATAR } from '../types';
import { useAuth } from '../core/auth/AuthContext';
import { useCurrentUser } from '../core/user/UserContext';
import { PullToRefresh } from '../components/common/PullToRefresh';
import { getTopicLocalizedLabel } from '../utils/topics';
import { useI18n } from '../core/i18n/I18nContext';
import { localizeRoom, localizeTopic, localizeHostName } from '../core/i18n/localizedCatalog';

export const WebHomePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentUser } = useCurrentUser();
  const { isOnboardingRequired } = useAuth();
  const { locale, direction, t, formatNumber } = useI18n();

  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [activeLiveAudioRoom, setActiveLiveAudioRoom] = useState<FeedRoomData | null>(null);
  const [feedMode, setFeedMode] = useState<WebFeedMode>('all');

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

  const followedTopicIds = useMemo(
    () => new Set(topics.filter((t) => t.isFollowed).map((t) => t.id)),
    [topics]
  );

  const liveCount = useMemo(
    () => rooms.filter((r) => r.status === 'live').length,
    [rooms]
  );

  const upcomingCount = useMemo(
    () => rooms.filter((r) => r.status !== 'live' && r.status !== 'ended' && r.status !== 'completed').length,
    [rooms]
  );

  const visibleRooms = useMemo(() => {
    if (feedMode === 'live') {
      return rooms.filter((r) => r.status === 'live');
    }
    if (feedMode === 'upcoming') {
      return rooms.filter((r) => r.status !== 'live' && r.status !== 'ended' && r.status !== 'completed');
    }
    if (feedMode === 'followed') {
      if (followedTopicIds.size === 0) return [];
      return rooms.filter((r) => r.topicIds?.some((tid) => followedTopicIds.has(tid)));
    }
    return rooms;
  }, [rooms, feedMode, followedTopicIds]);

  const activeTopicName = useMemo(() => {
    if (!selectedTopicId) return null;
    const found = topics.find((item) => item.id === selectedTopicId);
    return found ? localizeTopic(found, locale).name : null;
  }, [selectedTopicId, topics, locale]);

  const sectionTitle = useMemo(() => {
    if (feedMode === 'live') {
      return activeTopicName
        ? t('home.webLiveInTopic', { topic: activeTopicName })
        : t('home.webSectionLive');
    }
    if (feedMode === 'upcoming') {
      return activeTopicName
        ? t('home.webUpcomingInTopic', { topic: activeTopicName })
        : t('home.webSectionUpcoming');
    }
    if (feedMode === 'followed') return t('home.webSectionFollowed');
    return activeTopicName
      ? t('home.webSectionInTopic', { topic: activeTopicName })
      : t('home.webSectionAll');
  }, [feedMode, activeTopicName, t]);

  const hasAnyFilter = Boolean(selectedTopicId || feedMode !== 'all');

  const resetAllFilters = () => {
    setFeedMode('all');
    if (selectedTopicId) {
      handleSelectTopic(null);
    }
  };

  const countUnit = locale === 'en' ? 'salons' : locale === 'ar' ? 'مجلس' : 'روم';

  return (
    <div className="w-full" dir={direction}>
      {/* Interactive Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 inset-x-0 z-50 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-[#26364A] dark:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C1A46B]/50">
            <Sparkles className="w-4 h-4 text-[#D4BC84]" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Main Content Area with Pull-to-Refresh */}
      <PullToRefresh onRefresh={refreshFeed}>
        <div className="w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 lg:pb-14 space-y-7">
        {/* Top Discovery Strip: Story-Like Topic Selector + 4 Compact Utility Widgets */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          <div className="lg:col-span-7 xl:col-span-8">
            <WebTopicStoryBar
              topics={topics}
              selectedTopicId={selectedTopicId}
              onSelectTopic={handleSelectTopic}
              onOpenExploreAll={() => setIsExploreTopicsOpen(true)}
            />
          </div>

          <div className="lg:col-span-5 xl:col-span-4">
            <WebUtilityWidgets
              activeMode={feedMode}
              onSelectMode={setFeedMode}
              liveCount={liveCount}
              upcomingCount={upcomingCount}
              followedTopicsCount={followedTopicIds.size}
              booksCount={VERIFIED_BOOK_CATALOG.length}
            />
          </div>
        </div>

        {/* Feed Section Bar */}
        <section aria-label={t('home.timelineAria')} className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5DFD3] dark:border-[#2F435C]">
            <div className="flex items-baseline gap-3">
              <h1 className="text-xl sm:text-2xl font-black text-[#26364A] dark:text-[#F5F0E6] tracking-tight">
                {sectionTitle}
              </h1>
              {!isLoading && (
                <span className="text-xs font-bold text-[#758496] dark:text-[#9EAAB8] tabular-nums">
                  {formatNumber(visibleRooms.length)} {countUnit}
                </span>
              )}
            </div>

            {/* Clean Segmented Status Filter */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              <div
                role="tablist"
                aria-label={t('home.filterAll')}
                className="inline-flex items-center gap-1 p-1 rounded-[14px] bg-[#EAE4D8]/80 dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C]"
              >
                {(
                  [
                    { id: 'all', label: t('home.filterAll') },
                    { id: 'live', label: t('home.filterLive') },
                    { id: 'upcoming', label: t('home.filterUpcoming') },
                    { id: 'followed', label: t('home.filterFollowed') },
                  ] as const
                ).map((tab) => {
                  const active = feedMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFeedMode(tab.id)}
                      className={`px-3 py-1.5 rounded-[10px] text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                        active
                          ? 'bg-[#FFFFFF] dark:bg-[#26364A] text-[#26364A] dark:text-[#F5F0E6] shadow-2xs'
                          : 'text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[12px] text-xs font-bold text-[#87672B] dark:text-[#D4BC84] hover:bg-[#FAF8F5] dark:hover:bg-[#1B2735] border border-transparent hover:border-[#E5DFD3] dark:hover:border-[#2F435C] whitespace-nowrap shrink-0 transition cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{t('home.resetFilters')}</span>
                </button>
              )}
            </div>
          </div>

          {/* 1 → 2 → 3 → 4 Column Responsive Editorial Grid */}
          {isLoading && rooms.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 xl:gap-6">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
                <div
                  key={`web-skeleton-${idx}`}
                  className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[24px] border border-[#E5DFD3] dark:border-[#2F435C] overflow-hidden animate-pulse"
                >
                  <div className="h-[222px] bg-[#EAE4D8] dark:bg-[#141B24]" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-28 rounded bg-[#EAE4D8] dark:bg-[#2F435C]" />
                    <div className="h-5 w-3/4 rounded bg-[#E5DFD3] dark:bg-[#2F435C]" />
                    <div className="h-3.5 w-1/2 rounded bg-[#EAE4D8] dark:bg-[#2F435C]" />
                    <div className="h-10 w-full rounded bg-[#EAE4D8]/70 dark:bg-[#2F435C]/60" />
                  </div>
                </div>
              ))}
            </div>
          ) : error && rooms.length === 0 ? (
            <div className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[24px] p-10 border border-[#E5DFD3] dark:border-[#2F435C] text-center space-y-3 max-w-lg mx-auto">
              <p className="text-sm font-bold text-[#26364A] dark:text-[#F5F0E6]">{error}</p>
              <button
                type="button"
                onClick={refreshRooms}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[14px] bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold hover:opacity-90 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('app.retry')}</span>
              </button>
            </div>
          ) : visibleRooms.length === 0 ? (
            <div className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[24px] p-10 border border-[#E5DFD3] dark:border-[#2F435C] text-center space-y-3.5 max-w-xl mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/40 mx-auto flex items-center justify-center">
                <BookOpen className="w-6 h-6 stroke-[2]" />
              </div>
              <h2 className="text-base font-black text-[#26364A] dark:text-[#F5F0E6]">
                {feedMode === 'followed' && followedTopicIds.size === 0
                  ? locale === 'en'
                    ? 'You have not followed any topics yet'
                    : locale === 'ar'
                      ? 'لم تتابع أي موضوعات بعد'
                      : 'هنوز موضوعی را دنبال نکرده‌اید'
                  : t('home.emptyTitle')}
              </h2>
              <p className="text-xs text-[#4B627F] dark:text-[#9EAAB8] leading-relaxed">
                {feedMode === 'followed' && followedTopicIds.size === 0
                  ? locale === 'en'
                    ? 'Select your favorite literary topics to see matching gatherings right here.'
                    : locale === 'ar'
                      ? 'اختر موضوعاتك الأدبية المفضلة لتظهر المجالس المرتبطة بها هنا.'
                      : 'موضوعات ادبی مورد علاقه خود را انتخاب کنید تا روم‌های مرتبط همین‌جا نمایش داده شوند.'
                  : t('home.emptySubtitle')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {feedMode === 'followed' && followedTopicIds.size === 0 && (
                  <button
                    type="button"
                    onClick={() => setIsExploreTopicsOpen(true)}
                    className="px-4 py-2 rounded-[14px] bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold hover:opacity-90 transition cursor-pointer"
                  >
                    {t('home.exploreTopics')}
                  </button>
                )}
                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-4 py-2 rounded-[14px] bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] hover:border-[#C1A46B] transition cursor-pointer"
                  >
                    {t('home.showAllRooms')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsCreateRoomOpen(true)}
                  className="px-4 py-2 rounded-[14px] bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold hover:opacity-90 transition cursor-pointer"
                >
                  {t('home.createNewRoom')}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 xl:gap-6">
              {visibleRooms.map((rawRoom) => {
                const room = localizeRoom(rawRoom, locale);
                return (
                  <WebRoomCard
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
              })}
            </div>
          )}
        </section>
        </div>
      </PullToRefresh>

      {/* MODALS — Complete Feature Parity */}
      <RoomDetailsModal
        isOpen={activeRoomDetails !== null}
        room={activeRoomDetails}
        onClose={() => setActiveRoomDetails(null)}
        onToggleFollow={handleToggleFollow}
        onToggleBookmark={handleToggleBookmark}
        onToggleLike={handleToggleLike}
        onJoinRoom={(roomId) => navigate(`/web/room/${roomId}`)}
        onEnterLiveAudioRoom={() => {
          if (activeRoomDetails) {
            navigate(`/web/room/${activeRoomDetails.id}`);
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
        onSelectTopic={(topicId) => handleSelectTopic(topicId || null)}
        onToggleFollowTopic={handleToggleFollowTopic}
      />

      <CreateRoomModal
        isOpen={isCreateRoomOpen}
        onClose={() => setIsCreateRoomOpen(false)}
        onCreateRoom={(newRoomData) => {
          handleCreateRoom(newRoomData);
        }}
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

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { RoomService } from '../services/room.service';
import { TopicService } from '../services/topic.service';
import { FeedRoomData } from '../services/mock/mockFeedData';
import { Topic, UserSnapshot } from '../types';
import { useCurrentUser } from '../core/user/UserContext';
import { useWebRoute } from '../utils/webRoute';
import { getTopicPersianLabel } from '../utils/topics';
import { useI18n } from '../core/i18n/I18nContext';

const FEED_MESSAGES = {
  fa: {
    loadError: 'خطا در بارگذاری هم‌نشینی‌ها',
    followedRoom: 'هم‌نشینی به رویدادهای دنبال‌شده اضافه شد',
    unfollowedRoom: 'دنبال کردن هم‌نشینی لغو شد',
    bookmarkedRoom: 'به نشان‌شده‌ها افزوده شد',
    unbookmarkedRoom: 'از نشان‌شده‌ها حذف شد',
    followedTopic: 'موضوع به علاقه‌مندی‌ها اضافه شد',
    unfollowedTopic: 'دنبال کردن موضوع لغو شد',
    createdRoom: 'هم‌نشینی شما با موفقیت ایجاد و منتشر گردید!',
  },
  en: {
    loadError: 'Could not load gatherings',
    followedRoom: 'Gathering added to your followed events',
    unfollowedRoom: 'Removed from followed events',
    bookmarkedRoom: 'Added to saved shelf',
    unbookmarkedRoom: 'Removed from saved shelf',
    followedTopic: 'Topic added to your interests',
    unfollowedTopic: 'Unfollowed topic',
    createdRoom: 'Your gathering was created and published!',
  },
  ar: {
    loadError: 'تعذر تحميل المجالس',
    followedRoom: 'تمت إضافة المجلس إلى قائمة المتابَعة',
    unfollowedRoom: 'تم إلغاء متابعة المجلس',
    bookmarkedRoom: 'تمت الإضافة إلى المحفوظات',
    unbookmarkedRoom: 'تمت الإزالة من المحفوظات',
    followedTopic: 'تمت إضافة الموضوع إلى اهتماماتك',
    unfollowedTopic: 'تم إلغاء متابعة الموضوع',
    createdRoom: 'تم إنشاء المجلس ونشره بنجاح!',
  },
} as const;

export function useHomeFeed() {
  const navigate = useNavigate();
  const { webPath } = useWebRoute();
  const { currentUser } = useCurrentUser();
  const { locale } = useI18n();
  const msg = FEED_MESSAGES[locale];

  const [topics, setTopics] = useState<(Topic & { iconKey: string; isFollowed: boolean })[]>([]);
  const [rooms, setRooms] = useState<FeedRoomData[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active Modals & Selection States
  const [activeRoomDetails, setActiveRoomDetails] = useState<FeedRoomData | null>(null);
  const [activeHostProfile, setActiveHostProfile] = useState<(UserSnapshot & { bio?: string }) | null>(null);
  const [isExploreTopicsOpen, setIsExploreTopicsOpen] = useState(false);
  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'home' | 'explore' | 'create' | 'saved' | 'profile'>('home');

  // Interactive Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 2800);
  }, []);

  // Fetch Topics
  const loadTopics = useCallback(async () => {
    try {
      const fetchedTopics = await TopicService.getTopics();
      setTopics(fetchedTopics);
    } catch {
      // Non-fatal
    }
  }, []);

  // Fetch Rooms with Ranking & Filtering
  const loadRooms = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const feedRooms = await RoomService.getFeedRooms({
        topicId: selectedTopicId,
      });

      // Retrieve user interests if available from local session
      let interests: string[] = [];
      try {
        const stored = localStorage.getItem('ketabgap_auth_session');
        if (stored) {
          const parsed = JSON.parse(stored);
          interests = parsed?.user?.readingInterests || [];
        }
      } catch {}

      if (interests.length > 0 && !selectedTopicId) {
        const interestSet = new Set(interests.map((i) => i.toLowerCase()));
        const matchesInterest = (room: FeedRoomData) =>
          (room.topicIds?.some((tid) => interestSet.has(tid.toLowerCase())) ?? false) ||
          (room.categoryName ? interestSet.has(room.categoryName.toLowerCase()) || interestSet.has(getTopicPersianLabel(room.categoryName).toLowerCase()) : false) ||
          (room.title ? interestSet.has(room.title.toLowerCase()) : false) ||
          (room.bookSnapshot?.title ? interestSet.has(room.bookSnapshot.title.toLowerCase()) : false);

        feedRooms.sort((a, b) => {
          const aMatch = matchesInterest(a);
          const bMatch = matchesInterest(b);
          if (aMatch && !bMatch) return -1;
          if (!aMatch && bMatch) return 1;
          return 0;
        });
      }

      setRooms(feedRooms);
    } catch {
      setError(msg.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [selectedTopicId, msg.loadError]);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    const handleRoomsUpdated = () => {
      loadRooms();
    };
    window.addEventListener('ketabgap:rooms-updated', handleRoomsUpdated);
    return () => window.removeEventListener('ketabgap:rooms-updated', handleRoomsUpdated);
  }, [loadRooms]);

  // Topic filter selection
  const handleSelectTopic = (topicId: string | null) => {
    if (topicId === null) {
      setSelectedTopicId(null);
    } else {
      setSelectedTopicId((prev) => (prev === topicId ? null : topicId));
    }
  };

  // Toggle Room Follow
  const handleToggleFollow = async (roomId: string) => {
    const isNowFollowed = await RoomService.toggleFollowRoom(roomId, currentUser.id);
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? {
              ...r,
              isFollowed: isNowFollowed,
              followerCount: isNowFollowed ? r.followerCount + 1 : Math.max(0, r.followerCount - 1),
            }
          : r
      )
    );

    if (activeRoomDetails && activeRoomDetails.id === roomId) {
      setActiveRoomDetails((prev) =>
        prev
          ? {
              ...prev,
              isFollowed: isNowFollowed,
              followerCount: isNowFollowed ? prev.followerCount + 1 : Math.max(0, prev.followerCount - 1),
            }
          : null
      );
    }

    showToast(isNowFollowed ? msg.followedRoom : msg.unfollowedRoom);
  };

  // Toggle Bookmark
  const handleToggleBookmark = (roomId: string) => {
    const isNowBookmarked = RoomService.toggleBookmarkRoom(roomId, currentUser.id);
    setRooms((prev) =>
      prev.map((r) => (r.id === roomId ? { ...r, isBookmarked: isNowBookmarked } : r))
    );
    if (activeRoomDetails && activeRoomDetails.id === roomId) {
      setActiveRoomDetails((prev) => (prev ? { ...prev, isBookmarked: isNowBookmarked } : null));
    }
    showToast(isNowBookmarked ? msg.bookmarkedRoom : msg.unbookmarkedRoom);
  };

  // Toggle Like
  const handleToggleLike = (roomId: string) => {
    const isNowLiked = RoomService.toggleLikeRoom(roomId);
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? {
              ...r,
              isLiked: isNowLiked,
              likesCount: isNowLiked ? r.likesCount + 1 : Math.max(0, r.likesCount - 1),
            }
          : r
      )
    );
    if (activeRoomDetails && activeRoomDetails.id === roomId) {
      setActiveRoomDetails((prev) =>
        prev
          ? {
              ...prev,
              isLiked: isNowLiked,
              likesCount: isNowLiked ? prev.likesCount + 1 : Math.max(0, prev.likesCount - 1),
            }
          : null
      );
    }
  };

  // Toggle Topic Follow
  const handleToggleFollowTopic = (topicId: string) => {
    const isNowFollowed = TopicService.toggleFollowTopic(topicId, currentUser.id);
    setTopics((prev) =>
      prev.map((t) =>
        t.id === topicId
          ? {
              ...t,
              isFollowed: isNowFollowed,
              followerCount: isNowFollowed ? t.followerCount + 1 : Math.max(0, t.followerCount - 1),
            }
          : t
      )
    );
    showToast(isNowFollowed ? msg.followedTopic : msg.unfollowedTopic);
  };

  // Create Room
  const handleCreateRoom = (newRoomData: Omit<FeedRoomData, 'id' | 'createdAt'>) => {
    const created = RoomService.createRoom({
      ...newRoomData,
      creatorId: currentUser.id,
      hostUser: {
        id: currentUser.id,
        displayName: currentUser.displayName,
        username: currentUser.username,
        photoURL: currentUser.photoURL,
      },
    });
    setRooms((prev) => [created, ...prev]);
    showToast(msg.createdRoom);
    if (created.status === 'live') {
      navigate(webPath(`/room/${created.id}`));
    }
  };

  // Tab switching handler (SPA navigation without full-page reload)
  const handleTabChange = (tab: 'home' | 'explore' | 'create' | 'monetization' | 'saved' | 'profile') => {
    if (tab === 'create') {
      setIsCreateRoomOpen(true);
      return;
    }
    setActiveTab(tab === 'monetization' ? 'saved' : tab);
    if (tab === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (tab === 'explore') {
      navigate(webPath('/explore'));
    } else if (tab === 'monetization' || tab === 'saved') {
      navigate(webPath('/monetization'));
    } else if (tab === 'profile') {
      navigate(webPath('/profile'));
    }
  };

  const refreshFeed = useCallback(async () => {
    await Promise.all([loadTopics(), loadRooms()]);
  }, [loadTopics, loadRooms]);

  return {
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
    activeTab,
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
    handleTabChange,
    refreshRooms: loadRooms,
    refreshFeed,
  };
}

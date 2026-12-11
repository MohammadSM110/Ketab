import React, { useRef, useState } from 'react';
import {
  X,
  Mic,
  MicOff,
  Hand,
  LogOut,
  Users,
  Shield,
  Volume2,
  Calendar,
  ChevronDown,
  ChevronUp,
  Check,
  UserX,
  Radio,
} from 'lucide-react';
import { FeedRoomData } from '../../services/mock/mockFeedData';
import { UserSnapshot, DEFAULT_AVATAR, handleAvatarImgError, handleCoverImgError } from '../../types';
import { useLiveAudioRoom } from '../../hooks/useLiveAudioRoom';
import { WhiteNightsCover } from '../ui/WhiteNightsCover';
import { BottomSheet } from '../common/BottomSheet';
import { PaidRoomEntryModal } from '../modals/PaidRoomEntryModal';
import { getTopicLocalizedLabel } from '../../utils/topics';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeHostName, localizeRoom } from '../../core/i18n/localizedCatalog';

interface LiveAudioRoomModalProps {
  room: FeedRoomData | null;
  currentUser: UserSnapshot;
  isOpen: boolean;
  onClose: () => void;
}

export const LiveAudioRoomModal: React.FC<LiveAudioRoomModalProps> = ({
  room,
  currentUser,
  isOpen,
  onClose,
}) => {
  const { locale, direction, formatNumber } = useI18n();
  const {
    session,
    isHost,
    isSpeaker,
    isMicMuted,
    isSpeaking,
    audioLevel,
    hasHandRaised,
    durationSeconds,
    isLiveKitConnected,
    paymentRequiredInfo,
    retryAfterPayment,
    toggleMicrophone,
    toggleHandRaise,
    handleStartSession,
    handleEndSession,
    handleApproveSpeaker,
    handleRejectSpeaker,
    handleDemoteSpeaker,
    handleLeaveRoom,
  } = useLiveAudioRoom(room ? room.id : '', currentUser, isOpen);

  const [showBookDetails, setShowBookDetails] = useState(false);
  const [showRequestsDrawer, setShowRequestsDrawer] = useState(false);
  const [selectedParticipantId, setSelectedParticipantId] = useState<string | null>(null);
  const lastRoomRef = useRef<FeedRoomData | null>(room);
  if (room) {
    lastRoomRef.current = room;
  }
  const rawRoom = room || lastRoomRef.current;
  const activeRoom = rawRoom ? localizeRoom(rawRoom, locale) : null;

  const copy =
    locale === 'en'
      ? {
          live: 'Live',
          completed: 'Completed',
          scheduled: 'Scheduled',
          quietLeaveTitle: 'Leave the salon quietly',
          quietLeave: 'Leave Quietly',
          closeAria: 'Close',
          bookTopicsToggle: 'Discussion Topics & Book Info',
          livekitConnected: 'LiveKit WebRTC Connected',
          hostBannerTitle: 'You are the host of this salon',
          hostBannerDesc: 'Start the session to open the live audio stage for attendees.',
          startLiveBtn: 'Go Live Now',
          requestsCount: (n: string) => `${n} speaker request(s) waiting`,
          hideList: 'Hide List',
          viewAndApprove: 'Review & Approve',
          approveStage: 'Approve',
          decline: 'Decline',
          speakersHeader: (n: string) => `Speakers on Stage (${n})`,
          hostBadgeTitle: 'Salon Host',
          you: 'You',
          roleHost: 'Host',
          roleSpeaker: 'Speaker',
          demoteListener: 'Move to Listeners',
          listenersHeader: (n: string) => `Listeners (${n})`,
          micMuted: 'Mic Muted',
          micOpen: 'Mic Live',
          cancelHandRaise: 'Cancel Request',
          raiseHand: 'Request to Speak',
          endSession: 'End Salon',
          leave: 'Leave',
        }
      : locale === 'ar'
      ? {
          live: 'مباشر',
          completed: 'جلسة منتهية',
          scheduled: 'مجدول',
          quietLeaveTitle: 'مغادرة المجلس بهدوء',
          quietLeave: 'مغادرة بهدوء',
          closeAria: 'إغلاق',
          bookTopicsToggle: 'محاور الحوار ونبذة عن الكتاب',
          livekitConnected: 'اتصال LiveKit WebRTC مباشر',
          hostBannerTitle: 'أنت مضيف هذا المجلس',
          hostBannerDesc: 'ابدأ الجلسة لفتح المنصة الصوتية المباشرة للمشاركين.',
          startLiveBtn: 'بدء البث المباشر',
          requestsCount: (n: string) => `${n} طلب/طلبات للانضمام للمنصة`,
          hideList: 'إغلاق القائمة',
          viewAndApprove: 'عرض وموافقة',
          approveStage: 'موافقة',
          decline: 'رفض',
          speakersHeader: (n: string) => `المتحدثون على المنصة (${n})`,
          hostBadgeTitle: 'مضيف المجلس',
          you: 'أنت',
          roleHost: 'المضيف',
          roleSpeaker: 'متحدث',
          demoteListener: 'نقل إلى المستمعين',
          listenersHeader: (n: string) => `المستمعون (${n})`,
          micMuted: 'الميكروفون مكتوم',
          micOpen: 'الميكروفون مفتوح',
          cancelHandRaise: 'إلغاء الطلب',
          raiseHand: 'طلب التحدث',
          endSession: 'إنهاء المجلس',
          leave: 'خروج',
        }
      : {
          live: 'زنده',
          completed: 'روم پایان‌یافته',
          scheduled: 'زمان‌بندی‌شده',
          quietLeaveTitle: 'خروج آرام از اتاق',
          quietLeave: 'خروج آرام',
          closeAria: 'بستن',
          bookTopicsToggle: 'محورهای گفت‌وگو و معرفی کتاب',
          livekitConnected: 'اتصال مستقیم LiveKit WebRTC',
          hostBannerTitle: 'شما میزبان این هم‌نشینی هستید',
          hostBannerDesc: 'برای گشودن درب‌های استیج و آغاز پخش صدا، جلسه را کلید بزنید.',
          startLiveBtn: 'آغاز روم زنده',
          requestsCount: (n: string) => `${n} نفر درخواست بالا آمدن به استیج دارند`,
          hideList: 'بستن لیست',
          viewAndApprove: 'مشاهده و تایید',
          approveStage: 'تایید استیج',
          decline: 'رد',
          speakersHeader: (n: string) => `استیج سخنرانان و هم‌کلام‌ها (${n})`,
          hostBadgeTitle: 'میزبان روم',
          you: 'شما',
          roleHost: 'میزبان',
          roleSpeaker: 'سخنران',
          demoteListener: 'انتقال به شنوندگان',
          listenersHeader: (n: string) => `شنوندگان و همراهان (${n})`,
          micMuted: 'میکروفون بسته',
          micOpen: 'میکروفون باز',
          cancelHandRaise: 'انصراف از درخواست',
          raiseHand: 'درخواست گفت‌وگو',
          endSession: 'پایان روم',
          leave: 'خروج',
        };

  const formatDuration = (totalSec: number) => {
    const pad = (n: number) =>
      formatNumber(n, { minimumIntegerDigits: 2, useGrouping: false });
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  };

  const handleExit = () => {
    handleLeaveRoom();
    onClose();
  };

  const totalParticipants = (session?.speakers.length || 0) + (session?.listeners.length || 0);

  return (
    <BottomSheet
      isOpen={Boolean(isOpen && room)}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-4"
      sheetClassName="w-full max-w-xl bg-[#FAF8F5] rounded-t-[36px] sm:rounded-[36px] h-[95vh] sm:h-[90vh] overflow-hidden shadow-2xl border border-[#E5DFD3] flex flex-col text-[#26364A]"
      dir={direction}
    >
      {activeRoom && (
        <>
          {/* Top Header Bar */}
          <header className="bg-[#FAF8F5]/95 backdrop-blur-md px-5 pb-3.5 pt-2 border-b border-[#E5DFD3] flex items-center justify-between z-10 shrink-0">
            <div className="flex items-center gap-2.5">
              {session?.status === 'live' ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF6EE] text-[#87672B] text-xs font-bold border border-[#C1A46B]/50">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] animate-pulse" />
                  <span>{copy.live}</span>
                  <span className="font-mono text-[11px] text-[#87672B] border-s border-[#C1A46B]/40 ps-2">
                    {formatDuration(durationSeconds)}
                  </span>
                </div>
              ) : session?.status === 'completed' ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F2EEE5] text-[#26364A] text-xs font-bold border border-[#DDD3C3]">
                  <span>{copy.completed}</span>
                  {durationSeconds > 0 && (
                    <span className="font-mono text-[11px] text-[#758496] border-s border-[#DDD3C3] ps-2">
                      {formatDuration(durationSeconds)}
                    </span>
                  )}
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F2EEE5] text-[#26364A] text-xs font-bold border border-[#DDD3C3]">
                  <Calendar className="w-3.5 h-3.5 text-[#C1A46B]" />
                  <span>{copy.scheduled}</span>
                </div>
              )}

              {/* Total Online Badge */}
              <div className="flex items-center gap-1 text-xs font-bold text-[#758496] bg-[#F2EEE5] px-2.5 py-1 rounded-full border border-[#E5DFD3]">
                <Users className="w-3.5 h-3.5 text-[#758496]" />
                <span>{formatNumber(totalParticipants)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExit}
                className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center gap-1 transition border border-rose-200"
                title={copy.quietLeaveTitle}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{copy.quietLeave}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-[#F2EEE5] hover:bg-[#E5DFD3] text-[#26364A] flex items-center justify-center transition"
                aria-label={copy.closeAria}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Scrollable Stage & Audience Body */}
          <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 space-y-5">
            {/* Room Title & Book Header Accordion */}
            <div className="bg-white rounded-[24px] p-4 border border-[#E5DFD3] shadow-2xs space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-[#26364A] bg-[#FAF6EE] border border-[#C1A46B]/40 px-2.5 py-0.5 rounded-full">
                    {getTopicLocalizedLabel(activeRoom.categoryName, locale)}
                  </span>
                  <h1 className="text-base sm:text-lg font-black text-[#26364A] leading-tight">
                    {activeRoom.title}
                  </h1>
                  <p className="text-xs text-[#758496]">{activeRoom.subtitle}</p>
                </div>

                {/* Book Cover Thumbnail */}
                <div className="shrink-0">
                  {activeRoom.coverImageUrl ? (
                    <img
                      src={activeRoom.coverImageUrl}
                      alt={activeRoom.title}
                      referrerPolicy="no-referrer"
                      className="w-14 h-20 rounded-lg object-cover shadow-sm border border-[#E5DFD3] bg-[#F2EEE5]"
                      onError={handleCoverImgError}
                    />
                  ) : activeRoom.coverType === 'white-nights' ? (
                    <WhiteNightsCover className="w-14 h-20 scale-90" />
                  ) : (
                    <img
                      src="/covers/white-nights.jpg"
                      alt={activeRoom.title}
                      className="w-14 h-20 rounded-lg object-cover shadow-sm border border-[#E5DFD3] bg-[#F2EEE5]"
                    />
                  )}
                </div>
              </div>

              {/* Expandable Book Description Toggle */}
              <div className="border-t border-[#E5DFD3] pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowBookDetails(!showBookDetails)}
                  className="text-xs font-semibold text-[#758496] hover:text-[#C1A46B] flex items-center gap-1 transition"
                >
                  <span>{copy.bookTopicsToggle}</span>
                  {showBookDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>

                {isLiveKitConnected && (
                  <span className="text-[10px] font-semibold text-emerald-600 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>{copy.livekitConnected}</span>
                  </span>
                )}
              </div>

              {showBookDetails && (
                <p className="text-xs text-[#3A4B5F] leading-relaxed bg-[#F2EEE5] p-3 rounded-xl border border-[#E5DFD3]">
                  {activeRoom.description}
                </p>
              )}
            </div>

            {/* Host Start Session Banner (if scheduled) */}
            {isHost && session?.status === 'scheduled' && (
              <div className="p-4 rounded-2xl bg-[#26364A] text-[#FAF8F5] flex items-center justify-between gap-3 shadow-md border border-[#C1A46B]/40">
                <div className="space-y-0.5">
                  <span className="text-xs font-extrabold flex items-center gap-1.5 text-[#C1A46B]">
                    <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                    {copy.hostBannerTitle}
                  </span>
                  <p className="text-[11px] text-[#D1D9E2]">{copy.hostBannerDesc}</p>
                </div>
                <button
                  type="button"
                  onClick={handleStartSession}
                  className="px-4 py-2 rounded-xl bg-[#C1A46B] hover:bg-[#B3955A] text-[#1B2735] text-xs font-black shrink-0 shadow-sm active:scale-95 transition"
                >
                  {copy.startLiveBtn}
                </button>
              </div>
            )}

            {/* Host Speaking Requests Drawer / Notification */}
            {isHost && (session?.speakingRequests.length || 0) > 0 && (
              <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
                    <Hand className="w-4 h-4 text-amber-600 animate-bounce" />
                    <span>
                      {copy.requestsCount(formatNumber(session?.speakingRequests.length || 0))}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRequestsDrawer(!showRequestsDrawer)}
                    className="text-xs font-bold text-amber-700 hover:text-amber-900 underline"
                  >
                    {showRequestsDrawer ? copy.hideList : copy.viewAndApprove}
                  </button>
                </div>

                {showRequestsDrawer && (
                  <div className="space-y-2 pt-2 border-t border-amber-200/60">
                    {session?.speakingRequests.map((req) => {
                      const reqName = localizeHostName(req.user.id, req.user.displayName, locale);
                      return (
                        <div
                          key={req.user.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-white border border-amber-100"
                        >
                          <div className="flex items-center gap-2">
                            <img
                              src={req.user.photoURL || DEFAULT_AVATAR}
                              alt={reqName}
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded-full object-cover"
                              onError={handleAvatarImgError}
                            />
                            <span className="text-xs font-bold text-[#26364A]">{reqName}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleApproveSpeaker(req.user.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 transition"
                            >
                              <Check className="w-3 h-3" />
                              <span>{copy.approveStage}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectSpeaker(req.user.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#F2EEE5] hover:bg-[#E5DFD3] text-[#4B627F] text-[11px] font-bold transition"
                            >
                              {copy.decline}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Section 1: SPEAKERS STAGE */}
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold text-[#758496] flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-[#C1A46B]" />
                  <span>{copy.speakersHeader(formatNumber(session?.speakers.length || 0))}</span>
                </h3>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 p-4 rounded-[28px] bg-white border border-[#E5DFD3] shadow-2xs">
                {session?.speakers.map((speaker) => {
                  const isMe = speaker.id === currentUser.id;
                  const isCurrentlySpeaking = isMe ? isSpeaking : speaker.isSpeaking;
                  const currentLevel = isMe ? audioLevel : speaker.audioLevel;
                  const speakerName = localizeHostName(speaker.id, speaker.displayName, locale);

                  return (
                    <div
                      key={speaker.id}
                      onClick={() =>
                        setSelectedParticipantId(speaker.id === selectedParticipantId ? null : speaker.id)
                      }
                      className="flex flex-col items-center text-center space-y-1.5 group cursor-pointer relative"
                    >
                      <div className="relative">
                        {isCurrentlySpeaking && (
                          <span
                            className="absolute inset-0 rounded-full bg-[#C1A46B] animate-ping opacity-35"
                            style={{ transform: `scale(${1 + currentLevel * 0.4})` }}
                          />
                        )}

                        <img
                          src={speaker.photoURL || DEFAULT_AVATAR}
                          alt={speakerName}
                          referrerPolicy="no-referrer"
                          className={`w-16 h-16 sm:w-18 sm:h-18 rounded-full object-cover relative z-1 transition-all duration-150 ${
                            isCurrentlySpeaking
                              ? 'ring-3 ring-[#C1A46B] shadow-lg shadow-[#C1A46B]/30'
                              : 'ring-2 ring-[#E5DFD3]'
                          }`}
                          onError={handleAvatarImgError}
                        />

                        <span
                          className={`absolute bottom-0 end-0 z-2 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-xs ${
                            (isMe ? isMicMuted : speaker.isMuted) ? 'bg-rose-500' : 'bg-emerald-500'
                          }`}
                        >
                          {(isMe ? isMicMuted : speaker.isMuted) ? (
                            <MicOff className="w-3 h-3 stroke-[2.5]" />
                          ) : (
                            <Mic className="w-3 h-3 stroke-[2.5]" />
                          )}
                        </span>

                        {speaker.role === 'host' && (
                          <span
                            className="absolute -top-1 -start-1 z-2 w-5 h-5 rounded-full bg-[#26364A] text-[#C1A46B] border border-[#C1A46B]/50 flex items-center justify-center shadow-xs"
                            title={copy.hostBadgeTitle}
                          >
                            <Shield className="w-3 h-3" />
                          </span>
                        )}
                      </div>

                      <span className="text-xs font-bold text-[#26364A] line-clamp-1 max-w-[85px]">
                        {isMe ? copy.you : speakerName}
                      </span>

                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                          speaker.role === 'host'
                            ? 'bg-[#FAF6EE] text-[#87672B] border border-[#C1A46B]/40'
                            : 'bg-[#F2EEE5] text-[#758496]'
                        }`}
                      >
                        {speaker.role === 'host' ? copy.roleHost : copy.roleSpeaker}
                      </span>

                      {isHost && speaker.id !== currentUser.id && selectedParticipantId === speaker.id && (
                        <div className="absolute top-full z-20 mt-1 w-36 bg-[#1B2735] text-[#FAF8F5] border border-[#2F435C] rounded-xl shadow-xl p-1.5 text-xs text-start space-y-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDemoteSpeaker(speaker.id);
                              setSelectedParticipantId(null);
                            }}
                            className="w-full px-2 py-1.5 rounded-lg hover:bg-[#26364A] text-[11px] font-bold text-rose-300 flex items-center gap-1.5"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            <span>{copy.demoteListener}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Section 2: LISTENERS AUDIENCE */}
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold text-[#758496] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#C1A46B]" />
                  <span>{copy.listenersHeader(formatNumber(session?.listeners.length || 0))}</span>
                </h3>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 p-4 rounded-[28px] bg-white border border-[#E5DFD3] shadow-2xs">
                {session?.listeners.map((listener) => {
                  const isMe = listener.id === currentUser.id;
                  const listenerName = localizeHostName(listener.id, listener.displayName, locale);

                  return (
                    <div
                      key={listener.id}
                      className="flex flex-col items-center text-center space-y-1 group"
                    >
                      <div className="relative">
                        <img
                          src={listener.photoURL || DEFAULT_AVATAR}
                          alt={listenerName}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover border border-[#E5DFD3] group-hover:ring-2 group-hover:ring-[#C1A46B]/40 transition"
                          onError={handleAvatarImgError}
                        />

                        {listener.hasHandRaised && (
                          <span className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center animate-bounce shadow-xs">
                            <Hand className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] font-medium text-[#26364A] line-clamp-1 max-w-[70px]">
                        {isMe ? copy.you : listenerName}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Bottom Audio Controls Dock */}
          <footer className="bg-[#FAF8F5] px-5 py-4 border-t border-[#E5DFD3] shadow-lg flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2">
              {isSpeaker || isHost ? (
                <button
                  type="button"
                  onClick={toggleMicrophone}
                  className={`flex items-center gap-2 px-4 py-3 rounded-[20px] text-xs font-bold transition-all shadow-md active:scale-95 ${
                    isMicMuted
                      ? 'bg-[#26364A] text-[#FAF8F5] border border-[#C1A46B]/40 hover:bg-[#1B2735]'
                      : 'bg-[#C1A46B] text-[#1B2735] shadow-lg shadow-[#C1A46B]/30 ring-2 ring-[#FAF8F5]'
                  }`}
                >
                  {isMicMuted ? (
                    <>
                      <MicOff className="w-4 h-4 text-rose-400 stroke-[2.5]" />
                      <span>{copy.micMuted}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 text-[#1B2735] stroke-[2.5] animate-pulse" />
                      <span>{copy.micOpen}</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={toggleHandRaise}
                  className={`flex items-center gap-2 px-4 py-3 rounded-[20px] text-xs font-bold transition-all active:scale-95 ${
                    hasHandRaised
                      ? 'bg-[#C1A46B] text-[#1B2735] border border-[#C1A46B]'
                      : 'bg-[#FAF6EE] hover:bg-[#F3ECE0] text-[#26364A] border border-[#C1A46B]/40'
                  }`}
                >
                  <Hand className={`w-4 h-4 ${hasHandRaised ? 'animate-bounce text-[#1B2735]' : 'text-[#C1A46B]'}`} />
                  <span>{hasHandRaised ? copy.cancelHandRaise : copy.raiseHand}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isHost && (
                <button
                  type="button"
                  onClick={handleEndSession}
                  className="px-3.5 py-3 rounded-[20px] bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition active:scale-95 border border-rose-200"
                >
                  {copy.endSession}
                </button>
              )}

              <button
                type="button"
                onClick={handleExit}
                className="px-4 py-3 rounded-[20px] bg-[#F2EEE5] hover:bg-[#E5DFD3] text-[#26364A] text-xs font-bold transition active:scale-95 flex items-center gap-1.5 border border-[#E5DFD3]"
              >
                <LogOut className="w-4 h-4 text-[#758496]" />
                <span>{copy.leave}</span>
              </button>
            </div>
          </footer>
        </>
      )}

      {isOpen && room && paymentRequiredInfo?.required && (
        <PaidRoomEntryModal
          isOpen={true}
          roomId={room.id}
          roomTitle={activeRoom?.title || paymentRequiredInfo.roomTitle}
          entryFee={paymentRequiredInfo.entryFee}
          userId={currentUser.id}
          userDisplayName={currentUser.displayName}
          onPaymentSuccess={retryAfterPayment}
          onCancel={onClose}
        />
      )}
    </BottomSheet>
  );
};

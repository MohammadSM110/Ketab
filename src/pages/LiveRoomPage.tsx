import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowLeft,
  Share2,
  Mic,
  MicOff,
  Hand,
  MessageSquare,
  Send,
  X,
  Volume2,
  Users,
  Copy,
  Check,
  Sparkles,
  Crown,
  Radio,
  LogOut,
  UserPlus,
  Clock,
  Calendar,
  AlertCircle,
  VolumeX,
  UserX,
  ShieldAlert,
  Ban,
  Settings,
  Bell,
  ExternalLink,
  User as UserIcon,
  Lock,
  PhoneOff,
  ArrowDown,
  BookOpen,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useCurrentUser } from '../core/user/UserContext';
import { usePublicProfile } from '../core/user/PublicProfileContext';
import { useLiveAudioRoom } from '../hooks/useLiveAudioRoom';
import { UserPersonaSwitcher } from '../components/common/UserPersonaSwitcher';
import { AudioParticipant } from '../types/audio';
import { ReportModal } from '../components/modals/ReportModal';
import { EditRoomModal } from '../components/modals/EditRoomModal';
import { PaidRoomEntryModal } from '../components/modals/PaidRoomEntryModal';
import { ModerationService } from '../services/moderation.service';
import { RoomService } from '../services/room.service';
import { useAuth } from '../core/auth/AuthContext';
import { AuthModal } from '../components/auth/AuthModal';
import { DEFAULT_AVATAR, handleAvatarImgError, handleCoverImgError } from '../types';
import { useWebRoute } from '../utils/webRoute';
import { getTopicLocalizedLabel } from '../utils/topics';
import { BottomSheet } from '../components/common/BottomSheet';
import { copyTextSafely } from '../utils/clipboard';
import { appConfig } from '../core/config/app.config';
import { useI18n } from '../core/i18n/I18nContext';
import { localizeHostName, localizeSessionInfo } from '../core/i18n/localizedCatalog';

export const LiveRoomPage: React.FC = () => {
  const navigate = useNavigate();
  const { webPath, isWebMode } = useWebRoute();
  const { roomId: rawRoomId } = useParams<{ roomId?: string }>();
  const roomId = rawRoomId || 'room-1-white-nights';

  const { currentUser } = useCurrentUser();
  const { openPublicProfile } = usePublicProfile();
  const { isAuthenticated } = useAuth();
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const {
    session,
    isHost,
    isSpeaker,
    isMicMuted,
    isSpeaking,
    audioLevel,
    hasHandRaised,
    micErrorMessage,
    durationSeconds,
    chatMessages,
    activeReactions,
    isRoomEndedModalOpen,
    isKickedModalOpen,
    kickMessage,
    isRoomCancelledModalOpen,
    paymentRequiredInfo,
    setIsRoomEndedModalOpen,
    setIsKickedModalOpen,
    setIsRoomCancelledModalOpen,
    retryAfterPayment,
    toggleMicrophone,
    toggleHandRaise,
    handleStartSession,
    handleEndSession,
    handleApproveSpeaker,
    handleRejectSpeaker,
    handleInviteSpeaker,
    handleDemoteSpeaker,
    handleKickParticipant,
    handleBanParticipant,
    handleForceMuteParticipant,
    handleTransferHost,
    handleEditRoom,
    handleCancelRoom,
    sendChatMessage,
    handleLeaveRoom,
  } = useLiveAudioRoom(roomId, currentUser, true);

  const copy =
    locale === 'en'
      ? {
          defaultGatheringName: 'Salon',
          defaultTitle: 'Reading & Discussion: White Nights',
          defaultSubtitle: 'Conversation on the novella and philosophical themes',
          defaultBook: 'White Nights',
          defaultAuthor: 'Fyodor Dostoevsky',
          defaultTopic: 'Literature & Psychology',
          brandName: 'LibRoom',
          linkCopiedWeb: 'Web room link copied.',
          linkCopyFailed: 'Could not copy link automatically.',
          linkCopiedApp: 'App deep link copied.',
          shareTitle: (t: string) => `Salon "${t}"`,
          shareText: (book: string) =>
            `Join the live audio discussion on "${book}" on LibRoom.`,
          followAdded: 'Added to your followed gatherings.',
          followRemoved: 'Unfollowed gathering.',
          userBlocked: (name: string) => `${name} has been blocked.`,
          backAria: 'Back',
          liveBadge: 'Live',
          cancelledBadge: 'Cancelled',
          completedBadge: 'Completed',
          scheduledBadge: 'Scheduled',
          privateFee: (fee: string) => `Private · ${fee} Toman`,
          editSettingsAria: 'Gathering settings & edit',
          shareAria: 'Share gathering',
          reportRoomAria: 'Report this gathering',
          hostBannerTitle: 'You are hosting this gathering',
          hostBannerDesc: 'Start the session to open the live audio stage for listeners.',
          startLiveBtn: 'Go Live Now',
          editBtn: 'Edit',
          scheduledTitle: 'This salon has not started yet',
          scheduledDesc: 'Follow to receive a notification as soon as it goes live.',
          followedBtn: 'Following',
          followBtn: 'Follow Salon',
          waitingRequests: (n: string) => `${n} reader(s) waiting to join stage`,
          requestsSubtitle: 'Pending requests to speak in the salon',
          reviewApproveBtn: 'Review & Approve',
          bookHeaderAria: 'Book details & salon topic',
          viewBookTitle: 'View book details page',
          bookCoverAlt: 'Book cover',
          bookPageTitle: 'Book page',
          speakingStatus: 'Speaking now',
          studioAudio: 'Studio audio quality',
          liveVoice: 'Live audio',
          topicsToggle: 'Discussion Topics & Synopsis',
          stageAria: 'Speakers Stage',
          stageTitle: 'Speakers Stage',
          speakersCount: (n: string) => `${n} on stage`,
          stageSubtitle: 'Live audio dialogue',
          hostCrownTitle: 'Salon Host',
          micClosedTitle: 'Microphone muted',
          micOpenTitle: 'Microphone live',
          youParen: '(You)',
          roleHost: 'Host',
          roleSpeaker: 'Speaker',
          roleListener: 'Listener',
          speakingNow: 'Speaking',
          openMicAria: 'Unmute microphone',
          muteMicAria: 'Mute microphone',
          mutedShort: 'Muted',
          liveShort: 'Live',
          stepDownTitle: 'Move down to listeners',
          forceMuteTitle: 'Force mute speaker',
          forceMuteToast: (name: string) => `Muted ${name}'s microphone.`,
          demoteTitle: 'Move to listeners',
          demoteToast: (name: string) => `${name} moved to listeners.`,
          listenersHeading: 'Listeners & Audience',
          capacityOf: (n: string) => `of ${n}`,
          listeningSubtitle: 'Listening in',
          noListeners: 'No listeners have joined this gathering yet.',
          chatTitle: 'Salon Live Chat',
          mobileChatTitle: 'In-Room Chat',
          messagesCount: (n: string) => `${n} messages`,
          chatPlaceholder: 'Write a message in the salon...',
          mobileChatPlaceholder: 'Write a message...',
          quietLeaveTitle: 'Leave the salon quietly',
          endSessionTitle: 'End gathering formally',
          endSessionAria: 'End gathering',
          micFooterOpen: 'Unmute mic',
          micFooterMute: 'Mute mic',
          micFooterUnmuteTip: 'Mic muted (click to unmute)',
          micFooterMuteTip: 'Mic live (click to mute)',
          listenerMicToast: 'Tap the Raise Hand button first to request to speak.',
          listenerMicAria: 'Microphone (raise your hand to speak)',
          requestsDrawerTitle: 'Speaking Requests Queue',
          cancelHandTitle: 'Cancel speaking request',
          raiseHandTitle: 'Request to speak',
          chatButtonTitle: 'Room chat',
          viewPublicProfile: 'View Public Profile',
          hostControlsLabel: 'Host Moderation Controls:',
          forceMuteBtn: 'Force Mute Microphone',
          demoteBtn: 'Move Down to Listeners',
          inviteStageBtn: 'Invite Directly to Stage',
          inviteStageToast: (name: string) => `Invited ${name} to the speaker stage.`,
          transferHostBtn: 'Transfer Host Privileges',
          transferHostToast: (name: string) => `Transferred host role to ${name}.`,
          kickBtn: 'Kick from Room',
          kickToast: (name: string) => `${name} was removed from the room.`,
          banBtn: 'Permanent Ban',
          banToast: (name: string) => `${name} was permanently banned from re-entering.`,
          reportUserBtn: 'Report User',
          blockUserBtn: 'Block This User for Me',
          requestsHeaderCount: (n: string) => `Stage Requests (${n})`,
          requestsHeaderDesc: 'Approve or decline participants requesting to speak',
          approveStageBtn: 'Approve',
          approvedToast: (name: string) => `${name} added to the speaker stage.`,
          declineBtn: 'Decline',
          declinedToast: (name: string) => `Declined ${name}'s request.`,
          noPendingRequests: 'No pending speaking requests right now.',
          shareModalTitle: 'Share Gathering',
          shareModalDesc: 'Invite fellow readers to join this conversation:',
          copyWebLink: 'Web Browser Link',
          copyDeepLink: 'Mobile App Deep Link',
          quietLeaveHeading: 'Leave Gathering Quietly',
          quietLeaveDesc: 'Leave this salon silently without interrupting the conversation?',
          confirmLeave: 'Yes, Leave',
          stayInRoom: 'Stay in Room',
          endDialogHeading: 'Formally End Gathering',
          endDialogDesc:
            'You are the host. Ending the session closes the audio stage for all attendees.',
          confirmEndBtn: 'End Gathering',
          cancel: 'Cancel',
          endedTitle: 'This gathering has ended',
          endedDesc: 'The host formally closed this session. Thank you for joining.',
          endedDuration: 'Session duration:',
          backHome: 'Back to Home',
          kickedTitle: 'Access Restricted',
          kickedFallback: 'You were removed from this room by the host.',
          cancelledTitle: 'This gathering was cancelled',
          cancelledDesc:
            'The host cancelled this session. Explore other live and upcoming book salons on the home feed.',
          cancelledRefundNote:
            'Your paid entry fee has been automatically refunded to your wallet.',
          viewOtherRooms: 'Browse Other Gatherings',
          reportSuccessToast: 'Report submitted successfully.',
          authSuccessToast: 'Signed in successfully.',
          paidEntryToast: 'Entry paid. Connecting to the salon...',
        }
      : locale === 'ar'
      ? {
          defaultGatheringName: 'المجلس',
          defaultTitle: 'قراءة ومناقشة الليالي البيضاء',
          defaultSubtitle: 'حوار حول الرواية والأبعاد الفلسفية',
          defaultBook: 'الليالي البيضاء',
          defaultAuthor: 'فيودور دوستويفسكي',
          defaultTopic: 'الأدب وعلم النفس',
          brandName: 'لايبروم',
          linkCopiedWeb: 'تم نسخ رابط الويب للغرفة.',
          linkCopyFailed: 'تعذر نسخ الرابط تلقائياً.',
          linkCopiedApp: 'تم نسخ رابط التطبيق المباشر.',
          shareTitle: (t: string) => `مجلس «${t}»`,
          shareText: (book: string) => `انضم إلى الحوار الصوتي حول كتاب «${book}» في لايبروم.`,
          followAdded: 'تمت إضافة المجلس إلى قائمة المتابَعة.',
          followRemoved: 'تم إلغاء متابعة المجلس.',
          userBlocked: (name: string) => `تم حظر المستخدم ${name}.`,
          backAria: 'رجوع',
          liveBadge: 'مباشر',
          cancelledBadge: 'ملغي',
          completedBadge: 'منتهي',
          scheduledBadge: 'مجدول',
          privateFee: (fee: string) => `خاص · ${fee} تومان`,
          editSettingsAria: 'إعدادات وتعديل المجلس',
          shareAria: 'مشاركة المجلس',
          reportRoomAria: 'الإبلاغ عن هذا المجلس',
          hostBannerTitle: 'أنت مضيف هذا المجلس',
          hostBannerDesc: 'ابدأ الجلسة لفتح المنصة الصوتية المباشرة أمام المشاركين.',
          startLiveBtn: 'بدء البث المباشر',
          editBtn: 'تعديل',
          scheduledTitle: 'لم يبدأ هذا المجلس بعد',
          scheduledDesc: 'تابعه ليصلك إشعار فور بدء الجلسة.',
          followedBtn: 'تتابعه',
          followBtn: 'متابعة المجلس',
          waitingRequests: (n: string) => `${n} في انتظار الصعود إلى المنصة`,
          requestsSubtitle: 'طلبات المشاركين للمداخلة الصوتية',
          reviewApproveBtn: 'عرض وموافقة',
          bookHeaderAria: 'معلومات الكتاب وموضوع الحوار',
          viewBookTitle: 'عرض صفحة الكتاب',
          bookCoverAlt: 'غلاف الكتاب',
          bookPageTitle: 'صفحة الكتاب',
          speakingStatus: 'قيد التحدث',
          studioAudio: 'جودة صوت استوديو',
          liveVoice: 'صوت مباشر',
          topicsToggle: 'محاور الحوار ونبذة عن الكتاب',
          stageAria: 'منصة المتحدثين',
          stageTitle: 'منصة المتحدثين',
          speakersCount: (n: string) => `${n} متحدثين`,
          stageSubtitle: 'حوار مباشر على المنصة',
          hostCrownTitle: 'مضيف المجلس',
          micClosedTitle: 'الميكروفون مغلق',
          micOpenTitle: 'الميكروفون مفتوح',
          youParen: '(أنت)',
          roleHost: 'المضيف',
          roleSpeaker: 'متحدث',
          roleListener: 'مستمع',
          speakingNow: 'يتحدث الآن',
          openMicAria: 'فتح الميكروفون',
          muteMicAria: 'كتم الميكروفون',
          mutedShort: 'مكتوم',
          liveShort: 'مفتوح',
          stepDownTitle: 'النزول إلى قسم المستمعين',
          forceMuteTitle: 'كتم ميكروفون المتحدث',
          forceMuteToast: (name: string) => `تم كتم ميكروفون ${name}.`,
          demoteTitle: 'نقل إلى المستمعين',
          demoteToast: (name: string) => `تم نقل ${name} إلى المستمعين.`,
          listenersHeading: 'المستمعون والحضور',
          capacityOf: (n: string) => `من ${n}`,
          listeningSubtitle: 'يستمعون الآن',
          noListeners: 'لم ينضم مستمعون إلى هذا المجلس بعد.',
          chatTitle: 'المحادثة النصية للمجلس',
          mobileChatTitle: 'محادثة هذا المجلس',
          messagesCount: (n: string) => `${n} رسالة`,
          chatPlaceholder: 'اكتب رسالة في المجلس...',
          mobileChatPlaceholder: 'اكتب رسالة...',
          quietLeaveTitle: 'مغادرة الغرفة بهدوء',
          endSessionTitle: 'إنهاء المجلس رسمياً',
          endSessionAria: 'إنهاء المجلس',
          micFooterOpen: 'تشغيل الميكروفون',
          micFooterMute: 'إغلاق الميكروفون',
          micFooterUnmuteTip: 'الميكروفون مغلق (انقر للتشغيل)',
          micFooterMuteTip: 'الميكروفون مفتوح (انقر للإغلاق)',
          listenerMicToast: 'للتحدث في المجلس، اضغط أولاً على زر طلب التحدث.',
          listenerMicAria: 'الميكروفون (ارفع يدك للتحدث)',
          requestsDrawerTitle: 'قائمة طلبات التحدث',
          cancelHandTitle: 'إلغاء طلب التحدث',
          raiseHandTitle: 'طلب التحدث',
          chatButtonTitle: 'المحادثة النصية للغرفة',
          viewPublicProfile: 'عرض الملف العام',
          hostControlsLabel: 'صلاحيات إدارة المضيف:',
          forceMuteBtn: 'كتم الميكروفون قسرياً',
          demoteBtn: 'إنزال من المنصة إلى المستمعين',
          inviteStageBtn: 'دعوة مباشرة إلى منصة المتحدثين',
          inviteStageToast: (name: string) => `تمت دعوة ${name} إلى منصة المتحدثين.`,
          transferHostBtn: 'نقل إدارة الغرفة لهذا المستخدم',
          transferHostToast: (name: string) => `تم نقل إدارة الغرفة إلى ${name}.`,
          kickBtn: 'إخراج من الغرفة',
          kickToast: (name: string) => `تم إخراج ${name} من المجلس.`,
          banBtn: 'حظر دائم',
          banToast: (name: string) => `تم حظر ${name} ومنعه من الدخول مجدداً.`,
          reportUserBtn: 'الإبلاغ عن مخالفة المستخدم',
          blockUserBtn: 'حظر هذا المستخدم لديّ',
          requestsHeaderCount: (n: string) => `طلبات التحدث (${n})`,
          requestsHeaderDesc: 'قبول أو رفض المشاركين الراغبين في التحدث',
          approveStageBtn: 'قبول بالمنصة',
          approvedToast: (name: string) => `تمت إضافة ${name} إلى المنصة.`,
          declineBtn: 'رفض',
          declinedToast: (name: string) => `تم رفض طلب ${name}.`,
          noPendingRequests: 'لا توجد طلبات تحدث في الانتظار حالياً.',
          shareModalTitle: 'مشاركة المجلس',
          shareModalDesc: 'ادعُ أصدقاءك القرّاء للانضمام إلى هذا الحوار:',
          copyWebLink: 'رابط صفحة الويب (المتصفح)',
          copyDeepLink: 'رابط التطبيق المباشر (Deep Link)',
          quietLeaveHeading: 'مغادرة المجلس بهدوء',
          quietLeaveDesc: 'هل تريد الخروج بصمت دون مقاطعة الحوار؟',
          confirmLeave: 'نعم، خروج',
          stayInRoom: 'البقاء في الغرفة',
          endDialogHeading: 'إنهاء المجلس رسمياً',
          endDialogDesc:
            'أنت مضيف هذه الغرفة. عند إنهاء الجلسة ستُغلق المنصة الصوتية لجميع المشاركين.',
          confirmEndBtn: 'إنهاء رسمي للمجلس',
          cancel: 'إلغاء',
          endedTitle: 'انتهى هذا المجلس',
          endedDesc: 'أنهى المضيف الجلسة رسمياً. شكراً لحضوركم ومشاركتكم.',
          endedDuration: 'مدة الجلسة:',
          backHome: 'العودة إلى الرئيسية',
          kickedTitle: 'تعذر الوصول إلى المجلس',
          kickedFallback: 'تم إخراجك من هذه الغرفة من قِبل المضيف.',
          cancelledTitle: 'تم إلغاء هذا المجلس',
          cancelledDesc:
            'ألغى المضيف هذه الجلسة. يمكنك استعراض مجالس أخرى من الصفحة الرئيسية.',
          cancelledRefundNote: 'تم رد رسوم الدخول المدفوعة تلقائياً إلى محفظتك.',
          viewOtherRooms: 'تصفح المجالس الأخرى',
          reportSuccessToast: 'تم تسجيل البلاغ بنجاح.',
          authSuccessToast: 'تم تسجيل الدخول بنجاح.',
          paidEntryToast: 'تم دفع رسوم الدخول. جاري الاتصال بالمجلس...',
        }
      : {
          defaultGatheringName: 'هم‌نشینی',
          defaultTitle: 'خوانش و تحلیل شب‌های روشن',
          defaultSubtitle: 'گفت‌وگو پیرامون رمان و درونمایه‌های فلسفی',
          defaultBook: 'شب‌های روشن',
          defaultAuthor: 'فئودور داستایفسکی',
          defaultTopic: 'ادبیات و روان‌شناسی',
          brandName: 'لایبروم',
          linkCopiedWeb: 'پیوند وب اتاق کپی شد.',
          linkCopyFailed: 'امکان کپی خودکار پیوند وجود نداشت.',
          linkCopiedApp: 'پیوند اختصاصی اپلیکیشن کپی شد.',
          shareTitle: (t: string) => `هم‌نشینی «${t}»`,
          shareText: (book: string) =>
            `به گفت‌وگوی صوتی پیرامون کتاب «${book}» در لایبروم بپیوندید.`,
          followAdded: 'این هم‌نشینی به دنبال‌شده‌های شما اضافه شد.',
          followRemoved: 'لغو دنبال‌کردن هم‌نشینی.',
          userBlocked: (name: string) => `کاربر ${name} مسدود شد.`,
          backAria: 'بازگشت',
          liveBadge: 'زنده',
          cancelledBadge: 'لغوشده',
          completedBadge: 'روم پایان‌یافته',
          scheduledBadge: 'زمان‌بندی‌شده',
          privateFee: (fee: string) => `خصوصی · ${fee} تومان`,
          editSettingsAria: 'تنظیمات و ویرایش هم‌نشینی',
          shareAria: 'اشتراک‌گذاری هم‌نشینی',
          reportRoomAria: 'گزارش این هم‌نشینی',
          hostBannerTitle: 'شما میزبان این هم‌نشینی هستید',
          hostBannerDesc: 'برای گشودن درب‌های استیج صوتی به روی شرکت‌کنندگان، روم را آغاز فرمایید.',
          startLiveBtn: 'آغاز روم زنده',
          editBtn: 'ویرایش',
          scheduledTitle: 'این روم هنوز آغاز نشده است',
          scheduledDesc: 'با دنبال کردن، هنگام شروع اعلان دریافت کنید.',
          followedBtn: 'دنبال‌شده',
          followBtn: 'دنبال کردن روم',
          waitingRequests: (n: string) => `${n} نفر در انتظار بالا آمدن به استیج`,
          requestsSubtitle: 'درخواست‌های همراهان برای مشارکت در گفت‌وگو',
          reviewApproveBtn: 'مشاهده و تایید',
          bookHeaderAria: 'اطلاعات کتاب و موضوع گفت‌وگو',
          viewBookTitle: 'مشاهده صفحه اختصاصی کتاب',
          bookCoverAlt: 'جلد کتاب',
          bookPageTitle: 'صفحه کتاب',
          speakingStatus: 'در حال گفت‌وگو',
          studioAudio: 'کیفیت صوتی استودیویی',
          liveVoice: 'صدای زنده',
          topicsToggle: 'محورهای گفت‌وگو و معرفی',
          stageAria: 'استیج سخنرانان',
          stageTitle: 'استیج سخنرانان',
          speakersCount: (n: string) => `${n} هم‌کلام`,
          stageSubtitle: 'گفت‌وگوی زنده روی تریبون',
          hostCrownTitle: 'میزبان روم',
          micClosedTitle: 'میکروفون بسته',
          micOpenTitle: 'میکروفون باز',
          youParen: '(شما)',
          roleHost: 'میزبان',
          roleSpeaker: 'سخنران',
          roleListener: 'شنونده',
          speakingNow: 'در حال صحبت',
          openMicAria: 'باز کردن میکروفون',
          muteMicAria: 'بستن میکروفون',
          mutedShort: 'بی‌صدا',
          liveShort: 'باز',
          stepDownTitle: 'پایین آمدن به بخش شنوندگان',
          forceMuteTitle: 'بستن میکروفون سخنران',
          forceMuteToast: (name: string) => `میکروفون ${name} بسته شد.`,
          demoteTitle: 'انتقال به شنوندگان',
          demoteToast: (name: string) => `${name} به بخش شنوندگان انتقال یافت.`,
          listenersHeading: 'شنوندگان و همراهان',
          capacityOf: (n: string) => `از ${n}`,
          listeningSubtitle: 'در حال گوش سپردن',
          noListeners: 'هنوز شنونده‌ای وارد این روم نشده است.',
          chatTitle: 'گفت‌وگوی متنی هم‌نشینی',
          mobileChatTitle: 'گفت‌وگوی متنی این هم‌نشینی',
          messagesCount: (n: string) => `${n} پیام`,
          chatPlaceholder: 'نوشتن پیام در هم‌نشینی...',
          mobileChatPlaceholder: 'نوشتن پیام در روم...',
          quietLeaveTitle: 'خروج آرام از اتاق',
          endSessionTitle: 'پایان دادن رسمی به روم',
          endSessionAria: 'پایان روم',
          micFooterOpen: 'روشن کردن میکروفون',
          micFooterMute: 'بستن میکروفون',
          micFooterUnmuteTip: 'میکروفون بسته (کلیک برای باز کردن)',
          micFooterMuteTip: 'میکروفون باز (کلیک برای بستن)',
          listenerMicToast: 'برای صحبت در روم، ابتدا دکمه درخواست گفت‌وگو را بزنید.',
          listenerMicAria: 'میکروفون (برای سخنرانی دست خود را بالا ببرید)',
          requestsDrawerTitle: 'لیست درخواست‌های گفت‌وگو',
          cancelHandTitle: 'انصراف از درخواست گفت‌وگو',
          raiseHandTitle: 'درخواست گفت‌وگو',
          chatButtonTitle: 'گفت‌وگوی متنی اتاق',
          viewPublicProfile: 'مشاهده پروفایل عمومی',
          hostControlsLabel: 'اختیارات مدیریتی میزبان:',
          forceMuteBtn: 'بستن اجباری میکروفون',
          demoteBtn: 'پایین آوردن از استیج به شنوندگان',
          inviteStageBtn: 'دعوت مستقیم به استیج سخنرانان',
          inviteStageToast: (name: string) => `${name} به استیج سخنرانان دعوت شد.`,
          transferHostBtn: 'واگذاری مدیریت اتاق به این کاربر',
          transferHostToast: (name: string) => `مدیریت اتاق به ${name} واگذار شد.`,
          kickBtn: 'اخراج از اتاق',
          kickToast: (name: string) => `کاربر ${name} از هم‌نشینی اخراج شد.`,
          banBtn: 'مسدودسازی دائم',
          banToast: (name: string) => `کاربر ${name} مسدود و از ورود مجدد منع شد.`,
          reportUserBtn: 'گزارش تخلف کاربر',
          blockUserBtn: 'مسدود کردن این کاربر برای من',
          requestsHeaderCount: (n: string) => `درخواست‌های گفت‌وگو (${n})`,
          requestsHeaderDesc: 'تایید یا رد همراهانی که تقاضای صحبت دارند',
          approveStageBtn: 'تایید استیج',
          approvedToast: (name: string) => `${name} به استیج سخنرانان اضافه شد.`,
          declineBtn: 'رد',
          declinedToast: (name: string) => `درخواست ${name} رد شد.`,
          noPendingRequests: 'در حال حاضر هیچ درخواستی در صف انتظار وجود ندارد.',
          shareModalTitle: 'اشتراک‌گذاری هم‌نشینی',
          shareModalDesc: 'دوستان کتاب‌خوان خود را به این گفت‌وگو دعوت نمایید:',
          copyWebLink: 'پیوند صفحه وب (مرورگر)',
          copyDeepLink: 'پیوند مستقیم اپلیکیشن (Deep Link)',
          quietLeaveHeading: 'خروج آرام از هم‌نشینی',
          quietLeaveDesc: 'آیا می‌خواهید بی‌صدا و بدون ایجاد وقفه در گفت‌وگو، از این اتاق خارج شوید؟',
          confirmLeave: 'بله، خروج',
          stayInRoom: 'ماندن در اتاق',
          endDialogHeading: 'پایان دادن رسمی به روم',
          endDialogDesc:
            'شما میزبان این اتاق هستید. با پایان جلسه، استیج صوتی برای تمام شرکت‌کنندگان بسته خواهد شد.',
          confirmEndBtn: 'پایان رسمی روم',
          cancel: 'انصراف',
          endedTitle: 'این هم‌نشینی به پایان رسید',
          endedDesc: 'میزبان روم جلسه را به پایان رساند. از همراهی و هم‌کلامی شما سپاسگزاریم.',
          endedDuration: 'مدت زمان روم:',
          backHome: 'بازگشت به صفحه اصلی',
          kickedTitle: 'عدم دسترسی به هم‌نشینی',
          kickedFallback: 'شما توسط میزبان از این اتاق خارج شدید.',
          cancelledTitle: 'این هم‌نشینی لغو شده است',
          cancelledDesc:
            'میزبان برگزاری این روم را لغو کرده است. می‌توانید هم‌نشینی‌های دیگر را در صفحه اصلی بررسی کنید.',
          cancelledRefundNote:
            'مبلغ ورودی پرداخت‌شده به‌صورت خودکار به کیف پول شما بازگردانده شد.',
          viewOtherRooms: 'مشاهده سایر هم‌نشینی‌ها',
          reportSuccessToast: 'گزارش تخلف با موفقیت ثبت شد.',
          authSuccessToast: 'با موفقیت وارد شدید.',
          paidEntryToast: 'پرداخت ورودی انجام شد. در حال اتصال به هم‌نشینی...',
        };

  const localizedSession = localizeSessionInfo(
    session?.roomId || roomId,
    session?.bookId,
    {
      title: session?.title,
      subtitle: session?.subtitle,
      description: session?.description,
      categoryName: session?.categoryName,
      bookTitle: session?.bookTitle,
      bookAuthor: session?.bookAuthor,
    },
    locale
  );

  // Local UI States
  const [activeTab, setActiveTab] = useState<'room' | 'chat' | 'participants'>('room');
  const [isFollowed, setIsFollowed] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [selectedParticipant, setSelectedParticipant] = useState<AudioParticipant | null>(null);
  const [isRequestsDrawerOpen, setIsRequestsDrawerOpen] = useState(false);
  const [isQuietLeaveOpen, setIsQuietLeaveOpen] = useState(false);
  const [isEndSessionDialogOpen, setIsEndSessionDialogOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'room' | 'user';
    targetId: string;
    targetTitle: string;
  }>({
    targetType: 'room',
    targetId: roomId,
    targetTitle: localizedSession.title || copy.defaultGatheringName,
  });

  const [newChatText, setNewChatText] = useState('');
  const [isBookDetailsOpen, setIsBookDetailsOpen] = useState(false);
  const desktopChatScrollRef = useRef<HTMLDivElement>(null);
  const mobileChatScrollRef = useRef<HTMLDivElement>(null);
  const desktopChatInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastSentChatRef = useRef<{ text: string; time: number }>({ text: '', time: 0 });

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, 2500);
  };

  const formatDuration = (totalSec: number) => {
    const pad = (n: number) =>
      formatNumber(n, { minimumIntegerDigits: 2, useGrouping: false });
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  };

  useEffect(() => {
    if (desktopChatScrollRef.current) {
      desktopChatScrollRef.current.scrollTop = desktopChatScrollRef.current.scrollHeight;
    }
    if (mobileChatScrollRef.current) {
      mobileChatScrollRef.current.scrollTop = mobileChatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, activeTab]);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setIsAuthModalOpen(true);
      return;
    }
    const trimmed = newChatText.trim();
    if (!trimmed) return;

    const now = Date.now();
    if (lastSentChatRef.current.text === trimmed && now - lastSentChatRef.current.time < 450) {
      return;
    }
    lastSentChatRef.current = { text: trimmed, time: now };
    setNewChatText('');
    sendChatMessage(trimmed);
  };

  const handleCopyLink = async () => {
    const ok = await copyTextSafely(window.location.href);
    showToast(ok ? copy.linkCopiedWeb : copy.linkCopyFailed);
  };

  const handleCopyDeepLink = async () => {
    const deepLink = `ketabgap://room/${roomId}`;
    const ok = await copyTextSafely(deepLink);
    showToast(ok ? copy.linkCopiedApp : copy.linkCopyFailed);
  };

  const handleShareSystem = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: copy.shareTitle(localizedSession.title || copy.brandName),
          text: copy.shareText(localizedSession.bookTitle || localizedSession.title || copy.brandName),
          url: window.location.href,
        });
      } catch {}
    } else {
      setIsShareModalOpen(true);
    }
  };

  const handleQuietExit = () => {
    handleLeaveRoom();
    navigate(webPath('/'));
  };

  const handleToggleFollow = async () => {
    const nextState = !isFollowed;
    setIsFollowed(nextState);
    await RoomService.toggleFollowRoom(roomId, currentUser.id);
    showToast(nextState ? copy.followAdded : copy.followRemoved);
  };

  const handleBlockUserAction = async (targetUser: AudioParticipant) => {
    const localizedName = localizeHostName(targetUser.id, targetUser.displayName, locale);
    await ModerationService.blockUser(currentUser.id, targetUser.id, localizedName);
    setSelectedParticipant(null);
    showToast(copy.userBlocked(localizedName));
  };

  const pendingRequestsCount = session?.speakingRequests?.length || 0;
  const totalCount = (session?.speakers?.length || 0) + (session?.listeners?.length || 0);
  const anySpeakerSpeaking =
    isSpeaking || Boolean(session?.speakers?.some((sp) => sp.id !== currentUser.id && sp.isSpeaking));

  const cardSurface =
    'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] shadow-[0_8px_28px_-10px_rgba(38,54,74,0.08)]';

  const subtleSurface =
    'bg-[#F2EEE5] dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C]';

  const primaryText = 'text-[#26364A] dark:text-[#F5F0E6]';
  const secondaryText = 'text-[#758496] dark:text-[#9FAFC2]';
  const accentText = 'text-[#87672B] dark:text-[#D4BC84]';

  const selectedParticipantLocalizedName = selectedParticipant
    ? localizeHostName(selectedParticipant.id, selectedParticipant.displayName, locale)
    : '';

  return (
    <div
      className="min-h-screen w-full relative flex flex-col justify-between overflow-x-hidden select-none transition-colors duration-300 bg-[#F2EEE5] dark:bg-[#141B24]"
      dir={direction}
    >
      {/* Top Header Ambient Glow */}
      <div
        className="absolute top-0 inset-x-0 h-[340px] pointer-events-none opacity-90 dark:opacity-30"
        style={{
          background:
            'radial-gradient(ellipse 80% 100% at 50% -15%, rgba(193, 164, 107, 0.28) 0%, rgba(242, 238, 229, 0.45) 48%, rgba(242, 238, 229, 0) 100%)',
        }}
      />

      {/* Floating Animated Emojis */}
      <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
        {activeReactions.map((rx) => (
          <div
            key={rx.id}
            className="absolute bottom-28 end-8 text-3xl animate-in slide-in-from-bottom duration-700 ease-out flex items-center gap-1.5"
            style={{
              animation: 'floatUp 3s ease-out forwards',
            }}
          >
            <span>{rx.emoji}</span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs border text-[#26364A] dark:text-[#F5F0E6] bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 border-[#E5DFD3] dark:border-[#2F435C]">
              {rx.senderName}
            </span>
          </div>
        ))}
      </div>

      {/* Interactive Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-[#26364A] dark:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C1A46B]/45">
            <Sparkles className="w-4 h-4 text-[#D4BC84]" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* ===================== TOP BAR ===================== */}
      <header
        className={`w-full mx-auto pt-3.5 pb-1 px-4 sm:px-6 flex items-center justify-between gap-3 z-20 ${
          isWebMode ? 'max-w-[1380px] lg:px-8' : 'max-w-6xl'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleQuietExit}
            className="w-10 h-10 rounded-full shadow-xs border flex items-center justify-center transition active:scale-95 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] hover:border-[#C1A46B] shrink-0"
            aria-label={copy.backAria}
          >
            {isRtl ? (
              <ArrowRight className="w-5 h-5 stroke-[2.2]" />
            ) : (
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            )}
          </button>

          {/* Status Badge */}
          {session?.status === 'live' ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border shadow-2xs bg-[#C1A46B]/15 dark:bg-[#C1A46B]/20 border-[#C1A46B]/35 shrink-0">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-[#C1A46B]" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#87672B] dark:bg-[#D4BC84]" />
              </span>
              <span className="text-xs font-black text-[#87672B] dark:text-[#D4BC84]">
                {copy.liveBadge}
              </span>
              <span className="font-mono text-[11px] font-bold border-s ps-1.5 tabular-nums text-[#26364A] dark:text-[#F5F0E6] border-[#C1A46B]/35">
                {formatDuration(durationSeconds)}
              </span>
            </div>
          ) : session?.status === 'cancelled' ? (
            <div className="flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/60 px-3 py-1.5 rounded-full border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold shrink-0">
              <span>{copy.cancelledBadge}</span>
            </div>
          ) : session?.status === 'completed' ? (
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold shrink-0 ${subtleSurface} ${secondaryText}`}>
              <span>{copy.completedBadge}</span>
              {durationSeconds > 0 && (
                <span className="font-mono text-[11px] font-bold border-s ps-1.5 tabular-nums border-[#E5DFD3] dark:border-[#2F435C]">
                  {formatDuration(durationSeconds)}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold shrink-0 bg-[#C1A46B]/15 dark:bg-[#C1A46B]/20 border-[#C1A46B]/35 text-[#87672B] dark:text-[#D4BC84]">
              <Clock className={`w-3.5 h-3.5 ${accentText}`} />
              <span>{copy.scheduledBadge}</span>
            </div>
          )}

          {session?.isPrivatePaid && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[10.5px] font-extrabold px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-[#1E3A8A]/60 text-[#1D4ED8] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-[#2563EB]/40 shrink-0">
              <Lock className="w-3 h-3" />
              <span>{copy.privateFee(formatNumber(session.entryFee || 0))}</span>
            </span>
          )}
        </div>

        {/* End Side: Persona Switcher (feature-flagged), Host Settings & Share */}
        <div className="flex items-center gap-2 shrink-0">
          {appConfig.features.enableTestParticipantSwitcher && <UserPersonaSwitcher compact />}

          {isHost && session?.status !== 'completed' && session?.status !== 'cancelled' && (
            <button
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              className="w-9 h-9 rounded-full shadow-xs border flex items-center justify-center transition active:scale-95 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] hover:border-[#C1A46B]"
              title={copy.editSettingsAria}
              aria-label={copy.editSettingsAria}
            >
              <Settings className="w-4 h-4 stroke-[2]" />
            </button>
          )}

          <button
            type="button"
            onClick={handleShareSystem}
            className="w-9 h-9 rounded-full shadow-xs border flex items-center justify-center transition active:scale-95 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] hover:border-[#C1A46B]"
            title={copy.shareAria}
            aria-label={copy.shareAria}
          >
            <Share2 className="w-4 h-4 stroke-[2]" />
          </button>

          <button
            type="button"
            onClick={() => {
              setReportTarget({
                targetType: 'room',
                targetId: roomId,
                targetTitle: localizedSession.title || copy.defaultGatheringName,
              });
              setIsReportModalOpen(true);
            }}
            className="w-9 h-9 rounded-full shadow-xs border flex items-center justify-center text-[#758496] dark:text-[#9FAFC2] hover:text-rose-500 transition active:scale-95 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]"
            title={copy.reportRoomAria}
            aria-label={copy.reportRoomAria}
          >
            <ShieldAlert className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ===================== RESPONSIVE MAIN CONTENT ===================== */}
      <main
        className={`w-full mx-auto flex-1 px-4 sm:px-6 pt-3 pb-32 z-10 overflow-y-auto no-scrollbar ${
          isWebMode ? 'max-w-[1380px] lg:px-8' : 'max-w-6xl'
        }`}
      >
        {/* Host Live Start Banner */}
        {isHost && session?.status === 'scheduled' && (
          <div className="mb-4 p-4 rounded-[26px] text-[#FAF8F5] border shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in duration-200 bg-[#26364A] dark:bg-[#1B2735] border-[#C1A46B]/40">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-black text-[#D4BC84]">
                <Radio className="w-4 h-4 animate-pulse text-[#C1A46B]" />
                <span>{copy.hostBannerTitle}</span>
              </div>
              <p className="text-[11px] text-[#D6D0C4] leading-tight">
                {copy.hostBannerDesc}
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleStartSession}
                className="flex-1 sm:flex-initial px-4 py-2.5 rounded-[18px] text-xs font-black shadow-md active:scale-95 transition text-center bg-[#C1A46B] hover:bg-[#D4BC84] text-[#141B24]"
              >
                {copy.startLiveBtn}
              </button>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                className="px-3 py-2.5 rounded-[18px] bg-white/10 hover:bg-white/15 text-[#FAF8F5] text-xs font-bold transition text-center"
              >
                {copy.editBtn}
              </button>
            </div>
          </div>
        )}

        {/* Non-host Scheduled Room Notice */}
        {!isHost && session?.status === 'scheduled' && (
          <div className="mb-4 p-4 rounded-[26px] border shadow-md flex items-center justify-between gap-3 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#C1A46B]/35">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center bg-[#26364A] text-[#D4BC84] shrink-0">
                <Calendar className="w-5 h-5 text-[#D4BC84]" />
              </div>
              <div>
                <span className={`text-xs font-black block ${primaryText}`}>
                  {copy.scheduledTitle}
                </span>
                <span className={`text-[11px] ${secondaryText}`}>
                  {copy.scheduledDesc}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleFollow}
              className={`px-3.5 py-2 rounded-[18px] text-xs font-black transition flex items-center gap-1.5 shadow-xs shrink-0 ${
                isFollowed
                  ? 'bg-[#C1A46B] text-[#141B24]'
                  : 'bg-[#26364A] text-[#FAF8F5] dark:bg-[#C1A46B] dark:text-[#141B24]'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{isFollowed ? copy.followedBtn : copy.followBtn}</span>
            </button>
          </div>
        )}

        {/* Speaking Requests Host Notification Banner */}
        {isHost && pendingRequestsCount > 0 && (
          <div className="mb-4 p-3.5 rounded-[22px] border shadow-md flex items-center justify-between gap-3 animate-bounce-subtle bg-[#FAF8F5] dark:bg-[#1B2735] border-[#C1A46B]">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold bg-[#C1A46B] text-[#141B24] shrink-0">
                <Hand className="w-4 h-4 animate-bounce" />
              </div>
              <div>
                <span className={`text-xs font-black block ${primaryText}`}>
                  {copy.waitingRequests(formatNumber(pendingRequestsCount))}
                </span>
                <span className={`text-[10px] ${accentText}`}>
                  {copy.requestsSubtitle}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsRequestsDrawerOpen(true)}
              className="px-3.5 py-1.5 rounded-[18px] text-xs font-black shadow-xs active:scale-95 transition bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] shrink-0"
            >
              {copy.reviewApproveBtn}
            </button>
          </div>
        )}

        {/* Microphone Error Banner */}
        {micErrorMessage && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{micErrorMessage}</span>
          </div>
        )}

        {/* Grid Container for Desktop Multi-Column (Start: Stage Pane, End: Chat Panel) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Conversation & Speaker Stage Pane */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            {/* COMPACT REFINED BOOK & TOPIC HEADER ABOVE SPEAKER STAGE */}
            <section
              aria-label={copy.bookHeaderAria}
              className={`rounded-[28px] border p-4 sm:p-5 transition-colors ${cardSurface}`}
            >
              <div className="flex items-start gap-3.5 sm:gap-4">
                {/* Compact Tactile Book Cover */}
                <button
                  type="button"
                  onClick={() => {
                    if (session?.bookId) {
                      navigate(webPath(`/book/${session.bookId}`));
                    }
                  }}
                  disabled={!session?.bookId}
                  title={session?.bookId ? copy.viewBookTitle : localizedSession.bookTitle || copy.brandName}
                  className={`relative shrink-0 group text-start ${
                    session?.bookId ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  {session?.coverImageUrl ? (
                    <div className="relative w-14 h-20 sm:w-16 sm:h-[92px] rounded-[12px] overflow-hidden border border-[#E5DFD3] dark:border-[#2F435C] shadow-[0_8px_20px_-4px_rgba(38,54,74,0.22)] transition-transform duration-300 group-hover:scale-[1.03]">
                      <img
                        src={session.coverImageUrl}
                        alt={localizedSession.bookTitle || localizedSession.title || copy.bookCoverAlt}
                        referrerPolicy="no-referrer"
                        onError={handleCoverImgError}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-y-0 start-0 w-1.5 rtl:bg-gradient-to-r ltr:bg-gradient-to-l from-black/30 to-transparent" />
                    </div>
                  ) : (
                    <div
                      className="relative w-14 h-20 sm:w-16 sm:h-[92px] rounded-[12px] flex flex-col justify-between p-2 overflow-hidden border text-[#FAF8F5] border-[#C1A46B]/45 transition-transform duration-300 group-hover:scale-[1.03]"
                      style={{
                        background:
                          'linear-gradient(145deg, #26364A 0%, #1B2735 65%, #111822 100%)',
                        boxShadow:
                          '-6px 10px 20px -5px rgba(38, 54, 74, 0.35), 2px 0 6px rgba(193, 164, 107, 0.2) inset',
                      }}
                    >
                      <div className="absolute inset-y-0 start-0 w-1.5 rtl:bg-gradient-to-r ltr:bg-gradient-to-l from-black/45 via-white/10 to-transparent border-e border-[#C1A46B]/30" />
                      <span className="text-[7px] font-bold text-[#D4BC84] ps-1">{copy.brandName}</span>
                      <span className="text-[10px] font-black leading-tight text-center ps-1 line-clamp-2 text-[#FAF8F5]">
                        {localizedSession.bookTitle || localizedSession.title || copy.defaultBook}
                      </span>
                      <span className="text-[7px] text-[#C8D1DC] truncate ps-1 text-center">
                        {localizedSession.bookAuthor || copy.defaultAuthor}
                      </span>
                    </div>
                  )}
                </button>

                {/* Book Metadata & Conversation Title */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold ${secondaryText}`}>
                    <span className={accentText}>
                      {getTopicLocalizedLabel(localizedSession.categoryName, locale) || copy.defaultTopic}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`inline-flex items-center gap-1 ${primaryText}`}>
                      <BookOpen className={`w-3 h-3 ${accentText}`} />
                      <span className="truncate max-w-[160px] sm:max-w-[240px]">
                        {localizedSession.bookTitle || localizedSession.title || copy.defaultBook}
                      </span>
                    </span>
                    {localizedSession.bookAuthor && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[140px]">{localizedSession.bookAuthor}</span>
                      </>
                    )}
                    {session?.bookId && (
                      <button
                        type="button"
                        onClick={() => navigate(webPath(`/book/${session.bookId}`))}
                        className={`inline-flex items-center gap-0.5 hover:underline ${accentText}`}
                        title={copy.bookPageTitle}
                      >
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Conversation Title & Subtitle */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <h1 className={`text-base sm:text-xl font-black tracking-tight leading-snug ${primaryText}`}>
                        {localizedSession.title || copy.defaultTitle}
                      </h1>
                      {(localizedSession.subtitle || !localizedSession.description) && (
                        <p className={`text-xs sm:text-[13px] font-medium line-clamp-1 ${secondaryText}`}>
                          {localizedSession.subtitle || copy.defaultSubtitle}
                        </p>
                      )}
                    </div>

                    {/* Compact Equalizer Indicator */}
                    <div
                      className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border shrink-0 ${subtleSurface}`}
                      title={anySpeakerSpeaking ? copy.speakingStatus : copy.studioAudio}
                    >
                      <Volume2 className={`w-3.5 h-3.5 ${anySpeakerSpeaking ? accentText : secondaryText}`} />
                      <div className="flex items-center gap-0.5 h-4">
                        {[45, 80, 100, 65, 90, 50].map((baseHeight, idx) => {
                          const dynamicHeight = Math.max(
                            20,
                            Math.min(
                              100,
                              isSpeaking
                                ? baseHeight * (0.6 + audioLevel * 0.8)
                                : anySpeakerSpeaking
                                ? baseHeight * 0.85
                                : baseHeight * 0.32
                            )
                          );
                          return (
                            <span
                              key={`eq-bar-${idx}`}
                              className="w-[3px] rounded-full transition-all duration-150"
                              style={{
                                height: `${dynamicHeight}%`,
                                backgroundColor: anySpeakerSpeaking ? '#C1A46B' : '#758496',
                              }}
                            />
                          );
                        })}
                      </div>
                      <span className={`text-[10px] font-bold whitespace-nowrap ${secondaryText}`}>
                        {anySpeakerSpeaking ? copy.speakingStatus : copy.liveVoice}
                      </span>
                    </div>
                  </div>

                  {/* Compact Expandable Topic Description */}
                  {localizedSession.description && (
                    <div className="pt-0.5">
                      <button
                        type="button"
                        onClick={() => setIsBookDetailsOpen((prev) => !prev)}
                        className={`inline-flex items-center gap-1 text-[11px] font-bold transition hover:opacity-80 ${accentText}`}
                      >
                        <span>{copy.topicsToggle}</span>
                        {isBookDetailsOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {isBookDetailsOpen && (
                        <p className={`mt-2 text-xs leading-relaxed pt-2 border-t border-[#E5DFD3]/70 dark:border-[#2F435C]/70 ${primaryText} opacity-90`}>
                          {localizedSession.description}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* IMMERSIVE HORIZONTAL SPEAKER STAGE */}
            <section
              aria-label={copy.stageAria}
              className="relative rounded-[28px] border border-[#E5DFD3]/90 dark:border-[#2F435C]/90 bg-gradient-to-b from-[#FAF8F5]/95 via-[#FAF8F5]/75 to-[#F2EEE5]/60 dark:from-[#1B2735]/90 dark:via-[#1B2735]/70 dark:to-[#141B24]/60 px-4 py-6 sm:px-7 sm:py-8 shadow-[0_8px_28px_-10px_rgba(38,54,74,0.06)] overflow-hidden"
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-65 dark:opacity-25"
                style={{
                  background:
                    'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(193, 164, 107, 0.16) 0%, transparent 75%)',
                }}
              />

              {/* Stage Header */}
              <div className="relative flex items-center justify-between gap-2 pb-5 mb-6 border-b border-[#E5DFD3]/70 dark:border-[#2F435C]/70">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-black">
                  <span className={`tracking-tight ${primaryText}`}>{copy.stageTitle}</span>
                  <span aria-hidden="true" className={secondaryText}>·</span>
                  <span className={`text-xs font-bold tabular-nums ${accentText}`}>
                    {copy.speakersCount(formatNumber(session?.speakers?.length || 0))}
                  </span>
                </div>
                <span className={`text-[11px] font-medium ${secondaryText}`}>
                  {copy.stageSubtitle}
                </span>
              </div>

              {/* Horizontal Balanced Speaker Avatars */}
              <div className="relative flex flex-wrap items-start justify-center gap-x-6 gap-y-8 sm:gap-x-9 lg:gap-x-10 py-2">
                {session?.speakers?.map((sp) => {
                  const isMe = sp.id === currentUser.id;
                  const isSpSpeaking = isMe ? isSpeaking : sp.isSpeaking;
                  const isSpMuted = isMe ? isMicMuted : sp.isMuted;
                  const spAudioLevel = isMe ? audioLevel : sp.audioLevel || 0;
                  const isSpeakerHost = sp.role === 'host';
                  const showMyControls = isMe;
                  const showHostControlsOnOther = isHost && !isMe;
                  const spDisplayName = localizeHostName(sp.id, sp.displayName, locale);

                  return (
                    <div
                      key={sp.id}
                      className="flex flex-col items-center text-center w-[108px] sm:w-[124px]"
                    >
                      <div
                        onClick={() => setSelectedParticipant(sp)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedParticipant(sp);
                          }
                        }}
                        className="flex flex-col items-center w-full cursor-pointer group focus:outline-none"
                      >
                        <div className="relative flex items-center justify-center">
                          {isSpSpeaking && (
                            <>
                              <span
                                className="absolute inset-0 rounded-full bg-[#C1A46B]/20 dark:bg-[#D4BC84]/15 blur-md transition-transform duration-200 pointer-events-none"
                                style={{
                                  transform: `scale(${1.18 + spAudioLevel * 0.22})`,
                                }}
                              />
                              <span
                                className="absolute -inset-2 rounded-full border border-[#C1A46B]/55 dark:border-[#D4BC84]/50 transition-transform duration-150 pointer-events-none"
                                style={{
                                  transform: `scale(${1 + spAudioLevel * 0.14})`,
                                }}
                              />
                            </>
                          )}

                          <img
                            src={sp.photoURL || DEFAULT_AVATAR}
                            alt={spDisplayName}
                            referrerPolicy="no-referrer"
                            onError={handleAvatarImgError}
                            className={`w-20 h-20 sm:w-24 sm:h-24 lg:w-[104px] lg:h-[104px] rounded-full object-cover relative z-1 transition-all duration-200 shadow-[0_10px_24px_-8px_rgba(38,54,74,0.22)] ${
                              isSpSpeaking
                                ? 'ring-[3px] ring-[#C1A46B] dark:ring-[#D4BC84] ring-offset-4 ring-offset-[#FAF8F5] dark:ring-offset-[#1B2735]'
                                : isSpeakerHost
                                ? 'ring-2 ring-[#C1A46B]/60 dark:ring-[#D4BC84]/55 ring-offset-3 ring-offset-[#FAF8F5] dark:ring-offset-[#1B2735] group-hover:ring-[#C1A46B]'
                                : 'ring-2 ring-[#E5DFD3] dark:ring-[#2F435C] ring-offset-3 ring-offset-[#FAF8F5] dark:ring-offset-[#1B2735] group-hover:ring-[#C1A46B]/70'
                            }`}
                          />

                          {isSpeakerHost && (
                            <span
                              className="absolute -top-0.5 -start-0.5 z-2 w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center shadow-sm border-2 border-[#FAF8F5] dark:border-[#1B2735] bg-[#26364A] text-[#D4BC84]"
                              title={copy.hostCrownTitle}
                            >
                              <Crown className="w-3.5 h-3.5 fill-[#D4BC84]" />
                            </span>
                          )}

                          <span
                            className={`absolute bottom-0.5 end-0.5 z-2 w-7 h-7 rounded-full flex items-center justify-center shadow-sm border-2 border-[#FAF8F5] dark:border-[#1B2735] transition-colors ${
                              isSpMuted
                                ? 'bg-[#FAF8F5] dark:bg-[#141B24] text-rose-500 border-[#E5DFD3] dark:border-[#2F435C]'
                                : 'bg-[#C1A46B] text-[#141B24]'
                            }`}
                            title={isSpMuted ? copy.micClosedTitle : copy.micOpenTitle}
                          >
                            {isSpMuted ? (
                              <MicOff className="w-3.5 h-3.5 stroke-[2.4]" />
                            ) : (
                              <Mic className="w-3.5 h-3.5 stroke-[2.4]" />
                            )}
                          </span>
                        </div>

                        <div className="mt-3.5 w-full space-y-0.5">
                          <div
                            className={`text-xs sm:text-[13px] font-black truncate transition-colors ${primaryText} group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84]`}
                            title={spDisplayName}
                          >
                            {spDisplayName}
                            {isMe && (
                              <span className={`ms-1 text-[10px] font-bold ${accentText}`}>
                                {copy.youParen}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-center gap-1 text-[11px] font-bold">
                            <span className={isSpeakerHost ? accentText : secondaryText}>
                              {isSpeakerHost ? copy.roleHost : copy.roleSpeaker}
                            </span>
                            {isSpSpeaking && (
                              <>
                                <span aria-hidden="true" className={secondaryText}>·</span>
                                <span className={accentText}>{copy.speakingNow}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {(showMyControls || showHostControlsOnOther) && (
                        <div className="mt-2.5 flex items-center justify-center gap-1.5">
                          {showMyControls && (
                            <>
                              <button
                                type="button"
                                onClick={toggleMicrophone}
                                title={isMicMuted ? copy.openMicAria : copy.muteMicAria}
                                aria-label={isMicMuted ? copy.openMicAria : copy.muteMicAria}
                                className={`h-8 px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1 transition active:scale-95 ${
                                  isMicMuted
                                    ? 'bg-[#F2EEE5] dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#4B627F] dark:text-[#9FAFC2] hover:border-[#C1A46B]'
                                    : 'bg-[#C1A46B]/20 border-[#C1A46B]/60 text-[#87672B] dark:text-[#D4BC84]'
                                }`}
                              >
                                {isMicMuted ? (
                                  <MicOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Mic className="w-3.5 h-3.5" />
                                )}
                                <span>{isMicMuted ? copy.mutedShort : copy.liveShort}</span>
                              </button>

                              {!isHost && (
                                <button
                                  type="button"
                                  onClick={() => handleDemoteSpeaker(currentUser.id)}
                                  title={copy.stepDownTitle}
                                  aria-label={copy.stepDownTitle}
                                  className="w-8 h-8 rounded-full border flex items-center justify-center transition active:scale-95 bg-[#F2EEE5] dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#758496] dark:text-[#9FAFC2] hover:text-[#87672B] dark:hover:text-[#D4BC84] hover:border-[#C1A46B]"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}

                          {showHostControlsOnOther && (
                            <>
                              {!isSpMuted && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleForceMuteParticipant(sp.id);
                                    showToast(copy.forceMuteToast(spDisplayName));
                                  }}
                                  title={copy.forceMuteTitle}
                                  aria-label={copy.forceMuteTitle}
                                  className="w-8 h-8 rounded-full border flex items-center justify-center transition active:scale-95 bg-[#F2EEE5] dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#758496] dark:text-[#9FAFC2] hover:text-amber-600 dark:hover:text-amber-400 hover:border-[#C1A46B]"
                                >
                                  <VolumeX className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  handleDemoteSpeaker(sp.id);
                                  showToast(copy.demoteToast(spDisplayName));
                                }}
                                title={copy.demoteTitle}
                                aria-label={copy.demoteTitle}
                                className="w-8 h-8 rounded-full border flex items-center justify-center transition active:scale-95 bg-[#F2EEE5] dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#758496] dark:text-[#9FAFC2] hover:text-[#87672B] dark:hover:text-[#D4BC84] hover:border-[#C1A46B]"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* LISTENERS AUDIENCE SECTION */}
            <section className="space-y-3 pt-1">
              <div className="flex items-center justify-between px-1">
                <h2 className={`text-xs font-black flex items-center gap-1.5 ${secondaryText}`}>
                  <Users className="w-3.5 h-3.5" />
                  <span>{copy.listenersHeading}</span>
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1 tabular-nums text-[#758496] dark:text-[#9FAFC2] bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 border-[#E5DFD3] dark:border-[#2F435C]">
                    <span>{formatNumber(totalCount)}</span>
                    {session?.capacity && session.capacity > 0 && (
                      <span className="border-s ps-1 text-[10px] border-[#E5DFD3] dark:border-[#2F435C]">
                        {copy.capacityOf(formatNumber(session.capacity))}
                      </span>
                    )}
                  </span>
                </h2>
                <span className={`text-[11px] ${secondaryText}`}>{copy.listeningSubtitle}</span>
              </div>

              <div className={`flex flex-wrap items-start gap-4 sm:gap-5 p-4 sm:p-5 rounded-[28px] border ${cardSurface}`}>
                {session?.listeners?.map((listener) => {
                  const isMe = listener.id === currentUser.id;
                  const hasHand = listener.hasHandRaised;
                  const listenerName = localizeHostName(listener.id, listener.displayName, locale);

                  return (
                    <div
                      key={listener.id}
                      onClick={() => setSelectedParticipant(listener)}
                      className="flex flex-col items-center text-center space-y-1.5 group cursor-pointer w-[64px] sm:w-[72px]"
                    >
                      <div className="relative">
                        <img
                          src={listener.photoURL || DEFAULT_AVATAR}
                          alt={listenerName}
                          referrerPolicy="no-referrer"
                          onError={handleAvatarImgError}
                          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover border-2 transition shadow-2xs border-[#E5DFD3] dark:border-[#2F435C] group-hover:border-[#C1A46B]"
                        />

                        {hasHand && (
                          <span className="absolute -top-1 -end-1 w-5 h-5 rounded-full flex items-center justify-center animate-bounce shadow-xs bg-[#C1A46B] text-[#141B24]">
                            <Hand className="w-3 h-3 stroke-[2.5]" />
                          </span>
                        )}
                      </div>

                      <span className={`text-[11px] font-bold line-clamp-1 max-w-full ${primaryText}`}>
                        {listenerName}
                        {isMe && <span className={`ms-0.5 text-[9px] ${accentText}`}>{copy.youParen}</span>}
                      </span>
                    </div>
                  );
                })}

                {(!session?.listeners || session.listeners.length === 0) && (
                  <div className={`w-full py-4 text-center text-xs ${secondaryText}`}>
                    {copy.noListeners}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Desktop Side Pane: Integrated In-Room Chat */}
          <aside className={`hidden lg:flex lg:col-span-5 xl:col-span-4 flex-col rounded-[28px] border p-4 space-y-3 h-[calc(100vh-170px)] min-h-[520px] max-h-[680px] sticky top-4 ${cardSurface}`}>
            <div className="flex items-center justify-between pb-3 border-b border-[#E5DFD3] dark:border-[#2F435C]">
              <div className="flex items-center gap-2">
                <MessageSquare className={`w-4 h-4 ${accentText}`} />
                <h3 className={`text-xs font-black ${primaryText}`}>{copy.chatTitle}</h3>
              </div>
              <span className={`text-[10px] tabular-nums ${secondaryText}`}>
                {copy.messagesCount(formatNumber(chatMessages.length))}
              </span>
            </div>

            <div ref={desktopChatScrollRef} className="flex-1 overflow-y-auto no-scrollbar space-y-3 pe-1">
              {chatMessages.map((msg) => {
                const msgSenderName = localizeHostName(msg.senderId, msg.senderName, locale);
                return (
                  <div key={msg.id} className="flex items-start gap-2.5 text-start">
                    <img
                      src={msg.senderAvatar || DEFAULT_AVATAR}
                      alt={msgSenderName}
                      referrerPolicy="no-referrer"
                      onError={handleAvatarImgError}
                      className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5 border border-[#E5DFD3] dark:border-[#2F435C]"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold ${primaryText}`}>{msgSenderName}</span>
                        {msg.isHost && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border bg-[#C1A46B]/15 text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/30">
                            {copy.roleHost}
                          </span>
                        )}
                        <span className={`text-[10px] font-mono ${secondaryText}`}>{msg.time}</span>
                      </div>
                      <p className={`text-xs p-2.5 rounded-2xl border shadow-2xs leading-relaxed inline-block max-w-full break-words whitespace-pre-wrap ${subtleSurface} ${primaryText}`}>
                        {msg.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleSendChat}
              className="pt-2 border-t flex items-center gap-2 border-[#E5DFD3] dark:border-[#2F435C]"
            >
              <input
                ref={desktopChatInputRef}
                type="text"
                placeholder={copy.chatPlaceholder}
                value={newChatText}
                onChange={(e) => setNewChatText(e.target.value)}
                className={`flex-1 px-3.5 py-2.5 rounded-xl text-xs border outline-none focus:border-[#C1A46B] ${subtleSurface} ${primaryText}`}
              />
              <button
                type="submit"
                className="w-9 h-9 rounded-xl flex items-center justify-center shadow-xs transition bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#D4BC84] dark:text-[#141B24]"
              >
                <Send className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </form>
          </aside>
        </div>
      </main>

      {/* ===================== BOTTOM CONTROL DOCK ===================== */}
      <footer className="fixed bottom-0 inset-x-0 z-30 pb-[env(safe-area-inset-bottom)] pointer-events-none android-hide-on-keyboard">
        <div className="w-full flex justify-center px-3 pb-3.5 sm:pb-4 pointer-events-auto">
          <div className="inline-grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 px-2 py-1.5 rounded-full backdrop-blur-xl bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] shadow-[0_12px_32px_-8px_rgba(38,54,74,0.18),0_2px_10px_-2px_rgba(193,164,107,0.12)] dark:shadow-[0_14px_36px_-8px_rgba(0,0,0,0.65)] max-w-full">
            {/* Start Zone: Exit & End Conversation / Demote */}
            <div className="justify-self-start flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsQuietLeaveOpen(true)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#4B627F] hover:text-[#26364A] hover:bg-[#F2EEE5] dark:text-[#9EAAB8] dark:hover:text-[#F5F0E6] dark:hover:bg-[#26364A]/70 transition-colors active:scale-95 cursor-pointer shrink-0"
                title={copy.quietLeaveTitle}
                aria-label={copy.quietLeaveTitle}
              >
                <LogOut className="w-[18px] h-[18px] stroke-[2]" />
              </button>

              {isHost && session?.status === 'live' ? (
                <button
                  type="button"
                  onClick={() => setIsEndSessionDialogOpen(true)}
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#2F435C] dark:hover:bg-[#3A4E66] text-[#D4BC84] transition-colors active:scale-95 cursor-pointer shrink-0"
                  title={copy.endSessionTitle}
                  aria-label={copy.endSessionAria}
                >
                  <PhoneOff className="w-[18px] h-[18px] stroke-[2.1]" />
                </button>
              ) : isSpeaker && !isHost ? (
                <button
                  type="button"
                  onClick={() => handleDemoteSpeaker(currentUser.id)}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-[#87672B] hover:bg-[#FAF6EE] dark:text-[#D4BC84] dark:hover:bg-[#26364A]/70 transition-colors active:scale-95 cursor-pointer shrink-0"
                  title={copy.stepDownTitle}
                  aria-label={copy.stepDownTitle}
                >
                  <ArrowDown className="w-[18px] h-[18px] stroke-[2.1]" />
                </button>
              ) : null}
            </div>

            {/* Center Zone: Prominent Microphone Mute/Unmute */}
            <div className="justify-self-center flex items-center gap-1.5">
              <span className="w-px h-5 bg-[#E5DFD3] dark:bg-[#2F435C]" aria-hidden="true" />

              {isSpeaker || isHost ? (
                <button
                  type="button"
                  onClick={toggleMicrophone}
                  aria-label={isMicMuted ? copy.micFooterOpen : copy.micFooterMute}
                  title={isMicMuted ? copy.micFooterUnmuteTip : copy.micFooterMuteTip}
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer shrink-0 ${
                    isMicMuted
                      ? 'bg-[#EAE4D8] hover:bg-[#E2DACB] dark:bg-[#141B24] dark:hover:bg-[#26364A] text-[#4B627F] dark:text-[#9EAAB8]'
                      : 'bg-gradient-to-b from-[#D4BC84] to-[#C1A46B] hover:from-[#DFC996] hover:to-[#C1A46B] text-[#141B24] shadow-[0_4px_14px_-2px_rgba(193,164,107,0.5)]'
                  }`}
                >
                  {isMicMuted ? (
                    <MicOff className="w-5 h-5 stroke-[2.2]" />
                  ) : (
                    <span className="relative flex items-center justify-center">
                      <Mic className="w-5 h-5 stroke-[2.4]" />
                      {isSpeaking && (
                        <span className="absolute -inset-1.5 rounded-full border border-[#141B24]/35 animate-ping" />
                      )}
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!isAuthenticated) {
                      setIsAuthModalOpen(true);
                      return;
                    }
                    showToast(copy.listenerMicToast);
                  }}
                  aria-label={copy.listenerMicAria}
                  title={copy.listenerMicAria}
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-[#F2EEE5] dark:bg-[#141B24]/70 text-[#9EAAB8] dark:text-[#4B627F] transition-colors active:scale-95 cursor-pointer shrink-0"
                >
                  <MicOff className="w-5 h-5 stroke-[2]" />
                </button>
              )}

              <span className="w-px h-5 bg-[#E5DFD3] dark:bg-[#2F435C]" aria-hidden="true" />
            </div>

            {/* End Zone: Hand-Raise / Requests & Chat */}
            <div className="justify-self-end flex items-center gap-1">
              {isHost ? (
                <button
                  type="button"
                  onClick={() => setIsRequestsDrawerOpen(true)}
                  className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0 ${
                    pendingRequestsCount > 0
                      ? 'bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84]'
                      : 'text-[#4B627F] hover:text-[#26364A] hover:bg-[#F2EEE5] dark:text-[#9EAAB8] dark:hover:text-[#F5F0E6] dark:hover:bg-[#26364A]/70'
                  }`}
                  title={copy.requestsDrawerTitle}
                  aria-label={copy.requestsDrawerTitle}
                >
                  <Hand className="w-[18px] h-[18px] stroke-[2]" />
                  {pendingRequestsCount > 0 && (
                    <span className="absolute top-1 end-1 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-black flex items-center justify-center bg-[#C1A46B] text-[#141B24] tabular-nums">
                      {formatNumber(pendingRequestsCount)}
                    </span>
                  )}
                </button>
              ) : !isSpeaker ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!isAuthenticated) {
                      setIsAuthModalOpen(true);
                      return;
                    }
                    toggleHandRaise();
                  }}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0 ${
                    hasHandRaised
                      ? 'bg-[#C1A46B]/25 text-[#87672B] dark:text-[#D4BC84]'
                      : 'text-[#4B627F] hover:text-[#26364A] hover:bg-[#F2EEE5] dark:text-[#9EAAB8] dark:hover:text-[#F5F0E6] dark:hover:bg-[#26364A]/70'
                  }`}
                  title={hasHandRaised ? copy.cancelHandTitle : copy.raiseHandTitle}
                  aria-label={hasHandRaised ? copy.cancelHandTitle : copy.raiseHandTitle}
                >
                  <Hand className={`w-[18px] h-[18px] stroke-[2] ${hasHandRaised ? 'animate-bounce' : ''}`} />
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth >= 1024) {
                    desktopChatInputRef.current?.focus();
                    desktopChatInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  } else {
                    setActiveTab(activeTab === 'chat' ? 'room' : 'chat');
                  }
                }}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0 ${
                  activeTab === 'chat'
                    ? 'bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84]'
                    : 'text-[#4B627F] hover:text-[#26364A] hover:bg-[#F2EEE5] dark:text-[#9EAAB8] dark:hover:text-[#F5F0E6] dark:hover:bg-[#26364A]/70'
                }`}
                title={copy.chatButtonTitle}
                aria-label={copy.chatButtonTitle}
              >
                <MessageSquare className="w-[18px] h-[18px] stroke-[2]" />
                {chatMessages.length > 0 && (
                  <span className="absolute top-1.5 end-1.5 w-2 h-2 rounded-full bg-[#C1A46B]" />
                )}
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* ===================== PARTICIPANT MANAGEMENT & MODERATION MODAL ===================== */}
      {selectedParticipant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141B24]/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className={`w-full max-w-sm rounded-[28px] border p-5 shadow-2xl space-y-4 ${cardSurface} ${primaryText}`}
            dir={direction}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={selectedParticipant.photoURL || DEFAULT_AVATAR}
                  alt={selectedParticipantLocalizedName}
                  referrerPolicy="no-referrer"
                  onError={handleAvatarImgError}
                  className="w-14 h-14 rounded-full object-cover border-2 border-[#C1A46B]"
                />
                <div>
                  <h3 className={`text-sm font-black ${primaryText}`}>
                    {selectedParticipantLocalizedName}
                  </h3>
                  <span className={`text-[10px] ${secondaryText}`} dir="ltr">
                    @{selectedParticipant.username}
                  </span>
                  <div className="mt-1">
                    <span className="text-[9px] px-2 py-0.5 rounded-full font-bold border bg-[#C1A46B]/15 text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/30">
                      {selectedParticipant.role === 'host'
                        ? copy.roleHost
                        : selectedParticipant.role === 'speaker'
                        ? copy.roleSpeaker
                        : copy.roleListener}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedParticipant(null)}
                className={`${secondaryText} hover:opacity-80`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const target = selectedParticipant;
                setSelectedParticipant(null);
                openPublicProfile(
                  {
                    id: target.id,
                    displayName: target.displayName,
                    username: target.username,
                    photoURL: target.photoURL,
                  },
                  { mode: 'preview' }
                );
              }}
              className={`w-full py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition hover:border-[#C1A46B] ${subtleSurface} ${primaryText}`}
            >
              <UserIcon className={`w-4 h-4 ${accentText}`} />
              <span>{copy.viewPublicProfile}</span>
            </button>

            {isHost && selectedParticipant.id !== currentUser.id && (
              <div className="pt-3 border-t space-y-2 border-[#E5DFD3] dark:border-[#2F435C]">
                <span className={`text-[10px] font-bold block ${secondaryText}`}>
                  {copy.hostControlsLabel}
                </span>

                {selectedParticipant.role === 'speaker' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        handleForceMuteParticipant(selectedParticipant.id);
                        setSelectedParticipant(null);
                        showToast(copy.forceMuteToast(selectedParticipantLocalizedName));
                      }}
                      className="w-full py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 text-xs font-bold border border-amber-300 dark:border-amber-800 flex items-center justify-center gap-1.5 transition"
                    >
                      <VolumeX className="w-4 h-4" />
                      <span>{copy.forceMuteBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleDemoteSpeaker(selectedParticipant.id);
                        setSelectedParticipant(null);
                        showToast(copy.demoteToast(selectedParticipantLocalizedName));
                      }}
                      className="w-full py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition bg-[#C1A46B]/15 text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/30"
                    >
                      <span>{copy.demoteBtn}</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleInviteSpeaker(selectedParticipant.id);
                      setSelectedParticipant(null);
                      showToast(copy.inviteStageToast(selectedParticipantLocalizedName));
                    }}
                    className="w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
                  >
                    <UserPlus className="w-4 h-4 text-[#D4BC84] dark:text-[#141B24]" />
                    <span>{copy.inviteStageBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    handleTransferHost(selectedParticipant.id);
                    setSelectedParticipant(null);
                    showToast(copy.transferHostToast(selectedParticipantLocalizedName));
                  }}
                  className={`w-full py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition ${subtleSurface} ${primaryText}`}
                >
                  <Crown className={`w-3.5 h-3.5 ${accentText}`} />
                  <span>{copy.transferHostBtn}</span>
                </button>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      handleKickParticipant(selectedParticipant.id);
                      setSelectedParticipant(null);
                      showToast(copy.kickToast(selectedParticipantLocalizedName));
                    }}
                    className="py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 transition flex items-center justify-center gap-1"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    <span>{copy.kickBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleBanParticipant(selectedParticipant.id);
                      setSelectedParticipant(null);
                      showToast(copy.banToast(selectedParticipantLocalizedName));
                    }}
                    className="py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition flex items-center justify-center gap-1 shadow-xs"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{copy.banBtn}</span>
                  </button>
                </div>
              </div>
            )}

            {selectedParticipant.id !== currentUser.id && (
              <div className="pt-2 border-t space-y-1.5 border-[#E5DFD3] dark:border-[#2F435C]">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedParticipant;
                    setSelectedParticipant(null);
                    setReportTarget({
                      targetType: 'user',
                      targetId: target.id,
                      targetTitle: localizeHostName(target.id, target.displayName, locale),
                    });
                    setIsReportModalOpen(true);
                  }}
                  className="w-full py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition flex items-center justify-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{copy.reportUserBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleBlockUserAction(selectedParticipant)}
                  className="w-full py-2 rounded-xl text-xs font-bold text-[#758496] dark:text-[#9FAFC2] hover:text-rose-600 transition flex items-center justify-center gap-1.5"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>{copy.blockUserBtn}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== SPEAKING REQUESTS DRAWER (FOR HOST) ===================== */}
      <BottomSheet
        isOpen={isRequestsDrawerOpen}
        onClose={() => setIsRequestsDrawerOpen(false)}
        overlayClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141B24]/60 backdrop-blur-xs p-0 sm:p-4"
        sheetClassName={`w-full max-w-md rounded-t-[32px] sm:rounded-[32px] max-h-[85vh] overflow-y-auto no-scrollbar shadow-2xl border px-5 pb-5 pt-0 ${cardSurface} ${primaryText}`}
        dir={direction}
      >
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between border-b pb-3 border-[#E5DFD3] dark:border-[#2F435C]">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl flex items-center justify-center bg-[#26364A] text-[#D4BC84]">
                <Hand className="w-4 h-4" />
              </span>
              <div>
                <h3 className={`text-sm font-black ${primaryText}`}>
                  {copy.requestsHeaderCount(formatNumber(pendingRequestsCount))}
                </h3>
                <p className={`text-[11px] ${secondaryText}`}>
                  {copy.requestsHeaderDesc}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsRequestsDrawerOpen(false)}
              className={`w-8 h-8 rounded-full flex items-center justify-center ${subtleSurface} ${primaryText}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2.5">
            {session?.speakingRequests?.map((req) => {
              const reqName = localizeHostName(req.user.id, req.user.displayName, locale);
              return (
                <div
                  key={req.user.id}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-3 shadow-2xs ${subtleSurface}`}
                >
                  <div className="flex items-center gap-2.5">
                    <img
                      src={req.user.photoURL || DEFAULT_AVATAR}
                      alt={reqName}
                      referrerPolicy="no-referrer"
                      onError={handleAvatarImgError}
                      className="w-10 h-10 rounded-full object-cover border border-[#E5DFD3] dark:border-[#2F435C]"
                    />
                    <div>
                      <span className={`text-xs font-black block ${primaryText}`}>
                        {reqName}
                      </span>
                      <span className={`text-[10px] ${secondaryText}`} dir="ltr">
                        @{req.user.username}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleApproveSpeaker(req.user.id);
                        showToast(copy.approvedToast(reqName));
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs flex items-center gap-1 active:scale-95 transition bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
                    >
                      <Check className="w-3.5 h-3.5 text-[#D4BC84] dark:text-[#141B24]" />
                      <span>{copy.approveStageBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleRejectSpeaker(req.user.id);
                        showToast(copy.declinedToast(reqName));
                      }}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-bold transition bg-[#C1A46B]/15 text-[#758496] dark:text-[#9FAFC2] hover:text-rose-500"
                    >
                      {copy.declineBtn}
                    </button>
                  </div>
                </div>
              );
            })}

            {pendingRequestsCount === 0 && (
              <div className={`py-8 text-center text-xs ${secondaryText}`}>
                {copy.noPendingRequests}
              </div>
            )}
          </div>
        </div>
      </BottomSheet>

      {/* ===================== MOBILE IN-ROOM LIVE CHAT DRAWER ===================== */}
      <BottomSheet
        isOpen={activeTab === 'chat'}
        onClose={() => setActiveTab('room')}
        overlayClassName="fixed inset-0 z-40 flex flex-col justify-end bg-[#141B24]/45 backdrop-blur-xs lg:hidden"
        sheetClassName={`w-full max-w-md mx-auto rounded-t-[32px] h-[72vh] flex flex-col border-t shadow-2xl ${cardSurface}`}
        dir={direction}
      >
        <div className="px-4 pb-4 pt-2 border-b flex items-center justify-between border-[#E5DFD3] dark:border-[#2F435C]">
          <div className="flex items-center gap-2">
            <MessageSquare className={`w-4 h-4 ${accentText}`} />
            <h3 className={`text-xs font-black ${primaryText}`}>
              {copy.mobileChatTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('room')}
            className={`w-7 h-7 rounded-full flex items-center justify-center ${subtleSurface} ${primaryText}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={mobileChatScrollRef} className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-3">
          {chatMessages.map((msg) => {
            const msgSenderName = localizeHostName(msg.senderId, msg.senderName, locale);
            return (
              <div key={msg.id} className="flex items-start gap-2.5 text-start">
                <img
                  src={msg.senderAvatar || DEFAULT_AVATAR}
                  alt={msgSenderName}
                  referrerPolicy="no-referrer"
                  onError={handleAvatarImgError}
                  className="w-8 h-8 rounded-full object-cover shrink-0 mt-0.5 border border-[#E5DFD3] dark:border-[#2F435C]"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold ${primaryText}`}>{msgSenderName}</span>
                    {msg.isHost && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border bg-[#C1A46B]/15 text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/30">
                        {copy.roleHost}
                      </span>
                    )}
                    <span className={`text-[10px] font-mono ${secondaryText}`}>{msg.time}</span>
                  </div>
                  <p className={`text-xs p-2.5 rounded-2xl border shadow-2xs leading-relaxed inline-block max-w-full break-words whitespace-pre-wrap ${subtleSurface} ${primaryText}`}>
                    {msg.text}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleSendChat}
          className={`p-3 border-t flex items-center gap-2 ${subtleSurface}`}
        >
          <input
            type="text"
            placeholder={copy.mobileChatPlaceholder}
            value={newChatText}
            onChange={(e) => setNewChatText(e.target.value)}
            className={`flex-1 px-3.5 py-2.5 rounded-xl text-xs border outline-none focus:border-[#C1A46B] ${cardSurface} ${primaryText}`}
          />
          <button
            type="submit"
            className="w-9 h-9 rounded-xl flex items-center justify-center shadow-xs bg-[#26364A] dark:bg-[#C1A46B] text-[#D4BC84] dark:text-[#141B24]"
          >
            <Send className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
          </button>
        </form>
      </BottomSheet>

      {/* ===================== SHARE MODAL ===================== */}
      {isShareModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141B24]/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className={`w-full max-w-sm rounded-[28px] border p-6 shadow-2xl space-y-4 ${cardSurface} ${primaryText}`}
            dir={direction}
          >
            <div className="flex items-center justify-between border-b pb-3 border-[#E5DFD3] dark:border-[#2F435C]">
              <div className="flex items-center gap-2">
                <Share2 className={`w-5 h-5 ${accentText}`} />
                <h3 className="text-sm font-black">{copy.shareModalTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className={`${secondaryText} hover:opacity-80`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className={`text-xs leading-relaxed ${secondaryText}`}>
              {copy.shareModalDesc}
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleCopyLink}
                className={`w-full p-3 rounded-2xl border flex items-center justify-between text-xs font-bold transition ${subtleSurface} hover:border-[#C1A46B]`}
              >
                <span>{copy.copyWebLink}</span>
                <Copy className={`w-4 h-4 ${accentText}`} />
              </button>

              <button
                type="button"
                onClick={handleCopyDeepLink}
                className={`w-full p-3 rounded-2xl border flex items-center justify-between text-xs font-bold transition ${subtleSurface} hover:border-[#C1A46B]`}
              >
                <span>{copy.copyDeepLink}</span>
                <Copy className={`w-4 h-4 ${accentText}`} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== QUIET LEAVE DIALOG ===================== */}
      {isQuietLeaveOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141B24]/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className={`w-full max-w-sm rounded-[28px] border p-6 shadow-2xl space-y-4 text-center ${cardSurface} ${primaryText}`}
            dir={direction}
          >
            <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center border bg-[#C1A46B]/15 text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/30">
              <LogOut className="w-6 h-6 stroke-[2]" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black">{copy.quietLeaveHeading}</h3>
              <p className={`text-xs leading-relaxed ${secondaryText}`}>
                {copy.quietLeaveDesc}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={handleQuietExit}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-xs transition"
              >
                {copy.confirmLeave}
              </button>
              <button
                type="button"
                onClick={() => setIsQuietLeaveOpen(false)}
                className={`py-2.5 rounded-xl border text-xs font-bold transition ${subtleSurface} ${primaryText}`}
              >
                {copy.stayInRoom}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== HOST END SESSION DIALOG ===================== */}
      {isEndSessionDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141B24]/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className={`w-full max-w-sm rounded-[28px] border p-6 shadow-2xl space-y-4 text-center ${cardSurface} ${primaryText}`}
            dir={direction}
          >
            <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 mx-auto flex items-center justify-center border border-rose-200 dark:border-rose-900">
              <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black">{copy.endDialogHeading}</h3>
              <p className={`text-xs leading-relaxed ${secondaryText}`}>
                {copy.endDialogDesc}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  handleEndSession();
                  setIsEndSessionDialogOpen(false);
                }}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-xs transition"
              >
                {copy.confirmEndBtn}
              </button>
              <button
                type="button"
                onClick={() => setIsEndSessionDialogOpen(false)}
                className={`py-2.5 rounded-xl border text-xs font-bold transition ${subtleSurface} ${primaryText}`}
              >
                {copy.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SESSION COMPLETED ALERT MODAL ===================== */}
      {isRoomEndedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141B24]/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className={`w-full max-w-sm rounded-[28px] border p-6 shadow-2xl space-y-4 text-center ${cardSurface} ${primaryText}`}
            dir={direction}
          >
            <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center border bg-[#C1A46B]/15 text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/30">
              <Check className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black">{copy.endedTitle}</h3>
              <p className={`text-xs leading-relaxed ${secondaryText}`}>
                {copy.endedDesc}
              </p>
              {durationSeconds > 0 && (
                <p className={`text-[11px] font-bold tabular-nums pt-1 ${accentText}`}>
                  {copy.endedDuration}{' '}
                  <span className="font-mono">{formatDuration(durationSeconds)}</span>
                </p>
              )}
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsRoomEndedModalOpen(false);
                  navigate(webPath('/'));
                }}
                className="w-full py-3 rounded-xl text-xs font-black shadow-xs transition bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
              >
                {copy.backHome}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== KICKED / BANNED MODAL ===================== */}
      {isKickedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141B24]/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className={`w-full max-w-sm rounded-[28px] border border-rose-300 dark:border-rose-900 p-6 shadow-2xl space-y-4 text-center ${cardSurface} ${primaryText}`}
            dir={direction}
          >
            <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 mx-auto flex items-center justify-center border border-rose-200 dark:border-rose-900">
              <Ban className="w-6 h-6 stroke-[2]" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-rose-600 dark:text-rose-400">
                {copy.kickedTitle}
              </h3>
              <p className={`text-xs leading-relaxed ${secondaryText}`}>
                {kickMessage || copy.kickedFallback}
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsKickedModalOpen(false);
                  navigate(webPath('/'));
                }}
                className="w-full py-3 rounded-xl text-xs font-black shadow-xs transition bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
              >
                {copy.backHome}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== CANCELLED ROOM MODAL ===================== */}
      {isRoomCancelledModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141B24]/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className={`w-full max-w-sm rounded-[28px] border border-rose-300 dark:border-rose-900 p-6 shadow-2xl space-y-4 text-center ${cardSurface} ${primaryText}`}
            dir={direction}
          >
            <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 mx-auto flex items-center justify-center border border-rose-200 dark:border-rose-900">
              <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-rose-600 dark:text-rose-400">
                {copy.cancelledTitle}
              </h3>
              <p className={`text-xs leading-relaxed ${secondaryText}`}>
                {copy.cancelledDesc}
                {session?.isPrivatePaid && (
                  <span className="block mt-1.5 font-bold text-[#1D4ED8] dark:text-[#93C5FD]">
                    {copy.cancelledRefundNote}
                  </span>
                )}
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsRoomCancelledModalOpen(false);
                  navigate(webPath('/rooms'));
                }}
                className="w-full py-3 rounded-xl text-xs font-black shadow-xs transition bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
              >
                {copy.viewOtherRooms}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== EDIT ROOM MODAL ===================== */}
      {isEditModalOpen && session && (
        <EditRoomModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          session={session}
          onSave={handleEditRoom}
          onCancelRoom={handleCancelRoom}
        />
      )}

      {/* ===================== REPORT MODAL ===================== */}
      {isReportModalOpen && (
        <ReportModal
          isOpen={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          targetType={reportTarget.targetType}
          targetId={reportTarget.targetId}
          targetTitle={reportTarget.targetTitle}
          roomId={roomId}
          reporterId={currentUser.id}
          reporterName={currentUser.displayName}
          onSuccess={() => showToast(copy.reportSuccessToast)}
        />
      )}

      {/* Guest Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => showToast(copy.authSuccessToast)}
      />

      {/* Paid Private Room Entry Payment & Top-Up Modal */}
      {paymentRequiredInfo?.required && (
        <PaidRoomEntryModal
          isOpen={true}
          roomId={roomId}
          roomTitle={localizedSession.title || paymentRequiredInfo.roomTitle}
          entryFee={paymentRequiredInfo.entryFee}
          userId={currentUser.id}
          userDisplayName={currentUser.displayName}
          onPaymentSuccess={() => {
            showToast(copy.paidEntryToast);
            retryAfterPayment();
          }}
          onCancel={() => navigate(webPath('/'))}
        />
      )}
    </div>
  );
};

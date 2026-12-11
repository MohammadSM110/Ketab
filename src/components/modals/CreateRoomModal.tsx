import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  BookOpen,
  Sparkles,
  Radio,
  Calendar,
  Users,
  Search,
  AlertCircle,
  Upload,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Lock,
  Globe,
  Wallet,
} from 'lucide-react';
import { FeedRoomData, MOCK_TOPICS } from '../../services/mock/mockFeedData';
import { useCurrentUser } from '../../core/user/UserContext';
import { BookService } from '../../services/book.service';
import { TopicService } from '../../services/topic.service';
import { Book } from '../../types/book';
import { Topic, DEFAULT_AVATAR, handleCoverImgError } from '../../types';
import { resolvePredefinedAvatar } from '../../core/config/avatars';
import { resolveApiUrl } from '../../core/config/app.config';
import { BottomSheet } from '../common/BottomSheet';
import { PersianDateTimePicker } from '../common/PersianDateTimePicker';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeBook, localizeTopic } from '../../core/i18n/localizedCatalog';

interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateRoom: (roomData: Omit<FeedRoomData, 'id' | 'createdAt'>) => void;
  prefilledBook?: {
    id?: string;
    title?: string;
    author?: string;
    coverImageUrl?: string;
  };
}

const DEFAULT_BOOK_COVER = '/covers/white-nights.jpg';

export const CreateRoomModal: React.FC<CreateRoomModalProps> = ({
  isOpen,
  onClose,
  onCreateRoom,
  prefilledBook,
}) => {
  const { currentUser } = useCurrentUser();
  const { locale, direction, formatNumber } = useI18n();

  const copy =
    locale === 'en'
      ? {
          defaultRoomTitle: (bt: string) => `Reading & Discussion: ${bt}`,
          defaultRoomDesc: (bt: string) =>
            `Live conversation on themes, style, and characters of "${bt}".`,
          defaultRoomDescWithAuthor: (bt: string, author: string) =>
            `Book salon & discussion on "${bt}"${author ? ` by ${author}` : ''}.`,
          headerTitle: 'Create New Gathering',
          headerSubtitle: 'Start a live audio room or schedule one for later',
          liveNowTab: 'Go Live Now',
          scheduledTab: 'Schedule for Later',
          bookLabel: 'Book for Discussion *',
          bookHint: 'Pick from catalog or add a new book',
          bookPlaceholder: 'Book title (e.g., White Nights, The Stranger...)',
          coverLabel: 'Book Cover Image',
          resetCover: 'Reset',
          coverAlt: 'Book cover',
          uploadingCover: 'Uploading cover image...',
          uploadCoverBtn: 'Choose or upload cover image',
          coverUrlPlaceholder: 'Or direct image URL (https://...)',
          uploadCoverError: 'Error uploading book cover image.',
          newBookNotice:
            'This book will be available in your gathering right away and added to Explore once approved.',
          authorLabel: 'Author / Creator',
          authorPlaceholder: 'Fyodor Dostoevsky',
          authorFallback: 'Author',
          roomTitleLabel: 'Gathering Title *',
          roomTitlePlaceholder: 'e.g., Psychological Themes in White Nights',
          descLabel: 'Description *',
          descPlaceholder: 'Share discussion prompts, chapters, and salon focus...',
          topicLabel: 'Primary Literary Topic',
          capacityLabel: 'Salon Capacity',
          unlimited: 'Unlimited',
          seatsCount: (n: string) => `${n} seats`,
          capUnlimitedOpt: 'Unlimited (Default)',
          cap15: `${formatNumber(15)} seats (Intimate circle)`,
          cap30: `${formatNumber(30)} seats (Book club)`,
          cap50: `${formatNumber(50)} seats (Discussion hall)`,
          cap100: `${formatNumber(100)} seats (Literary forum)`,
          cap250: `${formatNumber(250)} seats (Open gathering)`,
          accessLabel: 'Access Type',
          accessPaidHint: 'Entry paid from wallet',
          accessPublicHint: 'Open free entry for everyone',
          accessPublic: 'Public (Free)',
          accessPrivate: 'Private (Paid)',
          feeLabel: 'Entry fee per participant (Toman) *',
          feePlaceholder: 'e.g., 50000',
          currency: 'Toman',
          feeRangeError: 'Entry fee for a private salon must be between 10,000 and 1,000,000 Toman.',
          payableAmount: 'Entry fee:',
          zeroCommission: '0% platform fee (100% to host)',
          payoutPolicyNote:
            'Earnings become withdrawable after successful completion; if cancelled or unheld, fees are refunded to participants.',
          scheduleLabel: 'Scheduled Date & Time *',
          calendarSystemLabel: 'Gregorian calendar',
          titleError: 'Please enter a valid title (at least 3 characters).',
          bookError: 'Please specify the book for this gathering.',
          descError: 'Please enter a description for this gathering.',
          scheduleRequiredError: 'Please choose a date and time.',
          scheduleFutureError: 'Scheduled gathering time must be in the future.',
          createError: 'Could not create gathering. Please try again.',
          activityLive: 'Live now · 1 attendee',
          activityScheduled: 'Upcoming gathering',
          inviteFirst: 'Invite the first participants',
          submittingBtn: 'Creating gathering...',
          submitLiveBtn: 'Create & Enter Live Stage',
          submitScheduleBtn: 'Schedule & Publish Gathering',
        }
      : locale === 'ar'
      ? {
          defaultRoomTitle: (bt: string) => `قراءة ومناقشة: ${bt}`,
          defaultRoomDesc: (bt: string) =>
            `حوار حول مفاهيم وشخصيات وجماليات كتاب «${bt}».`,
          defaultRoomDescWithAuthor: (bt: string, author: string) =>
            `مجلس كتاب وحوار حول «${bt}»${author ? ` تأليف ${author}` : ''}.`,
          headerTitle: 'إنشاء مجلس جديد',
          headerSubtitle: 'ابدأ بثاً صوتياً مباشراً أو جدول جلسة قادمة',
          liveNowTab: 'مباشر الآن (بدء فوري)',
          scheduledTab: 'مجدول (في المستقبل)',
          bookLabel: 'الكتاب محور الحوار *',
          bookHint: 'اختر من الفهرس أو أضف كتاباً جديداً',
          bookPlaceholder: 'عنوان الكتاب (مثل: الليالي البيضاء، الغريب...)',
          coverLabel: 'صورة غلاف الكتاب',
          resetCover: 'إعادة ضبط',
          coverAlt: 'غلاف الكتاب',
          uploadingCover: 'جاري رفع صورة الغلاف...',
          uploadCoverBtn: 'اختيار أو رفع صورة الغلاف',
          coverUrlPlaceholder: 'أو رابط مباشر للصورة (https://...)',
          uploadCoverError: 'حدث خطأ أثناء رفع صورة غلاف الكتاب.',
          newBookNotice:
            'سيُستخدم هذا الكتاب فوراً في غرفتك وسيُضاف إلى صفحة الاستكشاف بعد اعتماد المشرف.',
          authorLabel: 'المؤلف / الكاتب',
          authorPlaceholder: 'فيودور دوستويفسكي',
          authorFallback: 'مؤلف',
          roomTitleLabel: 'عنوان المجلس *',
          roomTitlePlaceholder: 'مثال: قراءة نفسية في رواية الليالي البيضاء',
          descLabel: 'الوصف *',
          descPlaceholder: 'اكتب نبذة عن محاور النقاش وأجواء الجلسة...',
          topicLabel: 'الموضوع الأدبي الرئيسي',
          capacityLabel: 'سعة المجلس',
          unlimited: 'غير محدود',
          seatsCount: (n: string) => `${n} مشارك`,
          capUnlimitedOpt: 'غير محدود (افتراضي)',
          cap15: `${formatNumber(15)} مشاركاً (جلسة خاصة)`,
          cap30: `${formatNumber(30)} مشاركاً (حلقة قراءة)`,
          cap50: `${formatNumber(50)} مشاركاً (قاعة حوار)`,
          cap100: `${formatNumber(100)} مشارك (ملتقى أدبي)`,
          cap250: `${formatNumber(250)} مشاركاً (مجلس عام)`,
          accessLabel: 'نوع الوصول إلى المجلس',
          accessPaidHint: 'الدخول عبر الدفع من المحفظة',
          accessPublicHint: 'دخول مجاني مفتوح للجميع',
          accessPublic: 'عام (مجاني)',
          accessPrivate: 'خاص (مدفوع)',
          feeLabel: 'رسوم الدخول لكل مشارك (تومان) *',
          feePlaceholder: 'مثال: 50000',
          currency: 'تومان',
          feeRangeError: 'يجب أن تتراوح رسوم الدخول بين ١٠٬٠٠٠ و ١٬٠٠٠٬٠٠٠ تومان.',
          payableAmount: 'المبلغ المستحق:',
          zeroCommission: 'عمولة ٠٪ (١٠٠٪ للمضيف)',
          payoutPolicyNote:
            'تُتاح العوائد للسحب بعد انتهاء الجلسة بنجاح، وفي حال الإلغاء تُرد الرسوم تلقائياً لمحافظ المشاركين.',
          scheduleLabel: 'موعد الانعقاد المستقبلي *',
          calendarSystemLabel: 'التقويم الميلادي',
          titleError: 'يرجى إدخال عنوان صالح (٣ أحرف على الأقل).',
          bookError: 'يرجى تحديد الكتاب محور النقاش.',
          descError: 'يرجى إدخال وصف لهذا المجلس.',
          scheduleRequiredError: 'يرجى تحديد موعد انعقاد المجلس.',
          scheduleFutureError: 'يجب أن يكون موعد الجلسة المجدولة في المستقبل.',
          createError: 'تعذر إنشاء المجلس. يرجى المحاولة مجدداً.',
          activityLive: 'مباشر الآن · ١ مشارك',
          activityScheduled: 'سيُعقد قريباً',
          inviteFirst: 'ادعُ أوائل المشاركين',
          submittingBtn: 'جاري إنشاء المجلس...',
          submitLiveBtn: 'إنشاء ودخول المنصة المباشرة',
          submitScheduleBtn: 'حفظ ونشر موعد المجلس',
        }
      : {
          defaultRoomTitle: (bt: string) => `خوانش و واکاوی رمان ${bt}`,
          defaultRoomDesc: (bt: string) =>
            `گفت‌وگو پیرامون مفاهیم، درون‌مایه و شخصیت‌های کتاب «${bt}».`,
          defaultRoomDescWithAuthor: (bt: string, author: string) =>
            `گفت‌وگو و هم‌نشینی پیرامون کتاب «${bt}» اثر ${author}`,
          headerTitle: 'ایجاد روم جدید',
          headerSubtitle: 'آغاز گفت‌وگوی زنده یا زمان‌بندی برای آینده',
          liveNowTab: 'هم‌اکنون زنده (شروع آنی)',
          scheduledTab: 'زمان‌بندی‌شده (در آینده)',
          bookLabel: 'کتاب مورد گفت‌وگو *',
          bookHint: 'انتخاب از کاتالوگ یا افزودن کتاب جدید',
          bookPlaceholder: 'عنوان کتاب (مثلاً: شب‌های روشن، بیگانه، ملت عشق...)',
          coverLabel: 'عکس جلد کتاب',
          resetCover: 'بازنشانی',
          coverAlt: 'جلد کتاب',
          uploadingCover: 'در حال بارگذاری تصویر...',
          uploadCoverBtn: 'انتخاب یا بارگذاری عکس جلد کتاب',
          coverUrlPlaceholder: 'یا پیوند مستقیم تصویر (https://...)',
          uploadCoverError: 'خطا در بارگذاری تصویر جلد کتاب.',
          newBookNotice:
            'این کتاب بلافاصله در روم شما استفاده می‌شود و پس از تأیید مدیر در پنل ادمین، به آرشیو بخش کاوش اضافه خواهد شد.',
          authorLabel: 'نویسنده / پدیدآور',
          authorPlaceholder: 'فئودور داستایفسکی',
          authorFallback: 'نویسنده',
          roomTitleLabel: 'عنوان هم‌نشینی *',
          roomTitlePlaceholder: 'مثلاً: خوانش و واکاوی روان‌شناختی شب‌های روشن',
          descLabel: 'توضیحات *',
          descPlaceholder: 'توضیحی درباره محورهای گفت‌وگو، کتاب و فضای این روم بنویسید...',
          topicLabel: 'موضوع محوری هم‌نشینی',
          capacityLabel: 'ظرفیت هم‌نشینی',
          unlimited: 'نامحدود',
          seatsCount: (n: string) => `${n} نفر`,
          capUnlimitedOpt: 'نامحدود (پیش‌فرض)',
          cap15: '۱۵ نفر (محفل خودمانی)',
          cap30: '۳۰ نفر (حلقه کتابخوانی)',
          cap50: '۵۰ نفر (سالن گفت‌وگو)',
          cap100: '۱۰۰ نفر (همایش ادبی)',
          cap250: '۲۵۰ نفر (روم عمومی)',
          accessLabel: 'نوع دسترسی هم‌نشینی',
          accessPaidHint: 'ورود با پرداخت از کیف پول',
          accessPublicHint: 'ورود آزاد برای همه',
          accessPublic: 'عمومی (رایگان)',
          accessPrivate: 'خصوصی (پولی)',
          feeLabel: 'مبلغ ورودی به ازای هر شرکت‌کننده (تومان) *',
          feePlaceholder: 'مثلاً: 50000',
          currency: 'تومان',
          feeRangeError: 'مبلغ ورودی اتاق خصوصی باید بین ۱۰,۰۰۰ تا ۱,۰۰۰,۰۰۰ تومان باشد.',
          payableAmount: 'مبلغ قابل پرداخت:',
          zeroCommission: '۰٪ کارمزد سامانه (۱۰۰٪ برای میزبان)',
          payoutPolicyNote:
            'درآمد پس از پایان موفق هم‌نشینی قابل تسویه خواهد بود و در صورت لغو یا عدم برگزاری، مبلغ ورودی به کیف پول شرکت‌کنندگان بازمی‌گردد.',
          scheduleLabel: 'زمان برگزاری در آینده *',
          calendarSystemLabel: 'تقویم شمسی',
          titleError: 'لطفاً یک عنوان معتبر (حداقل ۳ کاراکتر) برای روم وارد نمایید.',
          bookError: 'لطفاً کتاب مورد گفت‌وگو در این روم را مشخص فرمایید.',
          descError: 'لطفاً توضیحات مربوط به این روم را وارد نمایید.',
          scheduleRequiredError: 'لطفاً زمان برگزاری روم را تعیین فرمایید.',
          scheduleFutureError: 'زمان برگزاری روم زمان‌بندی‌شده باید در آینده باشد.',
          createError: 'خطا در ایجاد روم جدید. لطفاً دوباره تلاش کنید.',
          activityLive: 'الان در حال گفت‌وگو • ۱ نفر',
          activityScheduled: 'به زودی برگزار خواهد شد',
          inviteFirst: 'نخستین شرکت‌کنندگان را دعوت کنید',
          submittingBtn: 'در حال ایجاد روم...',
          submitLiveBtn: 'ایجاد و ورود به استیج زنده',
          submitScheduleBtn: 'ثبت و انتشار برنامه هم‌نشینی',
        };

  const [title, setTitle] = useState(
    prefilledBook?.title ? copy.defaultRoomTitle(prefilledBook.title) : ''
  );
  const [bookTitle, setBookTitle] = useState(prefilledBook?.title || '');
  const [authors, setAuthors] = useState(prefilledBook?.author || '');
  const [selectedBookId, setSelectedBookId] = useState<string>(prefilledBook?.id || '');
  const [selectedCoverUrl, setSelectedCoverUrl] = useState<string>(
    prefilledBook?.coverImageUrl || ''
  );
  const [hasManualCover, setHasManualCover] = useState<boolean>(
    Boolean(prefilledBook?.coverImageUrl)
  );
  const [coverLoadFailed, setCoverLoadFailed] = useState<boolean>(false);
  const [description, setDescription] = useState(
    prefilledBook?.title ? copy.defaultRoomDesc(prefilledBook.title) : ''
  );
  const [topicId, setTopicId] = useState('literature');
  const [status, setStatus] = useState<'live' | 'scheduled'>('live');
  const [scheduledDate, setScheduledDate] = useState('');
  const [capacity, setCapacity] = useState<number>(0);
  const [isPrivatePaid, setIsPrivatePaid] = useState(false);
  const [entryFeeInput, setEntryFeeInput] = useState('50000');
  const [entryFeeError, setEntryFeeError] = useState<string | null>(null);

  // Topics & Book picker catalog search
  const [topics, setTopics] = useState<(Topic & { iconKey?: string; isFollowed?: boolean })[]>(MOCK_TOPICS);
  const [catalogBooks, setCatalogBooks] = useState<Book[]>([]);
  const [bookSearchQuery, setBookSearchQuery] = useState('');
  const [isBookDropdownOpen, setIsBookDropdownOpen] = useState(false);

  // Cover upload & submission states
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [coverUploadError, setCoverUploadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      BookService.getBooks().then((books) => {
        setCatalogBooks(books);
      });
      TopicService.getTopics().then((loadedTopics) => {
        if (loadedTopics.length > 0) {
          setTopics(loadedTopics);
        }
      });
      if (prefilledBook?.title) {
        setTitle(copy.defaultRoomTitle(prefilledBook.title));
        setBookTitle(prefilledBook.title);
        setAuthors(prefilledBook.author || '');
        setSelectedBookId(prefilledBook.id || '');
        setSelectedCoverUrl(prefilledBook.coverImageUrl || '');
        setHasManualCover(Boolean(prefilledBook.coverImageUrl));
        setCoverLoadFailed(false);
      } else if (!bookTitle.trim() && !hasManualCover) {
        setSelectedCoverUrl('');
        setCoverLoadFailed(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, prefilledBook]);

  const filteredBooks = catalogBooks.filter((b) => {
    const q = bookSearchQuery.toLowerCase();
    const localized = localizeBook(b, locale);
    return (
      b.title.toLowerCase().includes(q) ||
      localized.title.toLowerCase().includes(q) ||
      Boolean(b.authors?.some((a) => a.toLowerCase().includes(q))) ||
      Boolean(localized.authors?.some((a) => a.toLowerCase().includes(q)))
    );
  });

  const resolveCatalogBookCover = (book: Book & { coverImageUrl?: string }): string => {
    const rawCover =
      (typeof book.coverImageUrl === 'string' && book.coverImageUrl.trim()) ||
      (typeof book.coverImage === 'string' && book.coverImage.trim()) ||
      '';
    if (!rawCover) return '';
    const isWhiteNightsBook =
      book.id === 'book-white-nights' ||
      book.title.includes('شب‌های روشن') ||
      book.title.toLowerCase().includes('white nights');
    if (rawCover === DEFAULT_BOOK_COVER && !isWhiteNightsBook) {
      return '';
    }
    return rawCover;
  };

  const handleSelectCatalogBook = (book: Book) => {
    const localized = localizeBook(book, locale);
    const separator = locale === 'en' ? ', ' : '، ';
    setSelectedBookId(book.id);
    setBookTitle(localized.title);
    setAuthors(localized.authors?.join(separator) || '');
    setSelectedCoverUrl(resolveCatalogBookCover(book));
    setHasManualCover(false);
    setCoverLoadFailed(false);
    setCoverUploadError(null);
    if (!title || title.startsWith('خوانش') || title.startsWith('Reading') || title.startsWith('قراءة')) {
      setTitle(copy.defaultRoomTitle(localized.title));
    }
    if (!description) {
      setDescription(copy.defaultRoomDescWithAuthor(localized.title, localized.authors?.[0] || ''));
    }
    if (book.topicIds && book.topicIds.length > 0) {
      setTopicId(book.topicIds[0]);
    }
    setIsBookDropdownOpen(false);
  };

  const handleCoverFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverUploadError(null);
    setIsUploadingCover(true);
    try {
      const uploadedUrl = await BookService.uploadBookCover(file);
      setSelectedCoverUrl(uploadedUrl);
      setHasManualCover(true);
      setCoverLoadFailed(false);
    } catch (err: unknown) {
      setCoverUploadError(err instanceof Error ? err.message : copy.uploadCoverError);
    } finally {
      setIsUploadingCover(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const isExistingCatalogBook = Boolean(
    selectedBookId ||
      catalogBooks.some((b) => {
        const localized = localizeBook(b, locale);
        return (
          b.title.trim().toLowerCase() === bookTitle.trim().toLowerCase() ||
          localized.title.trim().toLowerCase() === bookTitle.trim().toLowerCase()
        );
      })
  );

  const trimmedSelectedCover = selectedCoverUrl.trim();
  const resolvedCoverPreview =
    !trimmedSelectedCover || coverLoadFailed
      ? ''
      : trimmedSelectedCover.startsWith('/uploads/')
      ? resolveApiUrl(trimmedSelectedCover)
      : trimmedSelectedCover;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isUploadingCover) return;
    setErrorMsg(null);

    if (!title.trim() || title.trim().length < 3) {
      setErrorMsg(copy.titleError);
      return;
    }

    if (!bookTitle.trim()) {
      setErrorMsg(copy.bookError);
      return;
    }

    if (!description.trim()) {
      setErrorMsg(copy.descError);
      return;
    }

    const normalizeDigits = (raw: string): string =>
      raw
        .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
        .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
        .replace(/[^0-9]/g, '');

    let validatedEntryFee = 0;
    if (isPrivatePaid) {
      const normalizedFeeStr = normalizeDigits(entryFeeInput);
      const parsedFee = normalizedFeeStr ? Number(normalizedFeeStr) : NaN;
      if (!Number.isFinite(parsedFee) || parsedFee < 10000 || parsedFee > 1000000) {
        setEntryFeeError(copy.feeRangeError);
        setErrorMsg(copy.feeRangeError);
        return;
      }
      validatedEntryFee = Math.round(parsedFee);
      setEntryFeeError(null);
    }

    const detectedTimeZone =
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tehran' : 'Asia/Tehran';

    if (status === 'scheduled') {
      if (!scheduledDate) {
        setErrorMsg(copy.scheduleRequiredError);
        return;
      }
      const parsedMs = new Date(scheduledDate).getTime();
      if (Number.isNaN(parsedMs) || parsedMs < Date.now() - 60_000) {
        setErrorMsg(copy.scheduleFutureError);
        return;
      }
    }

    const selectedTopic = topics.find((t) => t.id === topicId || t.slug === topicId);
    const categoryName = selectedTopic?.name || 'ادبیات';

    const finalCover =
      selectedCoverUrl.trim() ||
      (topicId === 'philosophy'
        ? '/covers/the-stranger.jpg'
        : topicId === 'history'
        ? '/covers/mashrooteh.jpg'
        : topicId === 'art'
        ? '/covers/ways-of-seeing.jpg'
        : DEFAULT_BOOK_COVER);

    const matchedBook = catalogBooks.find((b) => {
      const localized = localizeBook(b, locale);
      return (
        (selectedBookId && b.id === selectedBookId) ||
        b.title.trim().toLowerCase() === bookTitle.trim().toLowerCase() ||
        localized.title.trim().toLowerCase() === bookTitle.trim().toLowerCase()
      );
    });

    setIsSubmitting(true);
    try {
      let resolvedBookId = matchedBook?.id || selectedBookId;

      if (!resolvedBookId) {
        const submittedBook = await BookService.submitUserBook({
          title: bookTitle.trim(),
          authors: authors.trim() ? [authors.trim()] : [copy.authorFallback],
          coverImageUrl: finalCover,
          description: description.trim(),
          topicIds: [topicId],
          categoryName,
          submittedByUserId: currentUser.id,
          submittedByName: currentUser.displayName,
        });
        resolvedBookId = submittedBook.id;
      }

      const trimmedDesc = description.trim();
      const derivedSubtitle = trimmedDesc
        ? trimmedDesc.length > 85
          ? `${trimmedDesc.slice(0, 82)}...`
          : trimmedDesc
        : bookTitle.trim();

      onCreateRoom({
        title: title.trim(),
        subtitle: derivedSubtitle,
        description: trimmedDesc || copy.defaultRoomDesc(bookTitle.trim()),
        categoryName,
        bookId: resolvedBookId || `book-${Date.now()}`,
        creatorId: currentUser.id,
        bookSnapshot: {
          title: bookTitle.trim(),
          authors: authors.trim() ? [authors.trim()] : [copy.authorFallback],
          coverImage: finalCover,
        },
        topicIds: [topicId],
        status,
        visibility: isPrivatePaid ? 'private' : 'public',
        isPrivatePaid,
        entryFee: validatedEntryFee,
        commissionRate: 0,
        capacity: Number(capacity) || 0,
        memberCount: status === 'live' ? 1 : 0,
        followerCount: 0,
        scheduledStartTime: status === 'scheduled' ? new Date(scheduledDate).toISOString() : new Date().toISOString(),
        timeZone: detectedTimeZone,
        coverImageUrl: finalCover,
        hostUser: {
          ...currentUser,
          photoURL: resolvePredefinedAvatar(currentUser.photoURL, currentUser.id),
          displayName: currentUser.displayName,
        },
        activityText: status === 'live' ? copy.activityLive : copy.activityScheduled,
        friendsText: copy.inviteFirst,
        friendsAvatars: [resolvePredefinedAvatar(currentUser.photoURL, currentUser.id) || DEFAULT_AVATAR],
        likesCount: 1,
      });

      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : copy.createError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141B24]/60 backdrop-blur-xs p-0 sm:p-4"
      sheetClassName="w-full max-w-lg rounded-t-[32px] sm:rounded-[32px] max-h-[92vh] overflow-y-auto no-scrollbar shadow-2xl border flex flex-col bg-[#FAF8F5] dark:bg-[#1B2735] border-[#C1A46B]/30 dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6]"
      dir={direction}
    >
      {/* Header */}
      <div className="sticky top-0 backdrop-blur-md px-4 pb-4 pt-2 border-b flex items-center justify-between z-20 bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 border-[#C1A46B]/20 dark:border-[#2F435C]">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-[12px] text-white border flex items-center justify-center bg-[#26364A] border-[#C1A46B]/40">
            <Sparkles className="w-4 h-4 text-[#D4BC84]" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold text-[#26364A] dark:text-[#F4EFE6]">
              {copy.headerTitle}
            </h2>
            <p className="text-[10px] text-[#758496] dark:text-[#9EAAB8]">
              {copy.headerSubtitle}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full flex items-center justify-center transition bg-[#F2EEE5] dark:bg-[#141B24] text-[#758496] hover:text-[#26364A] dark:hover:text-[#F4EFE6]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {errorMsg && (
        <div className="mx-5 mt-3 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Form Body */}
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        {/* Status Segmented Switch: Live vs Scheduled */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl border bg-[#F2EEE5] dark:bg-[#141B24] border-[#C1A46B]/25 dark:border-[#2F435C]">
          <button
            type="button"
            onClick={() => setStatus('live')}
            className={`flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-all ${
              status === 'live'
                ? 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#26364A] dark:text-[#F4EFE6] shadow-xs border border-[#C1A46B]/30'
                : 'text-[#758496] dark:text-[#9EAAB8]'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${status === 'live' ? 'text-[#C1A46B] animate-pulse' : ''}`} />
            <span>{copy.liveNowTab}</span>
          </button>
          <button
            type="button"
            onClick={() => setStatus('scheduled')}
            className={`flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-all ${
              status === 'scheduled'
                ? 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#26364A] dark:text-[#F4EFE6] shadow-xs border border-[#C1A46B]/30'
                : 'text-[#758496] dark:text-[#9EAAB8]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-[#C1A46B]" />
            <span>{copy.scheduledTab}</span>
          </button>
        </div>

        {/* Book Selection with Live Dropdown */}
        <div className="space-y-1 relative">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold flex items-center gap-1.5 text-[#26364A] dark:text-[#F4EFE6]">
              <BookOpen className="w-3.5 h-3.5 text-[#C1A46B]" />
              <span>{copy.bookLabel}</span>
            </label>
            <span className="text-[10px] text-[#758496] dark:text-[#9EAAB8]">
              {copy.bookHint}
            </span>
          </div>

          <div className="relative">
            <input
              type="text"
              placeholder={copy.bookPlaceholder}
              value={bookTitle}
              onChange={(e) => {
                const val = e.target.value;
                setBookTitle(val);
                setBookSearchQuery(val);
                setIsBookDropdownOpen(true);

                const trimmedVal = val.trim().toLowerCase();
                const exactCatalogMatch = trimmedVal
                  ? catalogBooks.find((b) => {
                      const localized = localizeBook(b, locale);
                      return (
                        b.title.trim().toLowerCase() === trimmedVal ||
                        localized.title.trim().toLowerCase() === trimmedVal
                      );
                    })
                  : undefined;

                if (exactCatalogMatch) {
                  setSelectedBookId(exactCatalogMatch.id);
                  if (!hasManualCover) {
                    setSelectedCoverUrl(resolveCatalogBookCover(exactCatalogMatch));
                    setCoverLoadFailed(false);
                  }
                } else {
                  if (selectedBookId) {
                    setSelectedBookId('');
                  }
                  if (!hasManualCover) {
                    setSelectedCoverUrl('');
                    setCoverLoadFailed(false);
                  }
                }
              }}
              onFocus={() => setIsBookDropdownOpen(true)}
              required
              className="w-full ps-3.5 pe-9 py-2.5 rounded-xl border text-xs outline-none bg-white dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6] focus:border-[#C1A46B]"
            />
            <Search className="w-3.5 h-3.5 absolute end-3 top-3 text-[#758496]" />
          </div>

          {/* Book suggestions popover */}
          {isBookDropdownOpen && filteredBooks.length > 0 && (
            <div className="absolute z-30 inset-x-0 top-full mt-1 rounded-2xl shadow-xl border max-h-48 overflow-y-auto no-scrollbar p-1 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#C1A46B]/30 dark:border-[#2F435C]">
              {filteredBooks.map((b) => {
                const localized = localizeBook(b, locale);
                const sep = locale === 'en' ? ', ' : '، ';
                return (
                  <div
                    key={b.id}
                    onClick={() => handleSelectCatalogBook(b)}
                    className="p-2 rounded-xl cursor-pointer flex items-center gap-2.5 transition hover:bg-[#F2EEE5] dark:hover:bg-[#141B24]"
                  >
                    <img
                      src={b.coverImage || DEFAULT_BOOK_COVER}
                      alt={localized.title}
                      referrerPolicy="no-referrer"
                      className="w-7 h-10 object-cover rounded shadow-xs shrink-0"
                      onError={handleCoverImgError}
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-bold block truncate text-[#26364A] dark:text-[#F4EFE6]">
                        {localized.title}
                      </span>
                      <span className="text-[10px] block truncate text-[#758496] dark:text-[#9EAAB8]">
                        {localized.authors?.join(sep)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Book Cover Photo Upload & Preview */}
        <div className="space-y-2 p-3 rounded-2xl border bg-[#F2EEE5]/60 dark:bg-[#141B24]/60 border-[#E5DFD3] dark:border-[#2F435C]">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold flex items-center gap-1.5 text-[#26364A] dark:text-[#F4EFE6]">
              <ImageIcon className="w-3.5 h-3.5 text-[#C1A46B]" />
              <span>{copy.coverLabel}</span>
            </label>
            {Boolean(trimmedSelectedCover) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCoverUrl('');
                  setHasManualCover(false);
                  setCoverLoadFailed(false);
                  setCoverUploadError(null);
                }}
                className="text-[10px] font-bold flex items-center gap-1 text-[#758496] hover:text-[#26364A] dark:hover:text-[#F4EFE6]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{copy.resetCover}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="w-14 h-20 rounded-xl overflow-hidden border border-[#C1A46B]/40 bg-gradient-to-br from-[#F2EEE5] via-[#E5DFD3] to-[#C1A46B]/45 dark:from-[#26364A] dark:via-[#1B2735] dark:to-[#C1A46B]/30 shrink-0 shadow-xs">
              {resolvedCoverPreview ? (
                <img
                  src={resolvedCoverPreview}
                  alt={bookTitle || copy.coverAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setCoverLoadFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  aria-label={copy.coverAlt}
                  className="w-full h-full bg-gradient-to-br from-[#EFE9DC] via-[#E2D8C5] to-[#C1A46B]/45 dark:from-[#2A3B52] dark:via-[#1F2D3E] dark:to-[#C1A46B]/30"
                />
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleCoverFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploadingCover}
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 px-3 rounded-xl border border-[#C1A46B]/50 bg-white dark:bg-[#1B2735] hover:bg-[#FAF8F5] dark:hover:bg-[#26364A] text-xs font-bold text-[#26364A] dark:text-[#F4EFE6] flex items-center justify-center gap-1.5 transition disabled:opacity-60"
              >
                {isUploadingCover ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C1A46B]" />
                    <span>{copy.uploadingCover}</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 text-[#C1A46B]" />
                    <span>{copy.uploadCoverBtn}</span>
                  </>
                )}
              </button>

              <input
                type="text"
                dir="ltr"
                placeholder={copy.coverUrlPlaceholder}
                value={selectedCoverUrl.startsWith('/covers/') || selectedCoverUrl.startsWith('/uploads/') ? '' : selectedCoverUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedCoverUrl(val);
                  setHasManualCover(Boolean(val.trim()));
                  setCoverLoadFailed(false);
                }}
                className="w-full px-3 py-1.5 rounded-xl border text-[11px] outline-none bg-white dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6] focus:border-[#C1A46B] text-left"
              />
            </div>
          </div>

          {coverUploadError && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-bold">
              {coverUploadError}
            </p>
          )}

          {bookTitle.trim().length > 0 && !isExistingCatalogBook && (
            <p className="text-[10px] leading-relaxed text-[#758496] dark:text-[#9EAAB8]">
              {copy.newBookNotice}
            </p>
          )}
        </div>

        {/* Authors */}
        <div className="space-y-1">
          <label className="text-xs font-bold block text-[#26364A] dark:text-[#F4EFE6]">
            {copy.authorLabel}
          </label>
          <input
            type="text"
            placeholder={copy.authorPlaceholder}
            value={authors}
            onChange={(e) => setAuthors(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none bg-white dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6] focus:border-[#C1A46B]"
          />
        </div>

        {/* Room Title */}
        <div className="space-y-1">
          <label className="text-xs font-bold block text-[#26364A] dark:text-[#F4EFE6]">
            {copy.roomTitleLabel}
          </label>
          <input
            type="text"
            placeholder={copy.roomTitlePlaceholder}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none bg-white dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6] focus:border-[#C1A46B]"
          />
        </div>

        {/* Description */}
        <div className="space-y-1">
          <label className="text-xs font-bold block text-[#26364A] dark:text-[#F4EFE6]">
            {copy.descLabel}
          </label>
          <textarea
            placeholder={copy.descPlaceholder}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={3}
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none resize-none leading-relaxed bg-white dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6] focus:border-[#C1A46B]"
          />
        </div>

        {/* Topic Selector Dropdown (All Topics) */}
        <div className="space-y-1">
          <label className="text-xs font-bold block text-[#26364A] dark:text-[#F4EFE6]">
            {copy.topicLabel}
          </label>
          <select
            value={topicId}
            onChange={(e) => setTopicId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none bg-white dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6] focus:border-[#C1A46B]"
          >
            {topics.map((t) => {
              const localized = localizeTopic(t, locale);
              return (
                <option key={t.id} value={t.id}>
                  {localized.name}
                </option>
              );
            })}
          </select>
        </div>

        {/* Capacity Selector */}
        <div className="space-y-1">
          <label className="text-xs font-bold flex items-center justify-between text-[#26364A] dark:text-[#F4EFE6]">
            <span className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#C1A46B]" />
              <span>{copy.capacityLabel}</span>
            </span>
            <span className="text-[10px] text-[#758496] dark:text-[#9EAAB8]">
              {capacity === 0 ? copy.unlimited : copy.seatsCount(formatNumber(capacity))}
            </span>
          </label>
          <select
            value={capacity}
            onChange={(e) => setCapacity(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none bg-white dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6] focus:border-[#C1A46B]"
          >
            <option value={0}>{copy.capUnlimitedOpt}</option>
            <option value={15}>{copy.cap15}</option>
            <option value={30}>{copy.cap30}</option>
            <option value={50}>{copy.cap50}</option>
            <option value={100}>{copy.cap100}</option>
            <option value={250}>{copy.cap250}</option>
          </select>
        </div>

        {/* Room Type & Paid Private Entry Fee */}
        <div className="space-y-2.5 p-3.5 rounded-2xl border bg-[#F2EEE5]/60 dark:bg-[#141B24]/60 border-[#E5DFD3] dark:border-[#2F435C]">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold flex items-center gap-1.5 text-[#26364A] dark:text-[#F4EFE6]">
              {isPrivatePaid ? (
                <Lock className="w-3.5 h-3.5 text-[#2563EB]" />
              ) : (
                <Globe className="w-3.5 h-3.5 text-[#C1A46B]" />
              )}
              <span>{copy.accessLabel}</span>
            </label>
            <span className="text-[10px] text-[#758496] dark:text-[#9EAAB8]">
              {isPrivatePaid ? copy.accessPaidHint : copy.accessPublicHint}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border bg-white dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]">
            <button
              type="button"
              onClick={() => {
                setIsPrivatePaid(false);
                setEntryFeeError(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                !isPrivatePaid
                  ? 'bg-[#26364A] text-white shadow-xs'
                  : 'text-[#758496] dark:text-[#9EAAB8] hover:text-[#26364A]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{copy.accessPublic}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPrivatePaid(true);
                setEntryFeeError(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                isPrivatePaid
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-[#758496] dark:text-[#9EAAB8] hover:text-[#26364A]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{copy.accessPrivate}</span>
            </button>
          </div>

          {isPrivatePaid && (
            <div className="space-y-2 pt-1 animate-in fade-in duration-150">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold flex items-center gap-1.5 text-[#26364A] dark:text-[#F4EFE6]">
                  <Wallet className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>{copy.feeLabel}</span>
                </label>
              </div>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  placeholder={copy.feePlaceholder}
                  value={entryFeeInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const normalized = raw
                      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
                      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
                      .replace(/[^0-9]/g, '');
                    setEntryFeeInput(normalized);
                    const val = normalized ? Number(normalized) : NaN;
                    if (!Number.isFinite(val) || val < 10000 || val > 1000000) {
                      setEntryFeeError(copy.feeRangeError);
                    } else {
                      setEntryFeeError(null);
                    }
                  }}
                  required={isPrivatePaid}
                  className={`w-full px-3.5 py-2.5 pe-16 rounded-xl border text-xs font-bold outline-none bg-white dark:bg-[#141B24] text-[#26364A] dark:text-[#F4EFE6] text-left ${
                    entryFeeError
                      ? 'border-rose-500 focus:border-rose-500'
                      : 'border-[#E5DFD3] dark:border-[#2F435C] focus:border-[#2563EB]'
                  }`}
                />
                <span className="absolute end-3 top-2.5 text-[11px] font-bold text-[#758496] dark:text-[#9EAAB8]">
                  {copy.currency}
                </span>
              </div>

              {entryFeeError ? (
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{entryFeeError}</span>
                </p>
              ) : (
                <div className="flex items-center justify-between text-[10.5px] text-[#64748B] dark:text-[#94A3B8]">
                  <span>
                    {copy.payableAmount}{' '}
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">
                      {formatNumber(Number(entryFeeInput || 0))} {copy.currency}
                    </strong>
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                    {copy.zeroCommission}
                  </span>
                </div>
              )}

              <p className="text-[10px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                {copy.payoutPolicyNote}
              </p>
            </div>
          )}
        </div>

        {/* Scheduled Date/Time Input if status === 'scheduled' */}
        {status === 'scheduled' && (
          <div className="space-y-2 animate-in fade-in duration-150">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="create-room-scheduled-date"
                className="text-xs font-bold flex items-center gap-1.5 text-[#26364A] dark:text-[#F4EFE6]"
              >
                <Calendar className="w-3.5 h-3.5 text-[#C1A46B]" />
                <span>{copy.scheduleLabel}</span>
              </label>
              <span className="text-[10px] text-[#758496] dark:text-[#9EAAB8]">
                {copy.calendarSystemLabel} · {typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Asia/Tehran'}
              </span>
            </div>
            <PersianDateTimePicker
              id="create-room-scheduled-date"
              value={scheduledDate}
              onChange={setScheduledDate}
              required={status === 'scheduled'}
            />
          </div>
        )}

        {/* Submit Action */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting || isUploadingCover}
            className="w-full py-3.5 rounded-[18px] font-extrabold text-xs shadow-lg flex items-center justify-center gap-2 active:scale-95 transition disabled:opacity-60 bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] shadow-[#26364A]/20"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#D4BC84] dark:text-[#141B24]" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#D4BC84] dark:text-[#141B24]" />
            )}
            <span>
              {isSubmitting
                ? copy.submittingBtn
                : status === 'live'
                ? copy.submitLiveBtn
                : copy.submitScheduleBtn}
            </span>
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};

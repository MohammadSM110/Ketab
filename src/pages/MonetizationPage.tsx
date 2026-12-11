/**
 * KetabGap - Audio Content Monetization Hub (/monetization)
 * Supports:
 * 1. Browsing & listening to approved book audio analyses with backend-validated session heartbeats
 * 2. Creating, recording (with pause/resume & interruption recovery), and uploading book commentary audio
 * 3. Creator Wallet, auditable transaction history, SHABA payout settings, and monthly settlement records
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Wallet,
  Mic,
  Headphones,
  Play,
  Pause,
  Square,
  Upload,
  CheckCircle2,
  Clock,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  Sliders,
  FileAudio,
  RotateCcw,
  Award,
  TrendingUp,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Volume2,
  Plus,
} from 'lucide-react';
import { CreateRoomModal } from '../components/modals/CreateRoomModal';
import { BookService, VERIFIED_BOOK_CATALOG } from '../services/book.service';
import { RoomService } from '../services/room.service';
import {
  MonetizationService,
  RecordingRecoveryDraft,
} from '../services/monetization.service';
import {
  AudioCommentaryType,
  AudioContentSubmission,
  CreatorProfile,
  MonetizationRateConfig,
  MonthlySettlementRecord,
  RoleAuthorizationResponse,
  SettlementRequest,
  UserWallet,
  WalletTransaction,
} from '../types/monetization';
import { handleCoverImgError } from '../types';
import { useCurrentUser } from '../core/user/UserContext';
import { useAuth } from '../core/auth/AuthContext';
import { auth } from '../services/firebase/client';
import { useWebRoute } from '../utils/webRoute';
import { useI18n, SupportedLocale } from '../core/i18n/I18nContext';
import { localizeBook, localizeHostName } from '../core/i18n/localizedCatalog';

const COMMENTARY_LABELS_BY_LOCALE: Record<SupportedLocale, Record<AudioCommentaryType, string>> = {
  fa: {
    analysis: 'تحلیل ادبی و محتوایی',
    criticism: 'نقد ساختاری و موشکافی',
    interpretation: 'تفسیر و رمزگشایی مفاهیم',
    personal_commentary: 'دیدگاه، تجربه و برداشت شخصی',
  },
  en: {
    analysis: 'Literary & Thematic Analysis',
    criticism: 'Structural Critique & Close Reading',
    interpretation: 'Conceptual Interpretation',
    personal_commentary: 'Personal Reflection & Perspective',
  },
  ar: {
    analysis: 'تحليل أدبي ومضموني',
    criticism: 'نقد بنيوي وقراءة معمّقة',
    interpretation: 'تفسير واستكشاف المعاني',
    personal_commentary: 'وجهة نظر وتجربة شخصية',
  },
};

const MONETIZATION_COPY: Record<
  SupportedLocale,
  {
    headerTitle: string;
    headerSubtitle: string;
    operatorReview: string;
    adminRates: string;
    activeRateBannerTitle: string;
    perHourUpload: (amt: string) => string;
    per30MinListen: (amt: string) => string;
    minAllowedDuration: (mins: string) => string;
    currencyToman: string;
    tabListen: string;
    tabCreate: string;
    tabWallet: string;
    playerTitle: string;
    playerBookMeta: (bookTitle: string, creatorName: string) => string;
    playAria: string;
    pauseAria: string;
    playAnalysisAria: string;
    playbackTime: (current: string, total: string) => string;
    validatedServerTime: (secs: string) => string;
    interruptions: (count: string) => string;
    listenSectionTitle: string;
    listenSectionSubtitle: string;
    publishedCount: (count: string) => string;
    loadingListen: string;
    emptyListen: string;
    bookPrefix: (title: string) => string;
    durationLabel: (dur: string) => string;
    validatedListeningMins: (mins: string) => string;
    verifiedByOperator: string;
    viewBook: string;
    recoveryTitle: string;
    recoveryDesc: string;
    recoveryRestore: string;
    recoveryDiscard: string;
    createCardTitle: string;
    operatorQualityTag: string;
    ruleTitle: string;
    ruleDescPre: string;
    ruleDescStrong: string;
    ruleDescPost: string;
    step1BookLabel: string;
    step1BookPlaceholder: string;
    step2TypeLabel: string;
    step3TitleLabel: string;
    step3TitlePlaceholder: string;
    step4DescLabel: string;
    step4DescPlaceholder: string;
    step5AudioLabel: string;
    recStateRecording: string;
    recStatePaused: string;
    recStateReady: string;
    recStateIdle: string;
    recDurationLine: (dur: string, minMins: string) => string;
    recStart: string;
    recPause: string;
    recResume: string;
    recStop: string;
    uploadFile: string;
    audioDurationMaxNotice: string;
    confirmPrefix: string;
    confirmStrong: string;
    confirmSuffix: string;
    submitLoading: string;
    submitBtn: string;
    mySubmissionsTitle: (count: string) => string;
    mySubmissionsEmpty: string;
    statusApproved: string;
    statusPending: string;
    statusCorrection: string;
    statusRejected: string;
    operatorNoteLabel: string;
    uploadRewardLabel: (amt: string) => string;
    listeningRewardLabel: (amt: string) => string;
    walletAvailableTitle: string;
    walletAvailableHint: string;
    walletPendingTitle: string;
    walletPendingHint: string;
    walletReservedTitle: string;
    walletReservedHint: string;
    walletSettledTitle: string;
    walletSettledHint: string;
    topUpTitle: string;
    topUpHint: string;
    topUpLoading: string;
    topUpBtn: string;
    shabaTitle: string;
    shabaEligible: string;
    shabaSaveBtn: string;
    settlementTitle: string;
    settlementZeroFee: string;
    settlementDesc: (bal: string) => string;
    settlementAllBtn: string;
    settlementLoading: string;
    settlementSubmitBtn: string;
    mySettlementRequests: (count: string) => string;
    payoutPaid: string;
    payoutApproved: string;
    payoutRejected: string;
    payoutPending: string;
    bankRefLabel: (ref: string) => string;
    adminNoteLabel: (note: string) => string;
    monthlyTitle: string;
    monthlyPeriods: (count: string) => string;
    monthlyEmpty: string;
    monthlyPeriodLabel: (ym: string) => string;
    monthlyPending: string;
    monthlyBreakdown: (upload: string, listen: string) => string;
    txTitle: string;
    txCount: (count: string) => string;
    txEmpty: string;
    txTypes: Record<string, string>;
    toasts: {
      loadError: string;
      listenRewardSaved: string;
      listenSessionError: string;
      draftRestored: string;
      micError: string;
      fileTooLarge: string;
      fileReady: (name: string) => string;
      enterBookTitle: string;
      enterAudioTitle: string;
      enterAudioDesc: string;
      confirmOriginal: string;
      submittedSuccess: string;
      submitError: string;
      shabaSaved: string;
      shabaError: string;
      topUpMinError: string;
      topUpDescription: string;
      topUpSuccess: (amt: string) => string;
      topUpError: string;
      shabaRequired: string;
      settlementInvalidAmt: string;
      settlementExceeds: string;
      settlementSubmitted: string;
      settlementError: string;
      roomCreated: string;
    };
  }
> = {
  fa: {
    headerTitle: 'درآمدزایی محتوای صوتی',
    headerSubtitle: 'پاداش تولید تحلیل‌های صوتی کتاب و شنیده شدن توسط کتاب‌خوان‌ها',
    operatorReview: 'بررسی اپراتور',
    adminRates: 'مدیریت تعرفه و تسویه',
    activeRateBannerTitle: 'تعرفه فعال سامانه درآمدزایی لایبروم',
    perHourUpload: (amt) => `${amt} تومان / هر ساعت محتوای تأییدشده`,
    per30MinListen: (amt) => `${amt} تومان / هر ۳۰ دقیقه شنیدن معتبر`,
    minAllowedDuration: (mins) => `حداقل زمان مجاز: ${mins} دقیقه`,
    currencyToman: 'تومان',
    tabListen: 'شنیدن تحلیل‌ها',
    tabCreate: 'ضبط و ارسال',
    tabWallet: 'کیف پول و تسویه',
    playerTitle: 'در حال پخش و اعتبارسنجی شنیداری سرور',
    playerBookMeta: (bookTitle, creatorName) => `کتاب «${bookTitle}» • گوینده و تحلیل‌گر: ${creatorName}`,
    playAria: 'پخش',
    pauseAria: 'توقف',
    playAnalysisAria: 'پخش تحلیل صوتی',
    playbackTime: (current, total) => `زمان پخش: ${current} از ${total}`,
    validatedServerTime: (secs) => `زمان شنیدن معتبر تأییدشده سرور: ${secs} ثانیه`,
    interruptions: (count) => `(${count} وقفه)`,
    listenSectionTitle: 'تحلیل‌ها و تفسیرهای صوتی تأییدشده',
    listenSectionSubtitle: 'شنیدن هر تحلیل توسط کاربران احرازهویت‌شده در سرور ثبت و به درآمد تولیدکننده افزوده می‌شود',
    publishedCount: (count) => `${count} اثر منتشرشده`,
    loadingListen: 'در حال بارگذاری تحلیل‌های صوتی...',
    emptyListen: 'هنوز تحلیل صوتی تأییدشده‌ای منتشر نشده است',
    bookPrefix: (title) => `کتاب «${title}»`,
    durationLabel: (dur) => `مدت: ${dur}`,
    validatedListeningMins: (mins) => `${mins} دقیقه شنیدن معتبر`,
    verifiedByOperator: 'تأییدشده توسط اپراتور محتوا',
    viewBook: 'مشاهده کتاب',
    recoveryTitle: 'بازیابی پیش‌نویس ضبط ناتمام',
    recoveryDesc: 'یک ضبط یا پیش‌نویس ذخیره‌شده از روم قبلی شما یافت شد.',
    recoveryRestore: 'بازیابی پیش‌نویس',
    recoveryDiscard: 'حذف',
    createCardTitle: 'ثبت و ارسال تحلیل صوتی کتاب',
    operatorQualityTag: 'بررسی کیفی توسط اپراتور',
    ruleTitle: 'قانون الزامی پاداش محتوای صوتی:',
    ruleDescPre: 'محتوای ارسالی باید شامل ',
    ruleDescStrong: 'تحلیل، تفسیر، نقد یا دیدگاه شخصی معنادار',
    ruleDescPost: ' درباره کتاب باشد. صرفاً روخوانی کلمه‌به‌کلمه متن کتاب واجد شرایط دریافت پاداش بارگذاری یا پاداش شنیده شدن نیست.',
    step1BookLabel: '۱. عنوان کتاب',
    step1BookPlaceholder: 'نام کتاب مورد نظر خود را بنویسید (مثال: بوف کور، شب‌های روشن...)',
    step2TypeLabel: '۲. نوع رویکرد تحلیلی',
    step3TitleLabel: '۳. عنوان تحلیل صوتی',
    step3TitlePlaceholder: 'مثال: کالبدشکافی مفهوم تنهایی و سایه‌ها در بوف کور',
    step4DescLabel: '۴. شرح تحلیل، نقد و محورهای دیدگاه شخصی شما',
    step4DescPlaceholder: 'محورهای اصلی تحلیل و تفسیر خود از کتاب را برای بررسی اپراتور و نمایش به شنوندگان بنویسید...',
    step5AudioLabel: '۵. ضبط مستقیم صدا در برنامه یا بارگذاری فایل صوتی',
    recStateRecording: 'در حال ضبط صدا...',
    recStatePaused: 'ضبط متوقف‌شده (امکان ادامه)',
    recStateReady: 'فایل صوتی آماده ارسال است',
    recStateIdle: 'ضبط صوتی با قابلیت توقف و بازیابی خودکار',
    recDurationLine: (dur, minMins) => `مدت ثبت‌شده: ${dur} (حداقل پیشنهادی: ${minMins} دقیقه)`,
    recStart: 'شروع ضبط',
    recPause: 'مکث',
    recResume: 'ادامه ضبط',
    recStop: 'پایان ضبط',
    uploadFile: 'بارگذاری فایل',
    audioDurationMaxNotice: 'مدت زمان فایل صوتی باید کمتر از یک ساعت باشد.',
    confirmPrefix: 'تأیید می‌کنم این فایل صوتی حاوی ',
    confirmStrong: 'تحلیل، نقد، تفسیر یا دیدگاه شخصی',
    confirmSuffix: ' درباره کتاب است و صرفاً روخوانی متن کتاب نیست.',
    submitLoading: 'در حال ارسال به صف بررسی...',
    submitBtn: 'ثبت و ارسال برای بررسی اپراتور',
    mySubmissionsTitle: (count) => `وضعیت آثار صوتی ارسالی شما (${count})`,
    mySubmissionsEmpty: 'هنوز محتوای صوتی ارسال نکرده‌اید.',
    statusApproved: 'تأیید و منتشرشده',
    statusPending: 'در انتظار بررسی اپراتور',
    statusCorrection: 'نیازمند اصلاح',
    statusRejected: 'رد شده',
    operatorNoteLabel: 'یادداشت اپراتور:',
    uploadRewardLabel: (amt) => `پاداش بارگذاری: ${amt} تومان`,
    listeningRewardLabel: (amt) => `پاداش شنیدن: ${amt} تومان`,
    walletAvailableTitle: 'موجودی قابل برداشت',
    walletAvailableHint: 'قابل استفاده برای ورودی اتاق و تسویه',
    walletPendingTitle: 'درآمد معلق اتاق‌های خصوصی',
    walletPendingHint: 'آزادسازی پس از پایان موفق هم‌نشینی',
    walletReservedTitle: 'رزروشده در انتظار تسویه',
    walletReservedHint: 'در صف بررسی و واریز ادمین',
    walletSettledTitle: 'مجموع تسویه‌های پرداخت‌شده',
    walletSettledHint: 'واریزشده به حساب شبا',
    topUpTitle: 'شارژ کیف پول لایبروم',
    topUpHint: 'جهت شرکت در اتاق‌های خصوصی',
    topUpLoading: 'در حال شارژ...',
    topUpBtn: 'شارژ کیف پول',
    shabaTitle: 'حساب بانکی (شماره شبا) جهت تسویه حساب',
    shabaEligible: 'واجد شرایط درآمدزایی',
    shabaSaveBtn: 'ذخیره شبا',
    settlementTitle: 'ثبت درخواست تسویه حساب',
    settlementZeroFee: '۰٪ کارمزد سامانه',
    settlementDesc: (bal) =>
      `موجودی قابل برداشت شما (${bal} تومان) شامل درآمد اتاق‌های پایان‌یافته پس از ثبت درخواست توسط مدیریت بررسی و به شبا واریز می‌شود.`,
    settlementAllBtn: 'کل موجودی',
    settlementLoading: 'در حال ثبت...',
    settlementSubmitBtn: 'درخواست تسویه',
    mySettlementRequests: (count) => `درخواست‌های تسویه حساب من (${count})`,
    payoutPaid: 'پرداخت‌شده',
    payoutApproved: 'تأییدشده (در صف واریز)',
    payoutRejected: 'رد شده — بازگشت به کیف پول',
    payoutPending: 'در انتظار بررسی ادمین',
    bankRefLabel: (ref) => `کد پیگیری بانکی: ${ref}`,
    adminNoteLabel: (note) => `یادداشت ادمین: ${note}`,
    monthlyTitle: 'صورت‌حساب تسویه‌های ماهانه',
    monthlyPeriods: (count) => `${count} دوره`,
    monthlyEmpty: 'هنوز تسویه ماهانه‌ای برای حساب شما ثبت نشده است.',
    monthlyPeriodLabel: (ym) => `دوره تسویه ${ym}`,
    monthlyPending: 'در انتظار واریز',
    monthlyBreakdown: (upload, listen) => `پاداش بارگذاری: ${upload} · پاداش شنیدن: ${listen} تومان`,
    txTitle: 'تراکنش‌های مالی و ریز محاسبات درآمد',
    txCount: (count) => `${count} تراکنش`,
    txEmpty: 'هنوز تراکنشی ثبت نشده است.',
    txTypes: {
      upload_reward: 'پاداش بارگذاری محتوای تأییدشده',
      listening_reward: 'پاداش زمان شنیدن معتبر',
      wallet_topup: 'شارژ کیف پول',
      room_ticket_payment: 'پرداخت ورودی هم‌نشینی خصوصی',
      room_earning_pending: 'درآمد هم‌نشینی خصوصی (۱۰۰٪ سهم میزبان)',
      room_refund: 'استرداد وجه بابت لغو هم‌نشینی',
      settlement_request: 'درخواست تسویه حساب به شبا',
      monthly_settlement: 'تسویه ماهانه',
    },
    toasts: {
      loadError: 'خطا در بارگذاری اطلاعات درآمدزایی',
      listenRewardSaved: 'پاداش شنیدن معتبر برای تولیدکننده محتوا ثبت شد',
      listenSessionError: 'روم شنیداری ثبت نشد',
      draftRestored: 'پیش‌نویس ضبط قبلی با موفقیت بازیابی شد',
      micError: 'دسترسی به میکروفون امکان‌پذیر نشد؛ می‌توانید فایل صوتی بارگذاری کنید.',
      fileTooLarge: 'حجم فایل صوتی نباید بیشتر از ۲۰ مگابایت باشد',
      fileReady: (name) => `فایل صوتی «${name}» آماده ارسال شد`,
      enterBookTitle: 'لطفاً عنوان کتاب را بنویسید',
      enterAudioTitle: 'لطفاً عنوان تحلیل صوتی را وارد کنید (حداقل ۳ حرف)',
      enterAudioDesc: 'لطفاً خلاصه تحلیل، نقد یا دیدگاه خود درباره کتاب را بنویسید (حداقل ۲۰ حرف)',
      confirmOriginal: 'صرفاً روخوانی متن کتاب بدون تحلیل و دیدگاه شخصی مجاز به کسب درآمد نیست',
      submittedSuccess: 'محتوای صوتی شما ثبت شد و در صف بررسی اپراتور قرار گرفت',
      submitError: 'خطا در ثبت محتوای صوتی',
      shabaSaved: 'شماره شبا برای تسویه حساب ذخیره شد',
      shabaError: 'خطا در ذخیره شماره شبا',
      topUpMinError: 'مبلغ شارژ کیف پول باید حداقل ۱,۰۰۰ تومان باشد.',
      topUpDescription: 'شارژ کیف پول لایبروم',
      topUpSuccess: (amt) => `کیف پول به مبلغ ${amt} تومان شارژ شد`,
      topUpError: 'خطا در شارژ کیف پول',
      shabaRequired: 'لطفاً ابتدا شماره شبا معتبر (شروع با IR) وارد و ذخیره کنید.',
      settlementInvalidAmt: 'لطفاً مبلغ معتبری برای تسویه وارد کنید.',
      settlementExceeds: 'مبلغ درخواستی از موجودی قابل برداشت بیشتر است.',
      settlementSubmitted: 'درخواست تسویه حساب ثبت شد و در انتظار بررسی ادمین است.',
      settlementError: 'خطا در ثبت درخواست تسویه حساب',
      roomCreated: 'اتاق هم‌نشینی شما با موفقیت ایجاد شد',
    },
  },
  en: {
    headerTitle: 'Audio Creator Studio',
    headerSubtitle: 'Earn rewards for original book commentary and validated community listening',
    operatorReview: 'Operator Queue',
    adminRates: 'Rates & Settlements',
    activeRateBannerTitle: 'Active Domestic Creator Rate Card (Iran · Toman)',
    perHourUpload: (amt) => `${amt} Toman / hour of approved audio`,
    per30MinListen: (amt) => `${amt} Toman / 30 min validated listening`,
    minAllowedDuration: (mins) => `Min duration: ${mins} min`,
    currencyToman: 'Toman',
    tabListen: 'Listen & Discover',
    tabCreate: 'Record & Publish',
    tabWallet: 'Wallet & Payouts',
    playerTitle: 'Playing with Server-Validated Listening Heartbeat',
    playerBookMeta: (bookTitle, creatorName) => `Book: "${bookTitle}" • Creator: ${creatorName}`,
    playAria: 'Play',
    pauseAria: 'Pause',
    playAnalysisAria: 'Play audio commentary',
    playbackTime: (current, total) => `Playback: ${current} of ${total}`,
    validatedServerTime: (secs) => `Server-validated listening: ${secs}s`,
    interruptions: (count) => `(${count} buffer pauses)`,
    listenSectionTitle: 'Approved Book Analyses & Commentary',
    listenSectionSubtitle: 'Verified listening sessions by signed-in members accrue rewards for each creator',
    publishedCount: (count) => `${count} published`,
    loadingListen: 'Loading approved audio commentary...',
    emptyListen: 'No approved audio commentary has been published yet',
    bookPrefix: (title) => `Book: "${title}"`,
    durationLabel: (dur) => `Length: ${dur}`,
    validatedListeningMins: (mins) => `${mins} min validated`,
    verifiedByOperator: 'Verified by editorial operator',
    viewBook: 'View Book',
    recoveryTitle: 'Recover Unfinished Recording Draft',
    recoveryDesc: 'A saved recording or draft from your previous session was found.',
    recoveryRestore: 'Restore Draft',
    recoveryDiscard: 'Discard',
    createCardTitle: 'Record & Submit Book Commentary',
    operatorQualityTag: 'Editorial Quality Review',
    ruleTitle: 'Original Commentary Requirement:',
    ruleDescPre: 'Submissions must contain ',
    ruleDescStrong: 'original analysis, critique, interpretation, or personal reflection',
    ruleDescPost: ' on the book. Word-for-word audiobook narration alone is not eligible for upload or listening payouts.',
    step1BookLabel: '1. Book Title',
    step1BookPlaceholder: 'Enter book title (e.g., White Nights, The Blind Owl...)',
    step2TypeLabel: '2. Commentary Approach',
    step3TitleLabel: '3. Commentary Title',
    step3TitlePlaceholder: 'e.g., Anatomy of Solitude and Memory in White Nights',
    step4DescLabel: '4. Summary of Your Critique & Key Takeaways',
    step4DescPlaceholder: 'Outline your main literary themes and reflections for reviewers and listeners...',
    step5AudioLabel: '5. Record Directly or Upload Audio File',
    recStateRecording: 'Recording audio...',
    recStatePaused: 'Recording paused (ready to resume)',
    recStateReady: 'Audio file ready to submit',
    recStateIdle: 'Built-in recorder with pause & auto-recovery',
    recDurationLine: (dur, minMins) => `Recorded duration: ${dur} (recommended min: ${minMins} min)`,
    recStart: 'Start Recording',
    recPause: 'Pause',
    recResume: 'Resume',
    recStop: 'Stop Recording',
    uploadFile: 'Upload Audio',
    audioDurationMaxNotice: 'Audio duration must be less than 1 hour.',
    confirmPrefix: 'I confirm this audio contains ',
    confirmStrong: 'original analysis, critique, interpretation, or personal reflection',
    confirmSuffix: ' and is not merely verbatim reading of the book text.',
    submitLoading: 'Submitting for operator review...',
    submitBtn: 'Submit for Operator Review',
    mySubmissionsTitle: (count) => `Your Submitted Commentary (${count})`,
    mySubmissionsEmpty: 'You have not submitted any audio commentary yet.',
    statusApproved: 'Approved & Published',
    statusPending: 'Pending Operator Review',
    statusCorrection: 'Revision Requested',
    statusRejected: 'Declined',
    operatorNoteLabel: 'Operator note:',
    uploadRewardLabel: (amt) => `Upload reward: ${amt} Toman`,
    listeningRewardLabel: (amt) => `Listening reward: ${amt} Toman`,
    walletAvailableTitle: 'Available Balance',
    walletAvailableHint: 'Usable for salon tickets & payouts',
    walletPendingTitle: 'Pending Private Salon Earnings',
    walletPendingHint: 'Released once private session concludes',
    walletReservedTitle: 'Reserved for Settlement',
    walletReservedHint: 'Queued for admin review & transfer',
    walletSettledTitle: 'Total Settled Payouts',
    walletSettledHint: 'Transferred to registered IBAN (SHABA)',
    topUpTitle: 'Top Up Domestic Wallet',
    topUpHint: 'For private ticketed salons (Toman)',
    topUpLoading: 'Topping up...',
    topUpBtn: 'Top Up Wallet',
    shabaTitle: 'Bank Account (Iranian SHABA / IBAN) for Payouts',
    shabaEligible: 'Monetization Eligible',
    shabaSaveBtn: 'Save SHABA',
    settlementTitle: 'Request Payout Settlement',
    settlementZeroFee: '0% Platform Fee',
    settlementDesc: (bal) =>
      `Your available balance (${bal} Toman) from completed salons and audio rewards will be reviewed and transferred to your SHABA account.`,
    settlementAllBtn: 'Max',
    settlementLoading: 'Submitting...',
    settlementSubmitBtn: 'Request Payout',
    mySettlementRequests: (count) => `My Settlement Requests (${count})`,
    payoutPaid: 'Paid',
    payoutApproved: 'Approved (Transfer Queued)',
    payoutRejected: 'Declined — Returned to Wallet',
    payoutPending: 'Pending Admin Review',
    bankRefLabel: (ref) => `Bank reference: ${ref}`,
    adminNoteLabel: (note) => `Admin note: ${note}`,
    monthlyTitle: 'Monthly Settlement Statements',
    monthlyPeriods: (count) => `${count} periods`,
    monthlyEmpty: 'No monthly settlement statements recorded yet.',
    monthlyPeriodLabel: (ym) => `Period ${ym}`,
    monthlyPending: 'Transfer Pending',
    monthlyBreakdown: (upload, listen) => `Upload: ${upload} · Listening: ${listen} Toman`,
    txTitle: 'Financial Ledger & Earnings Breakdown',
    txCount: (count) => `${count} entries`,
    txEmpty: 'No financial transactions recorded yet.',
    txTypes: {
      upload_reward: 'Approved commentary upload reward',
      listening_reward: 'Validated listening-time reward',
      wallet_topup: 'Wallet top-up',
      room_ticket_payment: 'Private salon entry ticket',
      room_earning_pending: 'Private salon ticket revenue (100% host share)',
      room_refund: 'Refund for cancelled salon',
      settlement_request: 'SHABA payout request',
      monthly_settlement: 'Monthly settlement',
    },
    toasts: {
      loadError: 'Could not load Creator Studio data',
      listenRewardSaved: 'Validated listening reward credited to the creator',
      listenSessionError: 'Could not register listening session',
      draftRestored: 'Previous recording draft restored successfully',
      micError: 'Microphone access unavailable — you can upload an audio file instead.',
      fileTooLarge: 'Audio file size must not exceed 20 MB',
      fileReady: (name) => `Audio file "${name}" is ready to submit`,
      enterBookTitle: 'Please enter a book title',
      enterAudioTitle: 'Please enter a commentary title (at least 3 characters)',
      enterAudioDesc: 'Please write a summary of your analysis or reflection (at least 20 characters)',
      confirmOriginal: 'Verbatim book reading without original commentary is not eligible for payouts',
      submittedSuccess: 'Audio commentary submitted to the operator review queue',
      submitError: 'Could not submit audio commentary',
      shabaSaved: 'SHABA IBAN saved for payouts',
      shabaError: 'Could not save SHABA IBAN',
      topUpMinError: 'Minimum wallet top-up amount is 1,000 Toman.',
      topUpDescription: 'LibRoom Wallet Top-Up',
      topUpSuccess: (amt) => `Wallet credited with ${amt} Toman`,
      topUpError: 'Could not top up wallet',
      shabaRequired: 'Please enter and save a valid SHABA IBAN (starting with IR) first.',
      settlementInvalidAmt: 'Please enter a valid settlement amount.',
      settlementExceeds: 'Requested amount exceeds available balance.',
      settlementSubmitted: 'Settlement request submitted and queued for admin review.',
      settlementError: 'Could not submit settlement request',
      roomCreated: 'Your gathering was created successfully',
    },
  },
  ar: {
    headerTitle: 'استوديو عوائد الصوت',
    headerSubtitle: 'مكافآت إنتاج تحليلات الكتب الصوتية والاستماع المعتمد من القراء',
    operatorReview: 'مراجعة المشرف',
    adminRates: 'إدارة التعرفات والتسويات',
    activeRateBannerTitle: 'التعرفة النشطة لمنظومة العوائد (محلي · تومان)',
    perHourUpload: (amt) => `${amt} تومان / ساعة من المحتوى المعتمد`,
    per30MinListen: (amt) => `${amt} تومان / ٣٠ دقيقة استماع موثّق`,
    minAllowedDuration: (mins) => `الحد الأدنى للمدة: ${mins} دقيقة`,
    currencyToman: 'تومان',
    tabListen: 'الاستماع والاكتشاف',
    tabCreate: 'التسجيل والنشر',
    tabWallet: 'المحفظة والتسويات',
    playerTitle: 'قيد التشغيل مع توثيق وقت الاستماع عبر الخادم',
    playerBookMeta: (bookTitle, creatorName) => `كتاب «${bookTitle}» • المقدّم والمحلل: ${creatorName}`,
    playAria: 'تشغيل',
    pauseAria: 'إيقاف مؤقت',
    playAnalysisAria: 'تشغيل التحليل الصوتي',
    playbackTime: (current, total) => `وقت التشغيل: ${current} من ${total}`,
    validatedServerTime: (secs) => `وقت الاستماع الموثّق في الخادم: ${secs} ثانية`,
    interruptions: (count) => `(${count} توقفات)`,
    listenSectionTitle: 'التحليلات والتفسيرات الصوتية المعتمدة',
    listenSectionSubtitle: 'يتم توثيق استماع الأعضاء المسجّلين على الخادم واحتسابه في رصيد صانع المحتوى',
    publishedCount: (count) => `${count} عمل منشور`,
    loadingListen: 'جارٍ تحميل التحليلات الصوتية...',
    emptyListen: 'لم يُنشر أي تحليل صوتي معتمد بعد',
    bookPrefix: (title) => `كتاب «${title}»`,
    durationLabel: (dur) => `المدة: ${dur}`,
    validatedListeningMins: (mins) => `${mins} دقيقة استماع موثّق`,
    verifiedByOperator: 'معتمد من مشرف المحتوى',
    viewBook: 'عرض الكتاب',
    recoveryTitle: 'استعادة مسودة تسجيل غير مكتملة',
    recoveryDesc: 'تم العثور على تسجيل أو مسودة محفوظة من جلستك السابقة.',
    recoveryRestore: 'استعادة المسودة',
    recoveryDiscard: 'حذف',
    createCardTitle: 'تسجيل وإرسال تحليل صوتي للكتاب',
    operatorQualityTag: 'مراجعة الجودة من المشرف',
    ruleTitle: 'الشرط الإلزامي لمكافأة المحتوى الصوتي:',
    ruleDescPre: 'يجب أن يتضمّن المحتوى المرسل ',
    ruleDescStrong: 'تحليلاً أو تفسيراً أو نقداً أو وجهة نظر شخصية ذات قيمة',
    ruleDescPost: ' حول الكتاب. لا تؤهل القراءة الحرفية المجردة لنص الكتاب للحصول على مكافأة الرفع أو الاستماع.',
    step1BookLabel: '١. عنوان الكتاب',
    step1BookPlaceholder: 'اكتب اسم الكتاب المطلوب (مثال: الليالي البيضاء، البومة العمياء...)',
    step2TypeLabel: '٢. نوع المقاربة التحليلية',
    step3TitleLabel: '٣. عنوان التحليل الصوتي',
    step3TitlePlaceholder: 'مثال: تشريح مفهوم العزلة والذاكرة في الليالي البيضاء',
    step4DescLabel: '٤. ملخص التحليل والنقد والمحاور الرئيسية',
    step4DescPlaceholder: 'اكتب المحاور الأساسية لتحليلك وتفسيرك لعرضها على المشرف والمستمعين...',
    step5AudioLabel: '٥. تسجيل مباشر في التطبيق أو رفع ملف صوتي',
    recStateRecording: 'جارٍ تسجيل الصوت...',
    recStatePaused: 'التسجيل متوقف مؤقتاً (يمكن المتابعة)',
    recStateReady: 'الملف الصوتي جاهز للإرسال',
    recStateIdle: 'تسجيل صوتي مع إمكانية الإيقاف والاستعادة التلقائية',
    recDurationLine: (dur, minMins) => `المدة المسجّلة: ${dur} (الحد الأدنى المقترح: ${minMins} دقيقة)`,
    recStart: 'بدء التسجيل',
    recPause: 'إيقاف مؤقت',
    recResume: 'متابعة التسجيل',
    recStop: 'إنهاء التسجيل',
    uploadFile: 'رفع ملف صوتي',
    audioDurationMaxNotice: 'يجب أن تكون مدة الملف الصوتي أقل من ساعة واحدة.',
    confirmPrefix: 'أؤكد أن هذا الملف الصوتي يحتوي على ',
    confirmStrong: 'تحليل أو نقد أو تفسير أو رؤية شخصية',
    confirmSuffix: ' حول الكتاب وليس مجرد قراءة حرفية للنص.',
    submitLoading: 'جارٍ الإرسال إلى قائمة المراجعة...',
    submitBtn: 'تسجيل وإرسال لمراجعة المشرف',
    mySubmissionsTitle: (count) => `حالة أعمالك الصوتية المرسلة (${count})`,
    mySubmissionsEmpty: 'لم ترسل أي محتوى صوتي بعد.',
    statusApproved: 'معتمد ومنشور',
    statusPending: 'بانتظار مراجعة المشرف',
    statusCorrection: 'بحاجة إلى تعديل',
    statusRejected: 'مرفوض',
    operatorNoteLabel: 'ملاحظة المشرف:',
    uploadRewardLabel: (amt) => `مكافأة الرفع: ${amt} تومان`,
    listeningRewardLabel: (amt) => `مكافأة الاستماع: ${amt} تومان`,
    walletAvailableTitle: 'الرصيد القابل للسحب',
    walletAvailableHint: 'صالح لتذاكر الغرف والتسوية',
    walletPendingTitle: 'أرباح الغرف الخاصة المعلّقة',
    walletPendingHint: 'يُفرج عنها بعد انتهاء المجلس بنجاح',
    walletReservedTitle: 'محجوز بانتظار التسوية',
    walletReservedHint: 'في قائمة المراجعة والتحويل',
    walletSettledTitle: 'إجمالي التسويات المدفوعة',
    walletSettledHint: 'محوّل إلى حساب الآيبان (SHABA)',
    topUpTitle: 'شحن محفظة لايبروم',
    topUpHint: 'للمشاركة في المجالس الخاصة (بالتومان)',
    topUpLoading: 'جارٍ الشحن...',
    topUpBtn: 'شحن المحفظة',
    shabaTitle: 'الحساب البنكي (رقم شبا / آيبان) للتسوية',
    shabaEligible: 'مؤهل لتحقيق العوائد',
    shabaSaveBtn: 'حفظ شبا',
    settlementTitle: 'تقديم طلب تسوية مالية',
    settlementZeroFee: '٠٪ رسوم منصة',
    settlementDesc: (bal) =>
      `سيتم مراجعة رصيدك القابل للسحب (${bal} تومان) الشامل لأرباح المجالس المنتهية وتحويله إلى حساب شبا الخاص بك.`,
    settlementAllBtn: 'كامل الرصيد',
    settlementLoading: 'جارٍ التسجيل...',
    settlementSubmitBtn: 'طلب تسوية',
    mySettlementRequests: (count) => `طلبات التسوية الخاصة بي (${count})`,
    payoutPaid: 'مدفوع',
    payoutApproved: 'معتمد (قيد التحويل)',
    payoutRejected: 'مرفوض — أُعيد للمحفظة',
    payoutPending: 'بانتظار مراجعة الإدارة',
    bankRefLabel: (ref) => `المرجع البنكي: ${ref}`,
    adminNoteLabel: (note) => `ملاحظة الإدارة: ${note}`,
    monthlyTitle: 'كشوف التسويات الشهرية',
    monthlyPeriods: (count) => `${count} فترات`,
    monthlyEmpty: 'لم تُسجّل أي تسوية شهرية لحسابك بعد.',
    monthlyPeriodLabel: (ym) => `فترة التسوية ${ym}`,
    monthlyPending: 'بانتظار التحويل',
    monthlyBreakdown: (upload, listen) => `مكافأة الرفع: ${upload} · مكافأة الاستماع: ${listen} تومان`,
    txTitle: 'السجل المالي وتفاصيل احتساب العوائد',
    txCount: (count) => `${count} معاملات`,
    txEmpty: 'لم تُسجّل أي معاملات بعد.',
    txTypes: {
      upload_reward: 'مكافأة رفع محتوى معتمد',
      listening_reward: 'مكافأة وقت استماع موثّق',
      wallet_topup: 'شحن المحفظة',
      room_ticket_payment: 'دفع تذكرة مجلس خاص',
      room_earning_pending: 'عوائد مجلس خاص (١٠٠٪ حصة المضيف)',
      room_refund: 'استرداد قيمة تذكرة مجلس ملغى',
      settlement_request: 'طلب تسوية إلى حساب شبا',
      monthly_settlement: 'تسوية شهرية',
    },
    toasts: {
      loadError: 'تعذر تحميل بيانات استوديو العوائد',
      listenRewardSaved: 'تم احتساب مكافأة الاستماع الموثّق لصانع المحتوى',
      listenSessionError: 'تعذر تسجيل جلسة الاستماع',
      draftRestored: 'تمت استعادة مسودة التسجيل السابقة بنجاح',
      micError: 'تعذر الوصول إلى الميكروفون؛ يمكنك رفع ملف صوتي بدلاً من ذلك.',
      fileTooLarge: 'يجب ألا يتجاوز حجم الملف الصوتي ٢٠ ميجابايت',
      fileReady: (name) => `الملف الصوتي «${name}» جاهز للإرسال`,
      enterBookTitle: 'يرجى كتابة عنوان الكتاب',
      enterAudioTitle: 'يرجى إدخال عنوان التحليل الصوتي (٣ أحرف على الأقل)',
      enterAudioDesc: 'يرجى كتابة ملخص لتحليلك أو نقدك (٢٠ حرفاً على الأقل)',
      confirmOriginal: 'القراءة الحرفية دون تحليل شخصي غير مؤهلة للعوائد',
      submittedSuccess: 'تم إرسال المحتوى الصوتي إلى قائمة مراجعة المشرف',
      submitError: 'تعذر إرسال المحتوى الصوتي',
      shabaSaved: 'تم حفظ رقم شبا للتسوية البنكية',
      shabaError: 'تعذر حفظ رقم شبا',
      topUpMinError: 'يجب أن يكون مبلغ شحن المحفظة ١٬٠٠٠ تومان على الأقل.',
      topUpDescription: 'شحن محفظة لايبروم',
      topUpSuccess: (amt) => `تم شحن المحفظة بمبلغ ${amt} تومان`,
      topUpError: 'تعذر شحن المحفظة',
      shabaRequired: 'يرجى إدخال وحفظ رقم شبا صالح (يبدأ بـ IR) أولاً.',
      settlementInvalidAmt: 'يرجى إدخال مبلغ تسوية صالح.',
      settlementExceeds: 'المبلغ المطلوب يتجاوز الرصيد القابل للسحب.',
      settlementSubmitted: 'تم تسجيل طلب التسوية وهو بانتظار مراجعة الإدارة.',
      settlementError: 'تعذر تسجيل طلب التسوية',
      roomCreated: 'تم إنشاء مجلس الكتاب بنجاح',
    },
  },
};

export const MonetizationPage: React.FC = () => {
  const navigate = useNavigate();
  const { isWebMode, webPath } = useWebRoute();
  const { locale, direction, isRtl, t, formatNumber, formatDate } = useI18n();
  const copy = MONETIZATION_COPY[locale];
  const commentaryLabels = COMMENTARY_LABELS_BY_LOCALE[locale];
  const { currentUser } = useCurrentUser();
  const { user: authUser } = useAuth();

  const activeUserId = authUser?.id || currentUser.id;
  const activeDisplayName = authUser?.displayName || currentUser.displayName;
  const activeUsername = authUser?.username || currentUser.username;
  const activePhotoURL = authUser?.photoURL || currentUser.photoURL;
  const activeEmail = auth?.currentUser?.email || undefined;

  // Main section tabs
  const [activeSection, setActiveSection] = useState<'listen' | 'create' | 'wallet'>('listen');
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState(false);

  // Data state
  const [books, setBooks] = useState<typeof VERIFIED_BOOK_CATALOG>([]);
  const [approvedContents, setApprovedContents] = useState<AudioContentSubmission[]>([]);
  const [mySubmissions, setMySubmissions] = useState<AudioContentSubmission[]>([]);
  const [activeRate, setActiveRate] = useState<MonetizationRateConfig | null>(null);
  const [creatorProfile, setCreatorProfile] = useState<CreatorProfile | null>(null);
  const [wallet, setWallet] = useState<UserWallet | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [settlements, setSettlements] = useState<MonthlySettlementRecord[]>([]);
  const [settlementRequests, setSettlementRequests] = useState<SettlementRequest[]>([]);
  const [roleAuth, setRoleAuth] = useState<RoleAuthorizationResponse | null>(null);

  // Audio playback & server-validated listening session state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const heartbeatIntervalRef = useRef<number | null>(null);
  const lastPositionRef = useRef<number>(0);

  const [playingContent, setPlayingContent] = useState<AudioContentSubmission | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessionValidSec, setSessionValidSec] = useState(0);
  const [sessionInterruptions, setSessionInterruptions] = useState(0);

  // Audio creation & in-app recording state
  const [bookTitleInput, setBookTitleInput] = useState<string>('');
  const [audioTitle, setAudioTitle] = useState('');
  const [audioDescription, setAudioDescription] = useState('');
  const [commentaryType, setCommentaryType] = useState<AudioCommentaryType>('analysis');
  const [hasMeaningfulCommentary, setHasMeaningfulCommentary] = useState(true);
  const [recordedDataUrl, setRecordedDataUrl] = useState<string | undefined>(undefined);
  const [recordedMimeType, setRecordedMimeType] = useState<string>('audio/webm');
  const [recordedDurationSec, setRecordedDurationSec] = useState<number>(240);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [recoveryDraft, setRecoveryDraft] = useState<RecordingRecoveryDraft | null>(null);

  // MediaRecorder refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const recordedDurationRef = useRef<number>(0);
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'paused'>('idle');

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        window.clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore stop errors during unmount
        }
      }
      if (recordingStreamRef.current) {
        recordingStreamRef.current.getTracks().forEach((t) => t.stop());
        recordingStreamRef.current = null;
      }
    };
  }, []);

  // Wallet payout SHABA, Top-Up & Settlement Request state
  const [shabaInput, setShabaInput] = useState('');
  const [isSavingShaba, setIsSavingShaba] = useState(false);
  const [topUpAmountInput, setTopUpAmountInput] = useState('100000');
  const [isToppingUp, setIsToppingUp] = useState(false);
  const [settlementAmountInput, setSettlementAmountInput] = useState('');
  const [isSubmittingSettlement, setIsSubmittingSettlement] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const formatNum = useCallback(
    (n: number) => formatNumber(Math.round(n)),
    [formatNumber]
  );

  const formatDuration = useCallback(
    (seconds: number) => {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${formatNumber(mins)}:${formatNumber(secs, {
        minimumIntegerDigits: 2,
        useGrouping: false,
      })}`;
    },
    [formatNumber]
  );

  const resolveBookTitle = useCallback(
    (bookId: string | undefined, fallbackTitle: string) => {
      if (!bookId) return fallbackTitle;
      const found = books.find((b) => b.id === bookId);
      return found ? localizeBook(found, locale).title : fallbackTitle;
    },
    [books, locale]
  );

  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [
        catalogBooks,
        ratesRes,
        publishedRes,
        mySubs,
        walletRes,
        roleRes,
      ] = await Promise.all([
        BookService.getBooks(),
        MonetizationService.getRates(),
        MonetizationService.getPublishedContents(),
        MonetizationService.getMySubmissions(activeUserId),
        MonetizationService.getWalletSummary(activeUserId),
        MonetizationService.verifyServerRole(activeUserId, activeEmail),
      ]);

      setBooks(catalogBooks);
      setActiveRate(ratesRes.activeRate);
      setApprovedContents(publishedRes.items);
      setMySubmissions(mySubs);
      setCreatorProfile(walletRes.creatorProfile);
      setWallet(walletRes.wallet);
      setTransactions(walletRes.transactions);
      setSettlements(walletRes.settlements);
      setSettlementRequests(walletRes.settlementRequests || []);
      setShabaInput(walletRes.creatorProfile.shabaNumber || '');
      setRoleAuth(roleRes);
    } catch {
      showToast(copy.toasts.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [activeUserId, activeEmail, showToast, copy.toasts.loadError]);

  useEffect(() => {
    loadAllData();
    const draft = MonetizationService.getRecordingRecoveryDraft();
    if (draft && (draft.title || draft.description || draft.audioDataUrl)) {
      setRecoveryDraft(draft);
    }
  }, [loadAllData]);

  // Cleanup audio and recorder timers on unmount
  useEffect(() => {
    return () => {
      if (heartbeatIntervalRef.current) {
        window.clearInterval(heartbeatIntervalRef.current);
      }
      if (recordingTimerRef.current) {
        window.clearInterval(recordingTimerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  // =========================================================================
  // 1. VALIDATED AUDIO PLAYBACK & HEARTBEAT ENGINE
  // =========================================================================

  const sendPlaybackHeartbeat = useCallback(
    async (isCompleted = false, interrupted = false) => {
      if (!activeSessionId || !playingContent || !audioRef.current) return;
      const currentPos = Math.floor(audioRef.current.currentTime || 0);
      const deltaSec = Math.max(0, currentPos - lastPositionRef.current);
      lastPositionRef.current = currentPos;

      try {
        const res = await MonetizationService.sendListeningHeartbeat({
          sessionId: activeSessionId,
          listenerId: activeUserId,
          currentPositionSec: currentPos,
          clientReportedDeltaSec: deltaSec,
          playbackRate: audioRef.current.playbackRate || 1,
          interrupted,
          completed: isCompleted,
        });
        setSessionValidSec(res.session.validatedSeconds);
        if (res.newRewardTransaction) {
          showToast(copy.toasts.listenRewardSaved);
          loadAllData();
        }
      } catch {}
    },
    [activeSessionId, playingContent, activeUserId, showToast, loadAllData, copy.toasts.listenRewardSaved]
  );

  useEffect(() => {
    if (isPlaying && activeSessionId) {
      heartbeatIntervalRef.current = window.setInterval(() => {
        sendPlaybackHeartbeat(false, false);
      }, 5000);
    } else if (heartbeatIntervalRef.current) {
      window.clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }
    return () => {
      if (heartbeatIntervalRef.current) {
        window.clearInterval(heartbeatIntervalRef.current);
      }
    };
  }, [isPlaying, activeSessionId, sendPlaybackHeartbeat]);

  const handleSelectAndPlayContent = async (item: AudioContentSubmission) => {
    if (playingContent?.id === item.id && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
        await sendPlaybackHeartbeat(false, false);
      } else {
        await audioRef.current.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }

    // Switching to a new audio commentary
    if (activeSessionId) {
      await sendPlaybackHeartbeat(false, false);
    }

    setPlayingContent(item);
    setCurrentTimeSec(0);
    setDurationSec(item.durationSeconds);
    setSessionValidSec(0);
    setSessionInterruptions(0);
    lastPositionRef.current = 0;

    try {
      const session = await MonetizationService.startListeningSession({
        listenerId: activeUserId,
        listenerName: activeDisplayName,
        contentId: item.id,
        initialPositionSec: 0,
      });
      setActiveSessionId(session.id);
      setSessionValidSec(session.validatedSeconds || 0);
    } catch {
      showToast(copy.toasts.listenSessionError);
    }

    setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.src = MonetizationService.getAudioStreamUrl(item);
        audioRef.current.load();
        audioRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    }, 80);
  };

  // =========================================================================
  // 2. IN-APP AUDIO RECORDING (WITH PAUSE/RESUME & INTERRUPTION RECOVERY)
  // =========================================================================

  const persistDraftState = useCallback(
    (overrideAudioUrl?: string, overrideDuration?: number) => {
      const normalizedInput = bookTitleInput.trim().toLowerCase();
      const matchedBook = books.find(
        (b) =>
          b.title.trim().toLowerCase() === normalizedInput ||
          localizeBook(b, locale).title.trim().toLowerCase() === normalizedInput
      );
      MonetizationService.saveRecordingRecoveryDraft({
        bookId: matchedBook?.id || 'custom-book',
        bookTitle: bookTitleInput.trim(),
        title: audioTitle,
        description: audioDescription,
        commentaryType,
        durationSeconds: overrideDuration ?? recordedDurationSec,
        audioDataUrl: overrideAudioUrl ?? recordedDataUrl,
        audioMimeType: recordedMimeType,
        savedAt: new Date().toISOString(),
      });
    },
    [
      books,
      locale,
      bookTitleInput,
      audioTitle,
      audioDescription,
      commentaryType,
      recordedDurationSec,
      recordedDataUrl,
      recordedMimeType,
    ]
  );

  const handleRestoreDraft = () => {
    if (!recoveryDraft) return;
    setBookTitleInput(recoveryDraft.bookTitle || '');
    setAudioTitle(recoveryDraft.title || '');
    setAudioDescription(recoveryDraft.description || '');
    setCommentaryType(recoveryDraft.commentaryType || 'analysis');
    if (recoveryDraft.audioDataUrl) {
      setRecordedDataUrl(recoveryDraft.audioDataUrl);
      setRecordedMimeType(recoveryDraft.audioMimeType || 'audio/webm');
    }
    if (recoveryDraft.durationSeconds) {
      recordedDurationRef.current = recoveryDraft.durationSeconds;
      setRecordedDurationSec(recoveryDraft.durationSeconds);
    }
    setRecoveryDraft(null);
    showToast(copy.toasts.draftRestored);
  };

  const handleDiscardDraft = () => {
    MonetizationService.clearRecordingRecoveryDraft();
    setRecoveryDraft(null);
  };

  const startInAppRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordingStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recordedChunksRef.current = [];
      recordedDurationRef.current = 0;
      setRecordedMimeType(mimeType);
      setRecordedDurationSec(0);
      setRecordedDataUrl(undefined);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const finalDuration = recordedDurationRef.current;
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64Url = typeof reader.result === 'string' ? reader.result : undefined;
          setRecordedDataUrl(base64Url);
          persistDraftState(base64Url, finalDuration);
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
        if (recordingStreamRef.current === stream) {
          recordingStreamRef.current = null;
        }
      };

      recorder.start(1000);
      setRecordingState('recording');

      recordingTimerRef.current = window.setInterval(() => {
        setRecordedDurationSec((prev) => {
          const next = prev + 1;
          recordedDurationRef.current = next;
          if (next % 5 === 0) {
            persistDraftState(undefined, next);
          }
          return next;
        });
      }, 1000);
    } catch {
      showToast(copy.toasts.micError);
    }
  };

  const pauseOrResumeRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    if (recorder.state === 'recording' && typeof recorder.pause === 'function') {
      recorder.pause();
      setRecordingState('paused');
      if (recordingTimerRef.current) {
        window.clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      persistDraftState();
    } else if (recorder.state === 'paused' && typeof recorder.resume === 'function') {
      recorder.resume();
      setRecordingState('recording');
      recordingTimerRef.current = window.setInterval(() => {
        setRecordedDurationSec((prev) => {
          const next = prev + 1;
          recordedDurationRef.current = next;
          return next;
        });
      }, 1000);
    }
  };

  const stopInAppRecording = () => {
    if (recordingTimerRef.current) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecordingState('idle');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      showToast(copy.toasts.fileTooLarge);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
      if (!dataUrl) return;
      setRecordedDataUrl(dataUrl);
      setRecordedMimeType(file.type || 'audio/mp3');

      try {
        const tempAudio = new Audio(dataUrl);
        tempAudio.onloadedmetadata = () => {
          if (tempAudio.duration && isFinite(tempAudio.duration)) {
            const secs = Math.max(180, Math.round(tempAudio.duration));
            recordedDurationRef.current = secs;
            setRecordedDurationSec(secs);
            persistDraftState(dataUrl, secs);
          } else {
            recordedDurationRef.current = 300;
            setRecordedDurationSec(300);
          }
        };
        tempAudio.onerror = () => {
          recordedDurationRef.current = 300;
          setRecordedDurationSec(300);
        };
      } catch {
        recordedDurationRef.current = 300;
        setRecordedDurationSec(300);
      }
      showToast(copy.toasts.fileReady(file.name));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitAudioContent = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedBookTitle = bookTitleInput.trim();
    if (trimmedBookTitle.length < 2) {
      showToast(copy.toasts.enterBookTitle);
      return;
    }

    const normalizedBook = trimmedBookTitle.toLowerCase();
    const matchedBook = books.find((b) => {
      const locTitle = localizeBook(b, locale).title.trim().toLowerCase();
      return (
        b.title.trim().toLowerCase() === normalizedBook ||
        b.title.toLowerCase().includes(normalizedBook) ||
        locTitle === normalizedBook ||
        locTitle.includes(normalizedBook)
      );
    });

    if (audioTitle.trim().length < 3) {
      showToast(copy.toasts.enterAudioTitle);
      return;
    }
    if (audioDescription.trim().length < 20) {
      showToast(copy.toasts.enterAudioDesc);
      return;
    }
    if (!hasMeaningfulCommentary) {
      showToast(copy.toasts.confirmOriginal);
      return;
    }

    const finalDuration = recordedDurationSec >= 60 ? recordedDurationSec : 240;

    setIsSubmitting(true);
    try {
      await MonetizationService.submitAudioContent({
        creatorId: activeUserId,
        creatorName: activeDisplayName,
        creatorUsername: activeUsername,
        creatorAvatar: activePhotoURL,
        bookId: matchedBook?.id || `book-custom-${Date.now()}`,
        bookTitle: trimmedBookTitle,
        bookAuthor: matchedBook
          ? localizeBook(matchedBook, locale).authors.join(locale === 'en' ? ', ' : '، ')
          : activeDisplayName,
        bookCoverUrl:
          matchedBook?.coverImageUrl ||
          matchedBook?.coverImage ||
          '/covers/white-nights.jpg',
        title: audioTitle.trim(),
        description: audioDescription.trim(),
        commentaryType,
        isOriginalCommentaryConfirmed: hasMeaningfulCommentary,
        audioUrl: recordedDataUrl || '',
        audioMimeType: recordedMimeType,
        durationSeconds: finalDuration,
      });

      MonetizationService.clearRecordingRecoveryDraft();
      setRecoveryDraft(null);
      setBookTitleInput('');
      setAudioTitle('');
      setAudioDescription('');
      setRecordedDataUrl(undefined);
      setRecordedDurationSec(240);
      showToast(copy.toasts.submittedSuccess);
      await loadAllData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      showToast(msg || copy.toasts.submitError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveShaba = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingShaba(true);
    try {
      const updated = await MonetizationService.updatePayoutShaba(
        activeUserId,
        shabaInput.trim()
      );
      setCreatorProfile(updated);
      showToast(copy.toasts.shabaSaved);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      showToast(msg || copy.toasts.shabaError);
    } finally {
      setIsSavingShaba(false);
    }
  };

  const normalizeDigits = (val: string) =>
    val
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[,،\s]/g, '');

  const handleTopUpWallet = async (amountOverride?: number) => {
    const parsedAmount =
      typeof amountOverride === 'number'
        ? amountOverride
        : Number(normalizeDigits(topUpAmountInput));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1000) {
      showToast(copy.toasts.topUpMinError);
      return;
    }
    setIsToppingUp(true);
    try {
      await MonetizationService.topUpWallet(
        activeUserId,
        Math.round(parsedAmount),
        copy.toasts.topUpDescription
      );
      showToast(copy.toasts.topUpSuccess(formatNum(parsedAmount)));
      await loadAllData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      showToast(msg || copy.toasts.topUpError);
    } finally {
      setIsToppingUp(false);
    }
  };

  const handleSubmitSettlementRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetShaba = (shabaInput || creatorProfile?.shabaNumber || '').trim();
    if (!targetShaba || !targetShaba.toUpperCase().startsWith('IR')) {
      showToast(copy.toasts.shabaRequired);
      return;
    }
    const parsedAmount = Number(normalizeDigits(settlementAmountInput));
    const available = wallet?.availableBalance ?? 0;
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      showToast(copy.toasts.settlementInvalidAmt);
      return;
    }
    if (parsedAmount > available) {
      showToast(copy.toasts.settlementExceeds);
      return;
    }
    setIsSubmittingSettlement(true);
    try {
      await MonetizationService.createSettlementRequest({
        userId: activeUserId,
        userDisplayName: activeDisplayName,
        userUsername: activeUsername,
        shabaNumber: targetShaba,
        amount: Math.round(parsedAmount),
      });
      setSettlementAmountInput('');
      showToast(copy.toasts.settlementSubmitted);
      await loadAllData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      showToast(msg || copy.toasts.settlementError);
    } finally {
      setIsSubmittingSettlement(false);
    }
  };

  const cardCls =
    'bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-5 shadow-[0_8px_28px_-10px_rgba(38,54,74,0.08)] border border-[#E5DFD3] dark:border-[#2F435C]';

  const subtleCls =
    'bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C]';

  const primaryText = 'text-[#26364A] dark:text-[#F5F0E6]';
  const secondaryText = 'text-[#758496] dark:text-[#9FAFC2]';
  const accentText = 'text-[#87672B] dark:text-[#D4BC84]';
  const softBadge =
    'bg-[#C1A46B]/15 dark:bg-[#C1A46B]/20 text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/30';

  const playingBookTitle = playingContent
    ? resolveBookTitle(playingContent.bookId, playingContent.bookTitle)
    : '';
  const playingCreatorName = playingContent
    ? localizeHostName(playingContent.creatorId, playingContent.creatorName, locale)
    : '';

  return (
    <div
      className={
        isWebMode
          ? 'min-h-screen bg-transparent pb-24 lg:pb-14 pt-4 lg:pt-6 px-4 sm:px-6 lg:px-8 max-w-[1320px] mx-auto select-none transition-colors duration-300'
          : 'min-h-screen bg-transparent pb-32 pt-3 sm:pt-6 px-4 sm:px-5 max-w-2xl mx-auto select-none transition-colors duration-300'
      }
      dir={direction}
    >
      {/* Hidden Audio Element for Validated Playback */}
      <audio
        ref={audioRef}
        onTimeUpdate={() => {
          if (audioRef.current) {
            setCurrentTimeSec(Math.floor(audioRef.current.currentTime));
          }
        }}
        onLoadedMetadata={() => {
          if (audioRef.current && audioRef.current.duration && isFinite(audioRef.current.duration)) {
            setDurationSec(
              Math.max(playingContent?.durationSeconds || 0, Math.round(audioRef.current.duration))
            );
          }
        }}
        onWaiting={() => {
          setSessionInterruptions((c) => c + 1);
        }}
        onPause={() => {
          setIsPlaying(false);
        }}
        onEnded={() => {
          setIsPlaying(false);
          sendPlaybackHeartbeat(true, false);
        }}
        className="hidden"
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-[#26364A] dark:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C1A46B]/45">
            <Sparkles className="w-4 h-4 text-[#D4BC84]" />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="flex items-center justify-between pb-4">
        <div className="flex items-center gap-2.5">
          <div>
            <h1 className={`text-xl sm:text-2xl font-black tracking-tight ${primaryText}`}>
              {copy.headerTitle}
            </h1>
            <p className={`text-xs font-medium ${secondaryText}`}>{copy.headerSubtitle}</p>
          </div>
        </div>

        {/* Server-Verified Operator / Admin Links (Strictly RBAC gated) */}
        <div className="flex items-center gap-1.5">
          {roleAuth?.canAccessOperatorReview && (
            <Link
              to="/monetization/operator"
              className={`px-2.5 py-1.5 rounded-[14px] text-[11px] font-bold flex items-center gap-1 transition ${softBadge}`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{copy.operatorReview}</span>
            </Link>
          )}
          {roleAuth?.canAccessAdminMonetization && (
            <Link
              to="/monetization/admin"
              className="px-2.5 py-1.5 rounded-[14px] text-[11px] font-bold flex items-center gap-1 shadow-xs hover:opacity-90 transition bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{copy.adminRates}</span>
            </Link>
          )}
        </div>
      </header>

      {/* Active Rate Summary Banner */}
      {activeRate && (
        <section className="rounded-[24px] p-4 mb-5 border bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] shadow-[0_6px_22px_-8px_rgba(38,54,74,0.08)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-[#C1A46B]/20 text-[#87672B] dark:text-[#D4BC84]">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <span className={`text-[11px] font-bold block ${secondaryText}`}>
                  {copy.activeRateBannerTitle}
                </span>
                <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-black ${primaryText}`}>
                  <span>{copy.perHourUpload(formatNum(activeRate.uploadRewardPerHour))}</span>
                  <span className={accentText}>•</span>
                  <span>{copy.per30MinListen(formatNum(activeRate.listeningRewardPer30Min))}</span>
                </div>
              </div>
            </div>

            <div className={`px-3 py-1 rounded-full text-[11px] font-bold ${subtleCls} ${secondaryText}`}>
              {copy.minAllowedDuration(
                formatNum(Math.round(activeRate.minAudioDurationSeconds / 60))
              )}
            </div>
          </div>

          <p className={`text-[11px] font-medium pt-2 border-t border-[#E5DFD3]/70 dark:border-[#2F435C]/70 ${secondaryText}`}>
            {t('monetization.regionalNote')}
          </p>
        </section>
      )}

      {/* Main 3-Tab Switcher */}
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-[22px] border shadow-2xs mb-5 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]">
        <button
          type="button"
          onClick={() => setActiveSection('listen')}
          className={`h-10 rounded-[16px] text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            activeSection === 'listen'
              ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] shadow-xs'
              : `${secondaryText} hover:opacity-80`
          }`}
        >
          <Headphones className="w-4 h-4" />
          <span>{copy.tabListen}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('create')}
          className={`h-10 rounded-[16px] text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            activeSection === 'create'
              ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] shadow-xs'
              : `${secondaryText} hover:opacity-80`
          }`}
        >
          <Mic className="w-4 h-4" />
          <span>{copy.tabCreate}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('wallet')}
          className={`h-10 rounded-[16px] text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            activeSection === 'wallet'
              ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] shadow-xs'
              : `${secondaryText} hover:opacity-80`
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>{copy.tabWallet}</span>
        </button>
      </div>

      {/* Active Audio Player Dock */}
      {playingContent && (
        <section className="text-[#FAF8F5] rounded-[28px] p-4 shadow-xl border mb-5 space-y-3 animate-in fade-in duration-200 bg-[#26364A] dark:bg-[#1B2735] border-[#C1A46B]/45">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={playingContent.bookCoverUrl || '/covers/white-nights.jpg'}
                alt={playingBookTitle}
                referrerPolicy="no-referrer"
                onError={handleCoverImgError}
                className="w-12 h-16 rounded-xl object-cover border border-white/15 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 animate-pulse shrink-0 text-[#D4BC84]" />
                  <span className="text-[10px] font-bold text-[#D4BC84]">{copy.playerTitle}</span>
                </div>
                <h3 className="text-xs sm:text-sm font-black truncate mt-0.5">
                  {playingContent.title}
                </h3>
                <p className="text-[11px] text-[#D6D0C4] truncate">
                  {copy.playerBookMeta(playingBookTitle, playingCreatorName)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleSelectAndPlayContent(playingContent)}
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-md transition active:scale-95 bg-[#C1A46B] hover:bg-[#D4BC84] text-[#141B24]"
              aria-label={isPlaying ? copy.pauseAria : copy.playAria}
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full transition-all duration-300 bg-[#C1A46B]"
                style={{
                  width: `${Math.min(100, durationSec > 0 ? (currentTimeSec / durationSec) * 100 : 0)}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#D6D0C4]">
              <span>
                {copy.playbackTime(
                  formatDuration(currentTimeSec),
                  formatDuration(playingContent.durationSeconds)
                )}
              </span>
              <span className="font-bold text-[#D4BC84]">
                {copy.validatedServerTime(formatNum(sessionValidSec))}
                {sessionInterruptions > 0 && ` ${copy.interruptions(formatNum(sessionInterruptions))}`}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: LISTEN TO APPROVED BOOK ANALYSES                                   */}
      {/* ========================================================================= */}
      {activeSection === 'listen' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className={`text-sm font-black ${primaryText}`}>{copy.listenSectionTitle}</h2>
              <p className={`text-[11px] ${secondaryText}`}>{copy.listenSectionSubtitle}</p>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${softBadge}`}>
              {copy.publishedCount(formatNum(approvedContents.length))}
            </span>
          </div>

          {isLoading ? (
            <div className={`${cardCls} p-8 text-center`}>
              <p className={`text-xs font-bold ${secondaryText}`}>{copy.loadingListen}</p>
            </div>
          ) : approvedContents.length === 0 ? (
            <div className={`${cardCls} p-8 text-center space-y-2`}>
              <Headphones className={`w-8 h-8 mx-auto opacity-70 ${accentText}`} />
              <p className={`text-sm font-bold ${primaryText}`}>{copy.emptyListen}</p>
            </div>
          ) : (
            <div className={isWebMode ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-4'}>
              {approvedContents.map((item) => {
                const isThisPlaying = playingContent?.id === item.id && isPlaying;
                const displayBookTitle = resolveBookTitle(item.bookId, item.bookTitle);
                const displayCreator = localizeHostName(item.creatorId, item.creatorName, locale);
                return (
                  <article
                    key={item.id}
                    className={`${cardCls} space-y-3.5 transition flex flex-col justify-between hover:border-[#C1A46B]/60`}
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <img
                            src={item.bookCoverUrl || '/covers/white-nights.jpg'}
                            alt={displayBookTitle}
                            referrerPolicy="no-referrer"
                            onError={handleCoverImgError}
                            onClick={() => navigate(webPath(`/book/${item.bookId}`))}
                            className="w-14 h-20 rounded-xl object-cover shadow-sm border shrink-0 cursor-pointer border-[#E5DFD3] dark:border-[#2F435C]"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${softBadge}`}>
                                {commentaryLabels[item.commentaryType] || commentaryLabels.analysis}
                              </span>
                              <span className={`text-[11px] font-bold ${secondaryText}`}>
                                {copy.bookPrefix(displayBookTitle)}
                              </span>
                            </div>

                            <h3 className={`text-sm sm:text-base font-extrabold leading-snug line-clamp-2 ${primaryText}`}>
                              {item.title}
                            </h3>

                            <div className={`flex flex-wrap items-center gap-2 text-[11px] ${secondaryText}`}>
                              <span className={`font-bold ${primaryText}`}>{displayCreator}</span>
                              <span>·</span>
                              <span>{copy.durationLabel(formatDuration(item.durationSeconds))}</span>
                              <span>·</span>
                              <span>
                                {copy.validatedListeningMins(
                                  formatNum(Math.round(item.totalValidatedListeningSeconds / 60))
                                )}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectAndPlayContent(item)}
                          className={`w-11 h-11 rounded-[18px] flex items-center justify-center shrink-0 shadow-sm transition active:scale-95 ${
                            isThisPlaying
                              ? 'bg-[#26364A] text-[#FAF8F5] ring-2 ring-[#C1A46B]'
                              : 'bg-[#C1A46B] hover:bg-[#D4BC84] text-[#141B24]'
                          }`}
                          aria-label={isThisPlaying ? copy.pauseAria : copy.playAnalysisAria}
                        >
                          {isThisPlaying ? (
                            <Pause className="w-5 h-5" />
                          ) : (
                            <Play className="w-5 h-5 fill-current" />
                          )}
                        </button>
                      </div>

                      <p className="text-xs leading-relaxed line-clamp-3 text-[#3A4B5F] dark:text-[#E5DFD3]">
                        {item.description}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] border-[#E5DFD3]/80 dark:border-[#2F435C]/80">
                      <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{copy.verifiedByOperator}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(webPath(`/book/${item.bookId}`))}
                        className={`font-bold hover:underline flex items-center gap-0.5 ${accentText}`}
                      >
                        <span>{copy.viewBook}</span>
                        {isRtl ? (
                          <ChevronLeft className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CREATE & SUBMIT AUDIO CONTENT                                      */}
      {/* ========================================================================= */}
      {activeSection === 'create' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {recoveryDraft && (
            <section className="rounded-[24px] p-4 border flex flex-wrap items-center justify-between gap-3 bg-[#C1A46B]/15 dark:bg-[#C1A46B]/15 border-[#C1A46B]/40">
              <div className="flex items-center gap-2.5">
                <RotateCcw className={`w-5 h-5 shrink-0 ${accentText}`} />
                <div>
                  <h4 className={`text-xs font-black ${primaryText}`}>{copy.recoveryTitle}</h4>
                  <p className={`text-[11px] ${secondaryText}`}>{copy.recoveryDesc}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRestoreDraft}
                  className="px-3 py-1.5 rounded-[14px] text-xs font-bold shadow-xs bg-[#26364A] text-[#FAF8F5] dark:bg-[#C1A46B] dark:text-[#141B24]"
                >
                  {copy.recoveryRestore}
                </button>
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className={`px-2.5 py-1.5 rounded-[14px] text-xs font-bold ${subtleCls} ${secondaryText}`}
                >
                  {copy.recoveryDiscard}
                </button>
              </div>
            </section>
          )}

          <div className={isWebMode ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : 'space-y-5'}>
            {/* Submission Form Card */}
            <form
              onSubmit={handleSubmitAudioContent}
              className={`${cardCls} space-y-4 ${isWebMode ? 'lg:col-span-7' : ''}`}
            >
              <div className="flex items-center justify-between border-b pb-3 border-[#E5DFD3] dark:border-[#2F435C]">
                <div className="flex items-center gap-2">
                  <Mic className={`w-4 h-4 ${accentText}`} />
                  <h2 className={`text-sm font-black ${primaryText}`}>{copy.createCardTitle}</h2>
                </div>
                <span className={`text-[11px] font-bold ${accentText}`}>{copy.operatorQualityTag}</span>
              </div>

              <div className={`p-3.5 rounded-2xl text-xs space-y-1 ${subtleCls}`}>
                <p className={`font-extrabold flex items-center gap-1.5 ${primaryText}`}>
                  <AlertCircle className={`w-4 h-4 shrink-0 ${accentText}`} />
                  <span>{copy.ruleTitle}</span>
                </p>
                <p className={`text-[11px] leading-relaxed ${secondaryText}`}>
                  {copy.ruleDescPre}
                  <strong>{copy.ruleDescStrong}</strong>
                  {copy.ruleDescPost}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className={`text-xs font-bold block ${primaryText}`}>{copy.step1BookLabel}</label>
                <input
                  type="text"
                  value={bookTitleInput}
                  onChange={(e) => setBookTitleInput(e.target.value)}
                  placeholder={copy.step1BookPlaceholder}
                  className={`w-full h-11 px-3.5 rounded-[18px] text-xs font-bold focus:outline-none focus:border-[#C1A46B] placeholder:text-[#758496] ${subtleCls} ${primaryText}`}
                />
              </div>

              <div className="space-y-1.5">
                <label className={`text-xs font-bold block ${primaryText}`}>{copy.step2TypeLabel}</label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(commentaryLabels) as AudioCommentaryType[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCommentaryType(cat)}
                      className={`p-2.5 rounded-[16px] text-xs font-bold border text-start transition ${
                        commentaryType === cat
                          ? 'bg-[#C1A46B]/15 dark:bg-[#C1A46B]/20 border-[#C1A46B] text-[#87672B] dark:text-[#D4BC84]'
                          : `${subtleCls} ${secondaryText}`
                      }`}
                    >
                      {commentaryLabels[cat]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={`text-xs font-bold block ${primaryText}`}>{copy.step3TitleLabel}</label>
                <input
                  type="text"
                  value={audioTitle}
                  onChange={(e) => setAudioTitle(e.target.value)}
                  placeholder={copy.step3TitlePlaceholder}
                  className={`w-full h-11 px-3.5 rounded-[18px] text-xs focus:outline-none focus:border-[#C1A46B] placeholder:text-[#758496] ${subtleCls} ${primaryText}`}
                />
              </div>

              <div className="space-y-1.5">
                <label className={`text-xs font-bold block ${primaryText}`}>{copy.step4DescLabel}</label>
                <textarea
                  rows={3}
                  value={audioDescription}
                  onChange={(e) => setAudioDescription(e.target.value)}
                  placeholder={copy.step4DescPlaceholder}
                  className={`w-full p-3.5 rounded-[18px] text-xs leading-relaxed focus:outline-none focus:border-[#C1A46B] placeholder:text-[#758496] ${subtleCls} ${primaryText}`}
                />
              </div>

              <div className="space-y-2.5 pt-1">
                <label className={`text-xs font-bold block ${primaryText}`}>{copy.step5AudioLabel}</label>

                <div className={`p-4 rounded-[22px] space-y-3 ${subtleCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                          recordingState === 'recording'
                            ? 'bg-rose-500 text-white animate-pulse'
                            : 'bg-[#C1A46B]/20 text-[#87672B] dark:text-[#D4BC84]'
                        }`}
                      >
                        <Mic className="w-5 h-5" />
                      </div>
                      <div>
                        <span className={`text-xs font-black block ${primaryText}`}>
                          {recordingState === 'recording'
                            ? copy.recStateRecording
                            : recordingState === 'paused'
                            ? copy.recStatePaused
                            : recordedDataUrl
                            ? copy.recStateReady
                            : copy.recStateIdle}
                        </span>
                        <span className={`text-[11px] ${secondaryText}`}>
                          {copy.recDurationLine(
                            formatDuration(recordedDurationSec),
                            formatNum(Math.round((activeRate?.minAudioDurationSeconds || 180) / 60))
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {recordingState === 'idle' ? (
                        <button
                          type="button"
                          onClick={startInAppRecording}
                          className="px-3.5 py-2 rounded-[16px] text-xs font-bold flex items-center gap-1.5 shadow-xs active:scale-95 transition bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          <span>{copy.recStart}</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={pauseOrResumeRecording}
                            className={`px-3 py-2 rounded-[16px] text-xs font-bold flex items-center gap-1 ${softBadge}`}
                          >
                            {recordingState === 'recording' ? (
                              <>
                                <Pause className="w-3.5 h-3.5" />
                                <span>{copy.recPause}</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                <span>{copy.recResume}</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={stopInAppRecording}
                            className="px-3 py-2 rounded-[16px] bg-rose-600 text-white text-xs font-bold flex items-center gap-1"
                          >
                            <Square className="w-3.5 h-3.5 fill-current" />
                            <span>{copy.recStop}</span>
                          </button>
                        </>
                      )}

                      <label className="px-3 py-2 rounded-[16px] border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] hover:border-[#C1A46B]">
                        <Upload className={`w-3.5 h-3.5 ${accentText}`} />
                        <span>{copy.uploadFile}</span>
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="pt-2 border-t text-[11px] border-[#E5DFD3] dark:border-[#2F435C]">
                    <p className={secondaryText}>{copy.audioDurationMaxNotice}</p>
                  </div>

                  {recordedDataUrl && (
                    <div className="pt-2">
                      <audio controls src={recordedDataUrl} className="w-full h-9" />
                    </div>
                  )}
                </div>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={hasMeaningfulCommentary}
                  onChange={(e) => setHasMeaningfulCommentary(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded accent-[#87672B] dark:accent-[#C1A46B]"
                />
                <span className={`text-xs leading-relaxed font-medium ${primaryText}`}>
                  {copy.confirmPrefix}
                  <strong>{copy.confirmStrong}</strong>
                  {copy.confirmSuffix}
                </span>
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-12 rounded-[18px] text-xs font-black shadow-md flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
              >
                <FileAudio className="w-4 h-4" />
                <span>{isSubmitting ? copy.submitLoading : copy.submitBtn}</span>
              </button>
            </form>

            {/* Creator's Submitted Content List */}
            <section className={`${cardCls} space-y-3 ${isWebMode ? 'lg:col-span-5' : ''}`}>
              <h3 className={`text-xs font-black uppercase tracking-wider ${primaryText}`}>
                {copy.mySubmissionsTitle(formatNum(mySubmissions.length))}
              </h3>

              {mySubmissions.length === 0 ? (
                <p className={`text-xs py-6 text-center ${secondaryText}`}>{copy.mySubmissionsEmpty}</p>
              ) : (
                <div className="space-y-2.5">
                  {mySubmissions.map((sub) => {
                    const statusBadge =
                      sub.status === 'approved'
                        ? {
                            label: copy.statusApproved,
                            cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300',
                          }
                        : sub.status === 'pending_review'
                        ? {
                            label: copy.statusPending,
                            cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300',
                          }
                        : sub.status === 'correction_requested'
                        ? {
                            label: copy.statusCorrection,
                            cls: 'bg-[#FAF6EE] text-[#87672B] border-[#C1A46B]/50 dark:bg-[#26364A] dark:text-[#D4BC84] dark:border-[#C1A46B]/40',
                          }
                        : {
                            label: copy.statusRejected,
                            cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300',
                          };
                    const subBookTitle = resolveBookTitle(sub.bookId, sub.bookTitle);

                    return (
                      <div key={sub.id} className={`p-3.5 rounded-2xl space-y-2 ${subtleCls}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className={`text-xs font-extrabold ${primaryText}`}>{sub.title}</h4>
                            <p className={`text-[11px] ${secondaryText}`}>
                              {copy.bookPrefix(subBookTitle)} · {copy.durationLabel(formatDuration(sub.durationSeconds))}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${statusBadge.cls}`}
                          >
                            {statusBadge.label}
                          </span>
                        </div>

                        {sub.reviewNotes && (
                          <p className="text-[11px] p-2.5 rounded-xl border bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#3A4B5F] dark:text-[#E5DFD3]">
                            <strong>{copy.operatorNoteLabel}</strong> {sub.reviewNotes}
                          </p>
                        )}

                        {sub.status === 'approved' && (
                          <div className={`flex flex-wrap items-center gap-3 text-[11px] font-bold ${accentText}`}>
                            <span>{copy.uploadRewardLabel(formatNum(sub.uploadRewardAmount))}</span>
                            <span>·</span>
                            <span>{copy.listeningRewardLabel(formatNum(sub.listeningRewardTotal))}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: CREATOR WALLET & MONTHLY SETTLEMENTS                               */}
      {/* ========================================================================= */}
      {activeSection === 'wallet' && wallet && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <section className={isWebMode ? 'grid grid-cols-2 lg:grid-cols-4 gap-3.5' : 'grid grid-cols-2 gap-3'}>
            <div className="text-[#FAF8F5] rounded-[26px] p-4 shadow-md border space-y-1 bg-[#26364A] dark:bg-[#1B2735] border-[#C1A46B]/40">
              <span className="text-[11px] text-[#D6D0C4] font-bold block">
                {copy.walletAvailableTitle}
              </span>
              <span className="text-lg sm:text-xl font-black block tabular-nums text-[#D4BC84]">
                {formatNum(wallet.availableBalance)} <small className="text-xs">{copy.currencyToman}</small>
              </span>
              <span className="text-[10px] text-[#D6D0C4] block">{copy.walletAvailableHint}</span>
            </div>

            <div className={`${cardCls} rounded-[26px] p-4 space-y-1`}>
              <span className={`text-[11px] font-bold block ${secondaryText}`}>
                {copy.walletPendingTitle}
              </span>
              <span className="text-lg sm:text-xl font-black text-amber-600 dark:text-amber-400 block tabular-nums">
                {formatNum(wallet.pendingRoomEarnings ?? 0)}{' '}
                <small className="text-xs">{copy.currencyToman}</small>
              </span>
              <span className={`text-[10px] block ${secondaryText}`}>{copy.walletPendingHint}</span>
            </div>

            <div className={`${cardCls} rounded-[26px] p-4 space-y-1`}>
              <span className={`text-[11px] font-bold block ${secondaryText}`}>
                {copy.walletReservedTitle}
              </span>
              <span className={`text-base font-black block tabular-nums ${primaryText}`}>
                {formatNum(wallet.reservedForSettlement ?? 0)}{' '}
                <small className="text-xs">{copy.currencyToman}</small>
              </span>
              <span className={`text-[10px] block ${secondaryText}`}>{copy.walletReservedHint}</span>
            </div>

            <div className={`${cardCls} rounded-[26px] p-4 space-y-1`}>
              <span className={`text-[11px] font-bold block ${secondaryText}`}>
                {copy.walletSettledTitle}
              </span>
              <span className="text-base font-black text-emerald-600 dark:text-emerald-400 block tabular-nums">
                {formatNum(wallet.totalSettledPaid)}{' '}
                <small className="text-xs">{copy.currencyToman}</small>
              </span>
              <span className={`text-[10px] block ${secondaryText}`}>{copy.walletSettledHint}</span>
            </div>
          </section>

          <div className="px-4 py-2.5 rounded-2xl border border-[#C1A46B]/30 bg-[#F2EEE5]/70 dark:bg-[#1B2735] text-[11px] font-medium flex items-center gap-2 text-[#4B627F] dark:text-[#9FAFC2]">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#87672B] dark:text-[#D4BC84]" />
            <span>{t('monetization.regionalNote')}</span>
          </div>

          <div className={isWebMode ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : 'space-y-5'}>
            <div className={isWebMode ? 'lg:col-span-5 space-y-5' : 'space-y-5'}>
              {/* Wallet Top-Up Card */}
              <section className={`${cardCls} space-y-3`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Plus className={`w-4 h-4 ${accentText}`} />
                    <h3 className={`text-xs font-black ${primaryText}`}>{copy.topUpTitle}</h3>
                  </div>
                  <span className={`text-[10px] font-bold ${secondaryText}`}>{copy.topUpHint}</span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {[50000, 100000, 200000, 500000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={isToppingUp}
                      onClick={() => handleTopUpWallet(preset)}
                      className={`h-9 rounded-xl text-[11px] font-bold border transition active:scale-95 tabular-nums ${subtleCls} ${primaryText} hover:border-[#C1A46B]`}
                    >
                      +{formatNum(preset)}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={topUpAmountInput}
                    onChange={(e) => setTopUpAmountInput(e.target.value)}
                    placeholder="100000"
                    className={`flex-1 h-10 px-3.5 rounded-[16px] text-xs font-mono focus:outline-none focus:border-[#C1A46B] placeholder:text-[#758496] ${subtleCls} ${primaryText}`}
                  />
                  <button
                    type="button"
                    disabled={isToppingUp}
                    onClick={() => handleTopUpWallet()}
                    className="h-10 px-4 rounded-[16px] text-xs font-bold shrink-0 transition active:scale-95 bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-50"
                  >
                    {isToppingUp ? copy.topUpLoading : copy.topUpBtn}
                  </button>
                </div>
              </section>

              {/* SHABA Payout Settings */}
              <form onSubmit={handleSaveShaba} className={`${cardCls} space-y-3`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className={`w-4 h-4 ${accentText}`} />
                    <h3 className={`text-xs font-black ${primaryText}`}>{copy.shabaTitle}</h3>
                  </div>
                  {creatorProfile?.isEligible && (
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                      {copy.shabaEligible}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={shabaInput}
                    onChange={(e) => setShabaInput(e.target.value)}
                    placeholder="IR00 0000 0000 0000 0000 0000 00"
                    className={`flex-1 h-10 px-3.5 rounded-[16px] text-xs font-mono focus:outline-none focus:border-[#C1A46B] placeholder:text-[#758496] ${subtleCls} ${primaryText}`}
                  />
                  <button
                    type="submit"
                    disabled={isSavingShaba}
                    className="h-10 px-4 rounded-[16px] text-xs font-bold shrink-0 transition active:scale-95 bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
                  >
                    {copy.shabaSaveBtn}
                  </button>
                </div>
              </form>

              {/* Host Settlement Request Form */}
              <form onSubmit={handleSubmitSettlementRequest} className={`${cardCls} space-y-3`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className={`w-4 h-4 ${accentText}`} />
                    <h3 className={`text-xs font-black ${primaryText}`}>{copy.settlementTitle}</h3>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    {copy.settlementZeroFee}
                  </span>
                </div>

                <p className={`text-[11px] leading-relaxed ${secondaryText}`}>
                  {copy.settlementDesc(formatNum(wallet.availableBalance))}
                </p>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={settlementAmountInput}
                    onChange={(e) => setSettlementAmountInput(e.target.value)}
                    placeholder={String(wallet.availableBalance || 50000)}
                    className={`flex-1 h-10 px-3.5 rounded-[16px] text-xs font-mono focus:outline-none focus:border-[#C1A46B] placeholder:text-[#758496] ${subtleCls} ${primaryText}`}
                  />
                  <button
                    type="button"
                    disabled={wallet.availableBalance <= 0}
                    onClick={() => setSettlementAmountInput(String(wallet.availableBalance))}
                    className={`h-10 px-3 rounded-[16px] text-[11px] font-bold shrink-0 transition ${subtleCls} ${primaryText} disabled:opacity-40`}
                  >
                    {copy.settlementAllBtn}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingSettlement || wallet.availableBalance <= 0}
                    className="h-10 px-4 rounded-[16px] text-xs font-bold shrink-0 transition active:scale-95 bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] disabled:opacity-50"
                  >
                    {isSubmittingSettlement ? copy.settlementLoading : copy.settlementSubmitBtn}
                  </button>
                </div>

                {settlementRequests.length > 0 && (
                  <div className="pt-2 space-y-2 border-t border-[#E5DFD3] dark:border-[#2F435C]">
                    <div className={`text-[11px] font-bold ${secondaryText}`}>
                      {copy.mySettlementRequests(formatNum(settlementRequests.length))}
                    </div>
                    {settlementRequests.map((req) => (
                      <div key={req.id} className={`p-3 rounded-2xl space-y-1 ${subtleCls}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-black tabular-nums ${primaryText}`}>
                            {formatNum(req.amount)} {copy.currencyToman}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              req.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : req.status === 'approved'
                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                  : req.status === 'rejected'
                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {req.status === 'paid'
                              ? copy.payoutPaid
                              : req.status === 'approved'
                                ? copy.payoutApproved
                                : req.status === 'rejected'
                                  ? copy.payoutRejected
                                  : copy.payoutPending}
                          </span>
                        </div>
                        <div className={`text-[10px] font-mono truncate ${secondaryText}`} dir="ltr">
                          {req.shabaNumber}
                        </div>
                        {req.payoutReference && (
                          <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-mono">
                            {copy.bankRefLabel(req.payoutReference)}
                          </div>
                        )}
                        {req.reviewNotes && (
                          <div className={`text-[10px] ${secondaryText}`}>
                            {copy.adminNoteLabel(req.reviewNotes)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </form>

              {/* Monthly Settlements History */}
              <section className={`${cardCls} space-y-3`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TrendingUp className={`w-4 h-4 ${accentText}`} />
                    <h3 className={`text-xs font-black ${primaryText}`}>{copy.monthlyTitle}</h3>
                  </div>
                  <span className={`text-[11px] font-bold ${secondaryText}`}>
                    {copy.monthlyPeriods(formatNum(settlements.length))}
                  </span>
                </div>

                {settlements.length === 0 ? (
                  <p className={`text-xs py-3 text-center ${secondaryText}`}>{copy.monthlyEmpty}</p>
                ) : (
                  <div className="space-y-2.5">
                    {settlements.map((st) => (
                      <div key={st.id} className={`p-3.5 rounded-2xl flex items-center justify-between gap-3 ${subtleCls}`}>
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-black ${primaryText}`}>
                              {copy.monthlyPeriodLabel(st.periodYearMonth)}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                st.payoutStatus === 'paid'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}
                            >
                              {st.payoutStatus === 'paid' ? copy.payoutPaid : copy.monthlyPending}
                            </span>
                          </div>
                          <p className={`text-[11px] ${secondaryText}`}>
                            {copy.monthlyBreakdown(
                              formatNum(st.uploadEarnings),
                              formatNum(st.listeningEarnings)
                            )}
                          </p>
                        </div>
                        <div className="text-end">
                          <span className={`text-sm font-black block ${accentText}`}>
                            {formatNum(st.totalConfirmedAmount)} {copy.currencyToman}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Auditable Financial Transaction History */}
            <section className={`${cardCls} space-y-3 ${isWebMode ? 'lg:col-span-7' : ''}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className={`w-4 h-4 ${accentText}`} />
                  <h3 className={`text-xs font-black ${primaryText}`}>{copy.txTitle}</h3>
                </div>
                <span className={`text-[11px] font-bold ${secondaryText}`}>
                  {copy.txCount(formatNum(transactions.length))}
                </span>
              </div>

              {transactions.length === 0 ? (
                <p className={`text-xs py-6 text-center ${secondaryText}`}>{copy.txEmpty}</p>
              ) : (
                <div className="space-y-2">
                  {transactions.map((tx) => {
                    const txTypeLabel = copy.txTypes[tx.type] || copy.txTypes.monthly_settlement;
                    return (
                      <div key={tx.id} className={`p-3 rounded-2xl flex items-center justify-between gap-3 ${subtleCls}`}>
                        <div className="min-w-0 space-y-0.5">
                          <span className={`text-xs font-bold block truncate ${primaryText}`}>
                            {tx.description}
                          </span>
                          <span className={`text-[10px] block ${secondaryText}`}>
                            {txTypeLabel} · {formatDate(tx.createdAt)}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-black shrink-0 tabular-nums ${
                            tx.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {tx.amount >= 0 ? '+' : ''}
                          {formatNum(tx.amount)} {copy.currencyToman}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Create Room Modal */}
      <CreateRoomModal
        isOpen={isCreateRoomOpen}
        onClose={() => setIsCreateRoomOpen(false)}
        onCreateRoom={(newRoom) => {
          const created = RoomService.createRoom({
            ...newRoom,
            creatorId: activeUserId,
            hostUser: {
              id: activeUserId,
              displayName: activeDisplayName,
              username: activeUsername,
              photoURL: activePhotoURL,
            },
          });
          setIsCreateRoomOpen(false);
          if (created.status === 'live') {
            navigate(webPath(`/room/${created.id}`));
          } else {
            showToast(copy.toasts.roomCreated);
          }
        }}
      />
    </div>
  );
};

/**
 * KetabGap - Interactive Onboarding Experience
 * Guides first-time readers through profile personalization and topic discovery.
 * Supports skip at any step so user is never blocked.
 */

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Check,
  User as UserIcon,
  MapPin,
  ArrowLeft,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import { MOCK_TOPICS } from '../../services/mock/mockFeedData';
import { TopicService } from '../../services/topic.service';
import { handleAvatarImgError } from '../../types';
import { resolvePredefinedAvatar, sanitizeAvatarSelection } from '../../core/config/avatars';
import { AvatarPickerGrid } from '../profile/AvatarPickerGrid';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeTopic } from '../../core/i18n/localizedCatalog';

export interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onClose,
  onComplete,
}) => {
  const { user, completeOnboarding } = useAuth();
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;
  const NextArrow = isRtl ? ArrowLeft : ArrowRight;

  const copy =
    locale === 'en'
      ? {
          defaultCity: 'London',
          defaultBio: 'Interested in world literature and philosophical criticism',
          defaultReader: 'LibRoom Reader',
          stepOf: (s: string, total: string) => `Step ${s} of ${total}`,
          skipBtn: 'Complete Later (Skip)',
          welcomeTitle: 'Welcome to LibRoom!',
          welcomeDesc: 'This is how your reader card will appear across live audio stages and book clubs.',
          displayNameLabel: 'Display Name',
          displayNamePlaceholder: 'e.g. Sara Ahmadi',
          usernameLabel: 'Username',
          cityLabel: 'City (Optional)',
          cityPlaceholder: 'London, New York, ...',
          bioLabel: 'About Me (Short Bio)',
          bioPlaceholder: 'A few words about your reading taste or favorite authors...',
          nextStep1: 'Next: Choose Reading Interests',
          topicsTitle: 'Your Favorite Reading Topics',
          topicsDesc: 'Pick genres you enjoy so relevant live salons and books appear first in your feed.',
          roomsUnit: (n: string) => `${n} salons`,
          prevBtn: 'Previous',
          nextStep2: 'Continue & Personalize Feed',
          readyTitle: 'Your Personalized Feed is Ready!',
          readyDesc: 'Live audio rooms, scheduled salons, and notable books will now prioritize your chosen genres.',
          avatarAlt: 'Profile Avatar',
          defaultUserTitle: 'LibRoom Member',
          selectedTopicsLabel: 'Selected topics:',
          topicsCount: (n: string) => `${n} topics`,
          finishBtn: 'Enter LibRoom & Start Listening',
        }
      : locale === 'ar'
        ? {
            defaultCity: 'الرياض',
            defaultBio: 'مهتم بالأدب العالمي والنقد الفلسفي',
            defaultReader: 'قارئ لايبروم',
            stepOf: (s: string, total: string) => `الخطوة ${s} من ${total}`,
            skipBtn: 'إكمال لاحقاً (تخطي)',
            welcomeTitle: 'أهلاً بك في لايبروم!',
            welcomeDesc: 'ستظهر هويتك التعريفية بهذا الشكل للقرّاء الآخرين على المنصة الصوتية.',
            displayNameLabel: 'اسم العرض',
            displayNamePlaceholder: 'مثال: سارة أحمدي',
            usernameLabel: 'اسم المستخدم',
            cityLabel: 'المدينة (اختياري)',
            cityPlaceholder: 'الرياض، القاهرة، دبي...',
            bioLabel: 'نبذة عني',
            bioPlaceholder: 'بضع كلمات عن ذائقتك في القراءة أو كتّابك المفضلين...',
            nextStep1: 'التالي: اختيار مجالات القراءة',
            topicsTitle: 'مجالات القراءة المفضلة لديك',
            topicsDesc: 'اختر المواضيع التي تحبها لتصلك الجلسات الصوتية والكتب المناسبة في صفحتك.',
            roomsUnit: (n: string) => `${n} جلسات`,
            prevBtn: 'السابق',
            nextStep2: 'متابعة وتخصيص الصفحة',
            readyTitle: 'صفحتك المخصصة جاهزة الآن!',
            readyDesc: 'ستُرتب الجلسات المباشرة والمجدولة والكتب المميزة بناءً على اهتماماتك.',
            avatarAlt: 'صورة الملف الشخصي',
            defaultUserTitle: 'عضو لايبروم',
            selectedTopicsLabel: 'المواضيع المختارة:',
            topicsCount: (n: string) => `${n} مواضيع`,
            finishBtn: 'الدخول إلى لايبروم وبدء الاستماع',
          }
        : {
            defaultCity: 'تهران',
            defaultBio: 'علاقه‌مند به ادبیات و نقد فلسفی',
            defaultReader: 'خواننده لایبروم',
            stepOf: (s: string, total: string) => `گام ${s} از ${total}`,
            skipBtn: 'تکمیل بعداً (رد شدن)',
            welcomeTitle: 'به لایبروم خوش آمدید!',
            welcomeDesc: 'نمای کاربری شما در تریبون‌ها و اتاق‌های هم‌خوانی به این شکل به دیگران معرفی می‌شود.',
            displayNameLabel: 'نام نمایشی',
            displayNamePlaceholder: 'مثال: سارا احمدی',
            usernameLabel: 'شناسه کاربری',
            cityLabel: 'شهر (اختیاری)',
            cityPlaceholder: 'تهران، شیراز، ...',
            bioLabel: 'درباره من (بیوگرافی کوتاه)',
            bioPlaceholder: 'چند کلمه درباره سلیقه مطالعاتی یا نویسندگان محبوبتان...',
            nextStep1: 'گام بعدی: انتخاب موضوعات مورد علاقه',
            topicsTitle: 'حوزه‌های مطالعاتی محبوب شما',
            topicsDesc: 'موضوعاتی را انتخاب کنید تا اتاق‌های هم‌نشینی و کتاب‌های مرتبط در فید اصلی به شما پیشنهاد شوند.',
            roomsUnit: (n: string) => `${n} هم‌نشینی`,
            prevBtn: 'قبلی',
            nextStep2: 'ادامه و شخصی‌سازی فید',
            readyTitle: 'فید اختصاصی شما آماده است!',
            readyDesc: 'از این پس هم‌نشینی‌های زنده، روم‌های صوتی زمان‌بندی‌شده و کتاب‌های شاخص بر پایه علایق شما اولویت‌بندی خواهند شد.',
            avatarAlt: 'عکس پروفایل',
            defaultUserTitle: 'کاربر لایبروم',
            selectedTopicsLabel: 'موضوعات برگزیده:',
            topicsCount: (n: string) => `${n} موضوع`,
            finishBtn: 'ورود به لایبروم و شروع هم‌نشینی',
          };

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form State
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [photoURL, setPhotoURL] = useState<string>(() =>
    resolvePredefinedAvatar(user?.photoURL, user?.id)
  );
  const [city, setCity] = useState(user?.city || copy.defaultCity);
  const [bio, setBio] = useState(user?.bio || copy.defaultBio);
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>(user?.readingInterests || ['philosophy', 'novels']);

  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !user) return;
    setDisplayName(user.displayName || '');
    setUsername(user.username || '');
    setPhotoURL(resolvePredefinedAvatar(user.photoURL, user.id));
    setCity(user.city || copy.defaultCity);
    setBio(user.bio || copy.defaultBio);
    setSelectedTopicIds(user.readingInterests?.length ? user.readingInterests : ['philosophy', 'novels']);
  }, [isOpen, user, copy.defaultCity, copy.defaultBio]);

  if (!isOpen) return null;

  const toggleTopic = (topicId: string) => {
    setSelectedTopicIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

  const handleFinish = async () => {
    setIsLoading(true);
    try {
      // Follow chosen topics in TopicService
      for (const topicId of selectedTopicIds) {
        TopicService.followTopic(topicId).catch(() => {});
      }

      const selectedAvatar = sanitizeAvatarSelection(photoURL, user?.id);

      await completeOnboarding({
        displayName: displayName.trim() || copy.defaultReader,
        username: username.trim() || `user_${Date.now().toString().slice(-5)}`,
        photoURL: selectedAvatar,
        city: city.trim(),
        bio: bio.trim(),
        readingInterests: selectedTopicIds,
      });

      onComplete?.();
      onClose();
    } catch {
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkip = async () => {
    await handleFinish();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#141B24]/65 backdrop-blur-md animate-in fade-in duration-200"
      dir={direction}
    >
      <div
        className="w-full max-w-lg bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[32px] p-6 shadow-2xl border border-[#E5DFD3] dark:border-[#2F435C] max-h-[92vh] overflow-y-auto space-y-6 animate-in zoom-in-95 duration-200"
        role="dialog"
      >
        {/* Step Indicator & Skip Button */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-2 rounded-full transition-all duration-300 ${
                  s === step
                    ? 'w-8 bg-[#C1A46B]'
                    : s < step
                    ? 'w-4 bg-[#26364A] dark:bg-[#F5F0E6]'
                    : 'w-2 bg-[#E5DFD3] dark:bg-[#2F435C]'
                }`}
              />
            ))}
            <span className="text-[11px] font-bold text-[#758496] dark:text-[#9EAAB8] ms-2">
              {copy.stepOf(formatNumber(step), formatNumber(3))}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="text-xs font-bold text-[#758496] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition px-2.5 py-1 rounded-xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C]"
          >
            {copy.skipBtn}
          </button>
        </div>

        {/* STEP 1: WELCOME & PROFILE BASICS */}
        {step === 1 && (
          <div className="space-y-5 animate-in fade-in duration-200">
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#26364A] dark:bg-[#C1A46B] text-[#D4BC84] dark:text-[#141B24] border border-[#C1A46B]/40 flex items-center justify-center shadow-md">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-black text-[#26364A] dark:text-[#F5F0E6]">
                {copy.welcomeTitle}
              </h2>
              <p className="text-xs text-[#758496] dark:text-[#9EAAB8] max-w-sm mx-auto">
                {copy.welcomeDesc}
              </p>
            </div>

            {/* 16 Predefined Circular Avatars Grid */}
            <AvatarPickerGrid
              selectedUrl={photoURL}
              onSelect={(url) => setPhotoURL(url)}
              seedId={user?.id}
            />

            {/* Form Fields */}
            <div className="space-y-3 pt-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                  {copy.displayNameLabel}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={copy.displayNamePlaceholder}
                    className="w-full h-11 px-3 ps-10 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                  />
                  <UserIcon className="w-4 h-4 text-[#758496] absolute top-3.5 start-3" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                    {copy.usernameLabel}
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="sara_ahmadi"
                    dir="ltr"
                    className="w-full h-11 px-3 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                    {copy.cityLabel}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder={copy.cityPlaceholder}
                      className="w-full h-11 px-3 ps-9 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                    />
                    <MapPin className="w-3.5 h-3.5 text-[#758496] absolute top-3.5 start-3" />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                  {copy.bioLabel}
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={copy.bioPlaceholder}
                  className="w-full p-3 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs resize-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full h-12 rounded-2xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-black shadow-md flex items-center justify-center gap-2 transition active:scale-[0.98]"
            >
              <span>{copy.nextStep1}</span>
              <NextArrow className="w-4 h-4 text-[#D4BC84] dark:text-[#141B24]" />
            </button>
          </div>
        )}

        {/* STEP 2: TOPIC DISCOVERY & FAVORITE TOPICS */}
        {step === 2 && (
          <div className="space-y-5 animate-in fade-in duration-200">
            <div className="text-center space-y-1">
              <h2 className="text-xl font-black text-[#26364A] dark:text-[#F5F0E6]">
                {copy.topicsTitle}
              </h2>
              <p className="text-xs text-[#758496] dark:text-[#9EAAB8]">
                {copy.topicsDesc}
              </p>
            </div>

            {/* Topics Grid */}
            <div className="grid grid-cols-2 gap-2.5 max-h-64 overflow-y-auto p-1">
              {MOCK_TOPICS.map((topic) => {
                const isSelected = selectedTopicIds.includes(topic.id);
                const localizedTopic = localizeTopic(topic, locale);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => toggleTopic(topic.id)}
                    className={`p-3 rounded-2xl border text-start transition-all flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#FAF6EE] dark:bg-[#26364A] border-[#C1A46B] ring-2 ring-[#C1A46B]/20'
                        : 'bg-[#F2EEE5] dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/50'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                        {localizedTopic.name}
                      </span>
                      <span className="text-[10px] text-[#758496] dark:text-[#9EAAB8]">
                        {copy.roomsUnit(formatNumber(topic.roomCount || 0))}
                      </span>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? 'bg-[#C1A46B] border-[#C1A46B] text-[#141B24]'
                          : 'border-[#E5DFD3] dark:border-[#2F435C]'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="h-12 px-4 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-bold transition flex items-center justify-center gap-1.5"
              >
                <BackArrow className="w-4 h-4" />
                <span>{copy.prevBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex-1 h-12 rounded-2xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-black shadow-md flex items-center justify-center gap-2 transition active:scale-[0.98]"
              >
                <span>{copy.nextStep2}</span>
                <NextArrow className="w-4 h-4 text-[#D4BC84] dark:text-[#141B24]" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: READY & FINAL TOUCHES */}
        {step === 3 && (
          <div className="space-y-5 animate-in fade-in duration-200 text-center">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] flex items-center justify-center ring-4 ring-[#C1A46B]/20 shadow-md">
              <BookOpen className="w-8 h-8 stroke-[2.2]" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-black text-[#26364A] dark:text-[#F5F0E6]">
                {copy.readyTitle}
              </h2>
              <p className="text-xs text-[#758496] dark:text-[#9EAAB8] leading-relaxed max-w-sm mx-auto">
                {copy.readyDesc}
              </p>
            </div>

            {/* Overview Card */}
            <div className="p-4 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] space-y-2 text-start">
              <div className="flex items-center gap-3">
                <img
                  src={sanitizeAvatarSelection(photoURL, user?.id)}
                  alt={copy.avatarAlt}
                  className="w-12 h-12 rounded-full object-contain ring-2 ring-[#C1A46B]/50"
                  onError={handleAvatarImgError}
                />
                <div>
                  <h3 className="text-sm font-extrabold text-[#26364A] dark:text-[#F5F0E6]">
                    {displayName || copy.defaultUserTitle}
                  </h3>
                  <p className="text-xs font-mono text-[#758496] dark:text-[#9EAAB8]" dir="ltr">
                    @{username || 'reader'}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-between text-xs">
                <span className="text-[#758496] dark:text-[#9EAAB8]">{copy.selectedTopicsLabel}</span>
                <span className="font-bold text-[#87672B] dark:text-[#D4BC84]">
                  {copy.topicsCount(formatNumber(selectedTopicIds.length))}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleFinish}
              disabled={isLoading}
              className="w-full h-12 rounded-2xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-black shadow-lg flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-[#D4BC84] dark:text-[#141B24]" />
              <span>{copy.finishBtn}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

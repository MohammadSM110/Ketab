/**
 * KetabGap - Edit Profile Modal
 * Allows users to update their public avatar, display name, handle, bio, and reading interests.
 */

import React, { useState, useEffect } from 'react';
import { X, User as UserIcon, Loader2 } from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import { MOCK_TOPICS } from '../../services/mock/mockFeedData';
import { resolvePredefinedAvatar, sanitizeAvatarSelection } from '../../core/config/avatars';
import { AvatarPickerGrid } from './AvatarPickerGrid';
import { BottomSheet } from '../common/BottomSheet';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeTopic } from '../../core/i18n/localizedCatalog';

export interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user, updateProfile } = useAuth();
  const { locale, direction } = useI18n();

  const copy =
    locale === 'en'
      ? {
          nameRequired: 'Please enter your display name.',
          updatedOk: 'Your profile has been updated.',
          saveError: 'Failed to save profile changes.',
          title: 'Edit Profile',
          subtitle: 'Update your public identity across LibRoom rooms',
          displayNameLabel: 'Display Name',
          usernameLabel: 'Username (@handle)',
          bioLabel: 'Short Bio',
          bioPlaceholder: 'A few words about your literary taste or favorite genres...',
          interestsLabel: 'Reading Interests (for room recommendations)',
          saving: 'Saving changes...',
          saveBtn: 'Save Profile Changes',
        }
      : locale === 'ar'
        ? {
            nameRequired: 'يُرجى إدخال اسم العرض.',
            updatedOk: 'تم تحديث الملف الشخصي بنجاح.',
            saveError: 'تعذر حفظ التغييرات.',
            title: 'تعديل الملف الشخصي',
            subtitle: 'تحديث بياناتك الظاهرة في جلسات لايبروم',
            displayNameLabel: 'الاسم الكامل',
            usernameLabel: 'اسم المستخدم (@username)',
            bioLabel: 'نبذة تعريفية قصيرة',
            bioPlaceholder: 'بضع كلمات عن ذائقتك الأدبية أو مجالات القراءة المفضلة...',
            interestsLabel: 'اهتمامات القراءة (لتوصيات الجلسات)',
            saving: 'جارٍ حفظ البيانات...',
            saveBtn: 'حفظ تغييرات الملف',
          }
        : {
            nameRequired: 'لطفاً نام نمایشی را وارد کنید.',
            updatedOk: 'پروفایل کاربری با موفقیت به‌روزرسانی شد.',
            saveError: 'ذخیره تغییرات با خطا مواجه شد.',
            title: 'ویرایش پروفایل کاربری',
            subtitle: 'مشخصات ظاهری و اطلاعات معرفی در جمع‌های لایبروم',
            displayNameLabel: 'نام و نام خانوادگی',
            usernameLabel: 'شناسه کاربری (@username)',
            bioLabel: 'بیوگرافی و معرفی کوتاه',
            bioPlaceholder: 'چند کلمه درباره سلیقه مطالعاتی یا حوزه‌های پژوهشی...',
            interestsLabel: 'علایق مطالعاتی (جهت پیشنهاد هوشمند روم‌ها)',
            saving: 'در حال ذخیره اطلاعات...',
            saveBtn: 'ذخیره تغییرات پروفایل',
          };

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [photoURL, setPhotoURL] = useState<string>(() =>
    resolvePredefinedAvatar(user?.photoURL, user?.id)
  );
  const [bio, setBio] = useState(user?.bio || '');
  const [readingInterests, setReadingInterests] = useState<string[]>(user?.readingInterests || ['philosophy']);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !user) return;
    setDisplayName(user.displayName || '');
    setUsername(user.username || '');
    setPhotoURL(resolvePredefinedAvatar(user.photoURL, user.id));
    setBio(user.bio || '');
    setReadingInterests(user.readingInterests?.length ? user.readingInterests : ['philosophy']);
    setErrorMsg(null);
  }, [isOpen, user]);

  const toggleInterest = (topicId: string) => {
    setReadingInterests((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      if (!displayName.trim()) {
        throw new Error(copy.nameRequired);
      }

      const selectedAvatar = sanitizeAvatarSelection(photoURL, user?.id);

      await updateProfile({
        displayName: displayName.trim(),
        username: username.trim().toLowerCase(),
        photoURL: selectedAvatar,
        bio: bio.trim(),
        readingInterests,
      });

      onSuccess?.(copy.updatedOk);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : copy.saveError);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#141B24]/65 backdrop-blur-md"
      sheetClassName="w-full max-w-md bg-[#FAF8F5] dark:bg-[#1B2735] rounded-t-[32px] sm:rounded-[32px] px-6 pb-6 pt-0 shadow-2xl border border-[#E5DFD3] dark:border-[#2F435C] max-h-[92vh] overflow-y-auto"
      dir={direction}
      role="dialog"
    >
      <div className="space-y-5 pt-2">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E5DFD3] dark:border-[#2F435C]">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] flex items-center justify-center shadow-xs">
              <UserIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#26364A] dark:text-[#F5F0E6]">
                {copy.title}
              </h2>
              <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2]">
                {copy.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#F2EEE5] dark:bg-[#141B24] text-[#4B627F] dark:text-[#9FAFC2] flex items-center justify-center hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition active:scale-95"
          >
            <X className="w-5 h-5 stroke-[2]" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold border border-rose-200 dark:border-rose-900/60">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 16 Predefined Circular Avatars Grid */}
          <AvatarPickerGrid
            selectedUrl={photoURL}
            onSelect={(url) => setPhotoURL(url)}
            seedId={user?.id}
          />

          {/* Form Fields */}
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                {copy.displayNameLabel}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                {copy.usernameLabel}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                dir="ltr"
                className="w-full h-11 px-3 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                {copy.bioLabel}
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={copy.bioPlaceholder}
                className="w-full p-3 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] placeholder-[#758496] dark:placeholder-[#9EAAB8] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs resize-none"
              />
            </div>

            {/* Reading Interests multi-select */}
            <div className="space-y-1.5 pt-1">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                {copy.interestsLabel}
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1">
                {MOCK_TOPICS.map((topic) => {
                  const isSelected = readingInterests.includes(topic.id);
                  const localizedTopic = localizeTopic(topic, locale);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => toggleInterest(topic.id)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${
                        isSelected
                          ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] border-[#26364A] dark:border-[#C1A46B] shadow-xs'
                          : 'bg-[#F2EEE5] dark:bg-[#141B24] text-[#4B627F] dark:text-[#9FAFC2] border-[#E5DFD3] dark:border-[#2F435C]'
                      }`}
                    >
                      {localizedTopic.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-12 rounded-2xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-black shadow-md flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#D4BC84] dark:text-[#141B24]" />
                <span>{copy.saving}</span>
              </>
            ) : (
              <span>{copy.saveBtn}</span>
            )}
          </button>
        </form>
      </div>
    </BottomSheet>
  );
};

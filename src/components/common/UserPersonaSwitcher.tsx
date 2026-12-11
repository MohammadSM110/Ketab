import React, { useState } from 'react';
import { useCurrentUser } from '../../core/user/UserContext';
import { ChevronDown, Check, UserCheck } from 'lucide-react';
import { DEFAULT_AVATAR, handleAvatarImgError } from '../../types';
import { resolvePredefinedAvatar } from '../../core/config/avatars';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeHostName } from '../../core/i18n/localizedCatalog';

export const UserPersonaSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { currentUser, switchUser, setCustomUser, availableUsers } = useCurrentUser();
  const { locale, direction } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [customName, setCustomName] = useState('');

  const copy =
    locale === 'en'
      ? {
          triggerTitle: 'Switch test persona for multi-user scenario (Host / Listener)',
          modalTitle: 'Select Test Persona',
          modalSubtitle: 'Test Host and Listener room scenarios',
          close: 'Close',
          mainHost: 'Primary Host',
          customPlaceholder: 'New participant name...',
          enter: 'Switch',
          hint: 'Open this room in a new tab or private window with a different persona to test live multi-user interactions.',
        }
      : locale === 'ar'
      ? {
          triggerTitle: 'تبديل هوية التجربة لاختبار تعدد المستخدمين (مضيف / مستمع)',
          modalTitle: 'اختيار حساب تجريبي',
          modalSubtitle: 'تجربة أدوار المضيف والمستمع في الغرفة',
          close: 'إغلاق',
          mainHost: 'المضيف الرئيسي',
          customPlaceholder: 'اسم مشارك جديد...',
          enter: 'دخول',
          hint: 'لاختبار تعدد المستخدمين، افتح هذه الصفحة في تبويب جديد واختر دوراً مختلفاً.',
        }
      : {
          triggerTitle: 'تغییر هویت برای تست سناریوی چندکاربره (Host / Listener)',
          modalTitle: 'انتخاب حساب کاربری تست',
          modalSubtitle: 'تست سناریوهای میزبان (Host) و شنونده (Listener)',
          close: 'بستن',
          mainHost: 'میزبان اصلی',
          customPlaceholder: 'نام شرکت‌کننده جدید...',
          enter: 'ورود',
          hint: '💡 برای تست چندکاربره (Multi-user)، این صفحه را در یک تب جدید (یا پنجره Private) باز کنید و نقش متفاوتی برگزینید.',
        };

  const currentLocalizedName = localizeHostName(
    currentUser.id,
    currentUser.displayName,
    locale
  );

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customName.trim()) {
      setCustomUser(customName.trim());
      setCustomName('');
      setIsOpen(false);
    }
  };

  return (
    <div className="relative inline-block text-start" dir={direction}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 rounded-full border transition-all ${
          compact
            ? 'px-2.5 py-1 text-[11px] bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6]'
            : 'px-3 py-1.5 text-xs bg-[#FAF6EE] dark:bg-[#26364A] border-[#C1A46B]/40 text-[#87672B] dark:text-[#D4BC84] font-bold shadow-xs'
        }`}
        title={copy.triggerTitle}
      >
        <img
          src={resolvePredefinedAvatar(currentUser.photoURL, currentUser.id) || DEFAULT_AVATAR}
          alt={currentLocalizedName}
          referrerPolicy="no-referrer"
          className="w-5 h-5 rounded-full object-cover border border-[#C1A46B]/60"
          onError={handleAvatarImgError}
        />
        <span className="font-bold line-clamp-1 max-w-[90px]">{currentLocalizedName}</span>
        <ChevronDown className="w-3.5 h-3.5 text-[#C1A46B]" />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141B24]/60 backdrop-blur-2xs animate-in fade-in duration-150">
          <div
            className="w-full max-w-sm rounded-[28px] bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] p-5 shadow-2xl text-[#26364A] dark:text-[#F5F0E6] space-y-4"
            dir={direction}
          >
            <div className="flex items-center justify-between border-b border-[#E5DFD3] dark:border-[#2F435C] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-[#26364A] text-[#D4BC84] flex items-center justify-center border border-[#C1A46B]/30">
                  <UserCheck className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6]">
                    {copy.modalTitle}
                  </h3>
                  <p className="text-[10px] text-[#758496] dark:text-[#9EAAB8]">
                    {copy.modalSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-xs font-bold text-[#758496] hover:text-[#26364A] dark:hover:text-[#F5F0E6]"
              >
                {copy.close}
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto no-scrollbar">
              {availableUsers.slice(0, 6).map((u) => {
                const isSelected = u.id === currentUser.id;
                const isSaraHost = u.id === 'user_sara_ahmadi';
                const localizedName = localizeHostName(u.id, u.displayName, locale);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      switchUser(u.id);
                      setIsOpen(false);
                    }}
                    className={`w-full p-2.5 rounded-2xl flex items-center justify-between transition border text-start ${
                      isSelected
                        ? 'bg-[#FAF6EE] dark:bg-[#26364A] border-[#C1A46B] shadow-xs'
                        : 'bg-[#F2EEE5] dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={resolvePredefinedAvatar(u.photoURL, u.id) || DEFAULT_AVATAR}
                        alt={localizedName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-[#E5DFD3] dark:border-[#2F435C]"
                        onError={handleAvatarImgError}
                      />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                            {localizedName}
                          </span>
                          {isSaraHost && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/40 font-bold">
                              {copy.mainHost}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#758496] dark:text-[#9EAAB8]" dir="ltr">
                          @{u.username}
                        </span>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-[#C1A46B]" />}
                  </button>
                );
              })}
            </div>

            {/* Custom User Form */}
            <form onSubmit={handleCustomSubmit} className="pt-2 border-t border-[#E5DFD3] dark:border-[#2F435C] flex gap-2">
              <input
                type="text"
                placeholder={copy.customPlaceholder}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl text-xs bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] outline-none focus:border-[#C1A46B]"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold"
              >
                {copy.enter}
              </button>
            </form>

            <div className="p-2.5 rounded-xl bg-[#FAF6EE] dark:bg-[#26364A]/60 text-[10px] text-[#4B627F] dark:text-[#9EAAB8] leading-relaxed border border-[#C1A46B]/20">
              {copy.hint}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

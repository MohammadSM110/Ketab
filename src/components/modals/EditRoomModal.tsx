import React, { useState } from 'react';
import { X, Edit3, Trash2, Calendar, Users, AlertCircle } from 'lucide-react';
import { LiveAudioSession } from '../../types/audio';
import { useI18n } from '../../core/i18n/I18nContext';

interface EditRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: LiveAudioSession;
  onSave: (updates: Partial<LiveAudioSession>) => Promise<boolean>;
  onCancelRoom: () => Promise<boolean>;
}

function formatIsoToLocalDateTimeInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const EditRoomModal: React.FC<EditRoomModalProps> = ({
  isOpen,
  onClose,
  session,
  onSave,
  onCancelRoom,
}) => {
  const { locale, direction, formatNumber, formatDateTime } = useI18n();
  const [title, setTitle] = useState(session.title || '');
  const [subtitle, setSubtitle] = useState(session.subtitle || '');
  const [description, setDescription] = useState(session.description || '');
  const [capacity, setCapacity] = useState<number>(session.capacity || 0);
  const [scheduledStartTime, setScheduledStartTime] = useState(
    formatIsoToLocalDateTimeInput(session.scheduledStartTime)
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const copy =
    locale === 'en'
      ? {
          titleMinError: 'Gathering title must be at least 3 characters.',
          futureTimeError: 'New scheduled time must be in the future.',
          saveError: 'Could not save gathering changes.',
          headerTitle: 'Edit Gathering Details',
          headerSubtitle: 'Update salon settings before starting',
          cancelConfirmTitle: 'Cancel this gathering?',
          cancelConfirmDesc:
            'Cancelling removes this room from the feed and notifies followers.',
          cancelPaidRefund:
            'All entry fees paid by participants will be automatically refunded to their wallets.',
          cancelling: 'Cancelling...',
          confirmCancelBtn: 'Yes, Cancel Gathering',
          backToEdit: 'Back to Edit',
          titleLabel: 'Gathering Title *',
          subtitleLabel: 'Subtitle or Focus',
          descLabel: 'Description & Discussion Prompts',
          scheduleLabel: 'Scheduled Time',
          timezoneLabel: (tz: string) => `Timezone: ${tz}`,
          selectedTimeLabel: (dt: string) => `Selected time: ${dt}`,
          capacityLabel: 'Salon Capacity',
          unlimited: 'Unlimited',
          seatsCount: (n: string) => `${n} seats`,
          capUnlimitedOpt: 'Unlimited (Default)',
          cap15: `${formatNumber(15)} seats (Intimate circle)`,
          cap30: `${formatNumber(30)} seats (Book club)`,
          cap50: `${formatNumber(50)} seats (Discussion hall)`,
          cap100: `${formatNumber(100)} seats (Literary forum)`,
          cap250: `${formatNumber(250)} seats (Open gathering)`,
          saving: 'Saving...',
          saveChanges: 'Save Changes',
          cancel: 'Cancel',
          cancelGatheringBtn: 'Cancel This Gathering',
        }
      : locale === 'ar'
      ? {
          titleMinError: 'يجب أن يحتوي عنوان المجلس على ٣ أحرف على الأقل.',
          futureTimeError: 'يجب أن يكون الموعد الجديد في المستقبل.',
          saveError: 'تعذر حفظ تعديلات المجلس.',
          headerTitle: 'تعديل تفاصيل المجلس',
          headerSubtitle: 'تحديث الإعدادات والمعلومات قبل البدء',
          cancelConfirmTitle: 'هل أنت متأكد من إلغاء هذا المجلس؟',
          cancelConfirmDesc:
            'عند الإلغاء، سيُزال المجلس من القائمة وسيتلقى المتابعون إشعاراً بالإلغاء.',
          cancelPaidRefund:
            'سيتم رد رسوم الدخول المدفوعة تلقائياً وبالكامل إلى محافظ المشاركين.',
          cancelling: 'جاري الإلغاء...',
          confirmCancelBtn: 'نعم، إلغاء المجلس',
          backToEdit: 'العودة للتعديل',
          titleLabel: 'عنوان المجلس *',
          subtitleLabel: 'العنوان الفرعي',
          descLabel: 'الشرح ومحاور النقاش',
          scheduleLabel: 'موعد الانعقاد',
          timezoneLabel: (tz: string) => `المنطقة الزمنية: ${tz}`,
          selectedTimeLabel: (dt: string) => `الوقت المحدد: ${dt}`,
          capacityLabel: 'سعة المجلس',
          unlimited: 'غير محدود',
          seatsCount: (n: string) => `${n} مشارك`,
          capUnlimitedOpt: 'غير محدود (افتراضي)',
          cap15: `${formatNumber(15)} مشاركاً (جلسة خاصة)`,
          cap30: `${formatNumber(30)} مشاركاً (حلقة قراءة)`,
          cap50: `${formatNumber(50)} مشاركاً (قاعة حوار)`,
          cap100: `${formatNumber(100)} مشارك (ملتقى أدبي)`,
          cap250: `${formatNumber(250)} مشاركاً (مجلس عام)`,
          saving: 'جاري الحفظ...',
          saveChanges: 'حفظ التغييرات',
          cancel: 'إلغاء',
          cancelGatheringBtn: 'إلغاء إقامة هذا المجلس',
        }
      : {
          titleMinError: 'عنوان هم‌نشینی باید حداقل شامل ۳ حرف باشد.',
          futureTimeError: 'زمان برگزاری جدید باید در آینده باشد.',
          saveError: 'خطا در ذخیره تغییرات هم‌نشینی.',
          headerTitle: 'ویرایش جزئیات هم‌نشینی',
          headerSubtitle: 'تنظیمات و اطلاعات روم پیش از شروع',
          cancelConfirmTitle: 'آیا از لغو این هم‌نشینی اطمینان دارید؟',
          cancelConfirmDesc:
            'با لغو جلسه، روم از فهرست خارج شده و اعضایی که آن را دنبال می‌کردند اعلان لغو دریافت خواهند کرد.',
          cancelPaidRefund:
            'مبالغ ورودی پرداخت‌شده توسط شرکت‌کنندگان به صورت خودکار و کامل به کیف پول آن‌ها بازگردانده خواهد شد.',
          cancelling: 'در حال لغو...',
          confirmCancelBtn: 'بله، هم‌نشینی را لغو کن',
          backToEdit: 'بازگشت به ویرایش',
          titleLabel: 'عنوان هم‌نشینی *',
          subtitleLabel: 'زیرعنوان یا موضوع فرعی',
          descLabel: 'شرح و سرفصل‌های گفت‌وگو',
          scheduleLabel: 'زمان برگزاری',
          timezoneLabel: (tz: string) => `منطقه زمانی: ${tz}`,
          selectedTimeLabel: (dt: string) => `زمان انتخابی: ${dt}`,
          capacityLabel: 'ظرفیت هم‌نشینی',
          unlimited: 'نامحدود',
          seatsCount: (n: string) => `${n} نفر`,
          capUnlimitedOpt: 'نامحدود (پیش‌فرض)',
          cap15: '۱۵ نفر (محفل خودمانی)',
          cap30: '۳۰ نفر (حلقه کتابخوانی)',
          cap50: '۵۰ نفر (سالن گفت‌وگو)',
          cap100: '۱۰۰ نفر (همایش ادبی)',
          cap250: '۲۵۰ نفر (روم عمومی)',
          saving: 'در حال ذخیره...',
          saveChanges: 'ذخیره تغییرات',
          cancel: 'انصراف',
          cancelGatheringBtn: 'لغو برگزاری این هم‌نشینی',
        };

  const detectedTimeZone =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || session.timeZone || 'Asia/Tehran'
      : session.timeZone || 'Asia/Tehran';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim() || title.trim().length < 3) {
      setErrorMsg(copy.titleMinError);
      return;
    }

    if (session.status === 'scheduled' && scheduledStartTime) {
      const parsedMs = new Date(scheduledStartTime).getTime();
      if (Number.isNaN(parsedMs) || parsedMs < Date.now() - 60_000) {
        setErrorMsg(copy.futureTimeError);
        return;
      }
    }

    setIsSubmitting(true);
    const success = await onSave({
      title: title.trim(),
      subtitle: subtitle.trim(),
      description: description.trim(),
      capacity: Number(capacity) || 0,
      scheduledStartTime: scheduledStartTime ? new Date(scheduledStartTime).toISOString() : session.scheduledStartTime,
      timeZone: detectedTimeZone,
    });

    setIsSubmitting(false);
    if (success) {
      onClose();
    } else {
      setErrorMsg(copy.saveError);
    }
  };

  const handleCancelClick = async () => {
    setIsSubmitting(true);
    const success = await onCancelRoom();
    setIsSubmitting(false);
    if (success) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141B24]/65 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[32px] p-6 shadow-2xl border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar"
        dir={direction}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5DFD3] dark:border-[#2F435C] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-[#26364A] text-white border border-[#C1A46B]/40 flex items-center justify-center shadow-xs">
              <Edit3 className="w-5 h-5 text-[#D4BC84]" />
            </span>
            <div>
              <h3 className="text-sm font-black">{copy.headerTitle}</h3>
              <p className="text-[11px] text-[#758496] dark:text-[#9EAAB8]">
                {copy.headerSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F2EEE5] dark:bg-[#141B24] flex items-center justify-center text-[#758496] hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isConfirmingCancel ? (
          <div className="py-4 space-y-3 text-center animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 mx-auto flex items-center justify-center border border-rose-200">
              <Trash2 className="w-6 h-6 stroke-[2]" />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-black text-[#26364A] dark:text-[#F5F0E6]">
                {copy.cancelConfirmTitle}
              </h4>
              <p className="text-xs text-[#758496] dark:text-[#9EAAB8] leading-relaxed max-w-sm mx-auto">
                {copy.cancelConfirmDesc}
                {session.isPrivatePaid && (
                  <span className="block mt-1.5 font-bold text-[#1D4ED8] dark:text-[#93C5FD]">
                    {copy.cancelPaidRefund}
                  </span>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-3">
              <button
                type="button"
                onClick={handleCancelClick}
                disabled={isSubmitting}
                className="py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md transition disabled:opacity-50"
              >
                {isSubmitting ? copy.cancelling : copy.confirmCancelBtn}
              </button>
              <button
                type="button"
                onClick={() => setIsConfirmingCancel(false)}
                className="py-3 rounded-xl bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] text-xs font-bold hover:bg-[#FAF6EE] transition"
              >
                {copy.backToEdit}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Title */}
            <div className="space-y-1">
              <label className="text-xs font-bold block">{copy.titleLabel}</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs text-[#26364A] dark:text-[#F5F0E6] outline-none focus:border-[#C1A46B]"
              />
            </div>

            {/* Subtitle */}
            <div className="space-y-1">
              <label className="text-xs font-bold block">{copy.subtitleLabel}</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs text-[#26364A] dark:text-[#F5F0E6] outline-none focus:border-[#C1A46B]"
              />
            </div>

            {/* Description */}
            <div className="space-y-1">
              <label className="text-xs font-bold block">{copy.descLabel}</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs text-[#26364A] dark:text-[#F5F0E6] outline-none focus:border-[#C1A46B] resize-none leading-relaxed"
              />
            </div>

            {/* Scheduled Date/Time */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#C1A46B]" />
                  <span>{copy.scheduleLabel}</span>
                </label>
                <span className="text-[10px] text-[#758496] dark:text-[#9EAAB8]">
                  {copy.timezoneLabel(detectedTimeZone)}
                </span>
              </div>
              <input
                type="datetime-local"
                value={scheduledStartTime}
                onChange={(e) => setScheduledStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs text-[#26364A] dark:text-[#F5F0E6] outline-none focus:border-[#C1A46B]"
              />
              {scheduledStartTime && !Number.isNaN(new Date(scheduledStartTime).getTime()) && (
                <p className="text-[10px] text-[#87672B] dark:text-[#D4BC84]">
                  {copy.selectedTimeLabel(formatDateTime(new Date(scheduledStartTime)))}
                </p>
              )}
            </div>

            {/* Capacity */}
            <div className="space-y-1">
              <label className="text-xs font-bold flex items-center justify-between">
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs text-[#26364A] dark:text-[#F5F0E6] outline-none focus:border-[#C1A46B]"
              >
                <option value={0}>{copy.capUnlimitedOpt}</option>
                <option value={15}>{copy.cap15}</option>
                <option value={30}>{copy.cap30}</option>
                <option value={50}>{copy.cap50}</option>
                <option value={100}>{copy.cap100}</option>
                <option value={250}>{copy.cap250}</option>
              </select>
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-[#E5DFD3] dark:border-[#2F435C] flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="py-3 rounded-xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-black shadow-xs active:scale-95 transition disabled:opacity-50"
                >
                  {isSubmitting ? copy.saving : copy.saveChanges}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-3 rounded-xl bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] text-xs font-bold hover:bg-[#FAF6EE] border border-[#E5DFD3] dark:border-[#2F435C] transition"
                >
                  {copy.cancel}
                </button>
              </div>

              {/* Danger Zone: Cancel Room */}
              <button
                type="button"
                onClick={() => setIsConfirmingCancel(true)}
                className="w-full py-2.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold border border-rose-300 dark:border-rose-900 transition flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{copy.cancelGatheringBtn}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { ShieldAlert, X, Check, AlertCircle } from 'lucide-react';
import { ModerationReason, ModerationTargetType } from '../../types/room';
import { ModerationService } from '../../services/moderation.service';
import { useI18n } from '../../core/i18n/I18nContext';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: ModerationTargetType;
  targetId: string;
  targetTitle: string;
  roomId?: string;
  reporterId: string;
  reporterName: string;
  onSuccess?: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetTitle,
  roomId,
  reporterId,
  reporterName,
  onSuccess,
}) => {
  const { locale, direction, formatNumber } = useI18n();
  const [selectedReason, setSelectedReason] = useState<ModerationReason>('inappropriate_content');
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const copy =
    locale === 'en'
      ? {
          roomReportTitle: 'Report Gathering Violation',
          userReportTitle: 'Report User Behavior',
          targetLabel: (t: string) => `Target: "${t}"`,
          submittedTitle: 'Your report has been submitted',
          submittedDesc:
            'The LibRoom moderation team will review this report promptly and take appropriate action.',
          selectReason: 'Please select a reason:',
          detailsLabel: 'Additional details (optional)',
          maxChars: `Max ${formatNumber(1000)} characters`,
          detailsPlaceholder: 'Describe what happened...',
          confidentialNote:
            'Reports are reviewed confidentially and your identity will not be shared with the reported user.',
          submitting: 'Submitting...',
          submitBtn: 'Submit Report',
          cancel: 'Cancel',
          reasons: [
            {
              value: 'inappropriate_content' as ModerationReason,
              label: 'Inappropriate or offensive content',
              desc: 'Discussion violating community guidelines or respectful standards',
            },
            {
              value: 'harassment' as ModerationReason,
              label: 'Harassment or targeted abuse',
              desc: 'Repeatedly disturbing speakers or participants',
            },
            {
              value: 'hate_speech' as ModerationReason,
              label: 'Hate speech or verbal abuse',
              desc: 'Insulting beliefs, individuals, or using profanity',
            },
            {
              value: 'disruption' as ModerationReason,
              label: 'Disrupting the salon',
              desc: 'Repeatedly interrupting speakers or broadcasting intentional noise',
            },
            {
              value: 'copyright' as ModerationReason,
              label: 'Copyright or IP infringement',
              desc: 'Unauthorized reading without attribution or copyright violation',
            },
            {
              value: 'spam' as ModerationReason,
              label: 'Spam or unwanted promotion',
              desc: 'Posting promotional links or repetitive off-topic messages',
            },
            {
              value: 'other' as ModerationReason,
              label: 'Other',
              desc: 'Explain any additional context below',
            },
          ],
        }
      : locale === 'ar'
      ? {
          roomReportTitle: 'الإبلاغ عن مخالفة في المجلس',
          userReportTitle: 'الإبلاغ عن سلوك مستخدم',
          targetLabel: (t: string) => `الهدف: «${t}»`,
          submittedTitle: 'تم إرسال بلاغك بنجاح',
          submittedDesc:
            'سيراجع فريق الإشراف في لايبروم هذا البلاغ في أقرب وقت ويتخذ الإجراء اللازم.',
          selectReason: 'يرجى تحديد سبب البلاغ:',
          detailsLabel: 'تفاصيل إضافية (اختياري)',
          maxChars: `الحد الأقصى ${formatNumber(1000)} حرف`,
          detailsPlaceholder: 'اشرح ما حدث...',
          confidentialNote:
            'تُراجع البلاغات بسرية تامة ولن يتم كشف هوية المبلِّغ للطرف الآخر.',
          submitting: 'جاري الإرسال...',
          submitBtn: 'إرسال البلاغ',
          cancel: 'إلغاء',
          reasons: [
            {
              value: 'inappropriate_content' as ModerationReason,
              label: 'محتوى غير لائق أو مخالف للآداب',
              desc: 'نقاش أو أسلوب يتجاوز الأعراف العامة واحترام المجتمع',
            },
            {
              value: 'harassment' as ModerationReason,
              label: 'مضايقة أو إزعاج متعمد',
              desc: 'إزعاج متكرر للمتحدثين أو المشاركين',
            },
            {
              value: 'hate_speech' as ModerationReason,
              label: 'إساءة أو خطاب كراهية',
              desc: 'إهانة الأشخاص أو المعتقدات أو استخدام ألفاظ مسيئة',
            },
            {
              value: 'disruption' as ModerationReason,
              label: 'إخلال بنظام الجلسة',
              desc: 'مقاطعة المتحدثين باستمرار أو بث ضوضاء متعمدة',
            },
            {
              value: 'copyright' as ModerationReason,
              label: 'انتهاك حقوق النشر والملكية الفكرية',
              desc: 'قراءة غير مصرح بها دون ذكر المؤلف أو انتهاك الحقوق',
            },
            {
              value: 'spam' as ModerationReason,
              label: 'رسائل مزعجة وإعلانات غير مرغوب فيها',
              desc: 'نشر روابط ترويجية أو رسائل متكررة خارج السياق',
            },
            {
              value: 'other' as ModerationReason,
              label: 'أسباب أخرى',
              desc: 'أضف تفاصيل إضافية في الحقل أدناه',
            },
          ],
        }
      : {
          roomReportTitle: 'گزارش تخلف در هم‌نشینی',
          userReportTitle: 'گزارش رفتار کاربر',
          targetLabel: (t: string) => `هدف گزارش: «${t}»`,
          submittedTitle: 'گزارش شما با موفقیت ثبت گردید',
          submittedDesc:
            'تیم نظارت و راهبری لایبروم در اسرع وقت این مورد را بررسی و اقدامات لازم را اعمال خواهند کرد.',
          selectReason: 'علت گزارش را مشخص فرمایید:',
          detailsLabel: 'توضیحات تکمیلی (اختیاری)',
          maxChars: `حداکثر ${formatNumber(1000)} کاراکتر`,
          detailsPlaceholder: 'توضیح دهید چه اتفاقی رخ داده است...',
          confidentialNote:
            'گزارش‌های ارسالی به طور محرمانه بررسی شده و اطلاعات فرستنده برای فرد خاطی فاش نخواهد شد.',
          submitting: 'در حال ارسال...',
          submitBtn: 'ثبت و ارسال گزارش',
          cancel: 'انصراف',
          reasons: [
            {
              value: 'inappropriate_content' as ModerationReason,
              label: 'محتوای نامناسب یا خلاف اخلاق',
              desc: 'بحث یا ادبیات خارج از عرف عمومی و موازین فرهنگی',
            },
            {
              value: 'harassment' as ModerationReason,
              label: 'آزار، اذیت یا مزاحمت هدفمند',
              desc: 'ایجاد مزاحمت مکرر برای سخنرانان یا شرکت‌کنندگان',
            },
            {
              value: 'hate_speech' as ModerationReason,
              label: 'توهین، فحاشی یا نفرت‌پراکنی',
              desc: 'توهین به عقاید، افراد، یا استفاده از الفاظ رکیک',
            },
            {
              value: 'disruption' as ModerationReason,
              label: 'اخلال در نظم و روند گفت‌وگو',
              desc: 'قطع مداوم صحبت دیگران، پخش اصوات ناهنجار یا نویز عمدی',
            },
            {
              value: 'copyright' as ModerationReason,
              label: 'نقض مالکیت فکری و حق نشر',
              desc: 'بازخوانی غیرمجاز بدون ذکر مؤلف یا تخلف کپی‌رایت',
            },
            {
              value: 'spam' as ModerationReason,
              label: 'هرزنامه و تبلیغات ناخواسته',
              desc: 'ارسال پیوندهای تبلیغاتی یا پیام‌های مکرر و بی‌ربط',
            },
            {
              value: 'other' as ModerationReason,
              label: 'سایر موارد',
              desc: 'توضیحات تکمیلی را در کادر زیر شرح دهید',
            },
          ],
        };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await ModerationService.submitReport({
        targetType,
        targetId,
        targetTitle,
        roomId,
        reporterId,
        reporterName,
        reason: selectedReason,
        details: details.trim() || undefined,
      });

      setSubmitted(true);
      setTimeout(() => {
        setIsSubmitting(false);
        setSubmitted(false);
        onClose();
        if (onSuccess) onSuccess();
      }, 1500);
    } catch {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141B24]/65 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-md bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[32px] p-6 shadow-2xl border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar"
        dir={direction}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5DFD3] dark:border-[#2F435C] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-sm font-black">
                {targetType === 'room' ? copy.roomReportTitle : copy.userReportTitle}
              </h3>
              <p className="text-[11px] text-[#758496] dark:text-[#9EAAB8] line-clamp-1">
                {copy.targetLabel(targetTitle)}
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

        {submitted ? (
          <div className="py-8 text-center space-y-3 animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center border border-emerald-500/30">
              <Check className="w-7 h-7 stroke-[2.5]" />
            </div>
            <h4 className="text-base font-black text-[#26364A] dark:text-[#F5F0E6]">
              {copy.submittedTitle}
            </h4>
            <p className="text-xs text-[#758496] dark:text-[#9EAAB8] leading-relaxed max-w-xs mx-auto">
              {copy.submittedDesc}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                {copy.selectReason}
              </label>
              <div className="space-y-2 max-h-48 overflow-y-auto pe-1 no-scrollbar">
                {copy.reasons.map((r) => {
                  const isSelected = selectedReason === r.value;
                  return (
                    <div
                      key={r.value}
                      onClick={() => setSelectedReason(r.value)}
                      className={`p-3 rounded-2xl border text-start cursor-pointer transition flex items-start gap-2.5 ${
                        isSelected
                          ? 'bg-[#FAF6EE] dark:bg-[#26364A] border-[#C1A46B] shadow-xs'
                          : 'bg-[#F2EEE5] dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="reason"
                        checked={isSelected}
                        onChange={() => setSelectedReason(r.value)}
                        className="mt-0.5 accent-[#C1A46B]"
                      />
                      <div className="flex-1 space-y-0.5">
                        <span className="text-xs font-black block text-[#26364A] dark:text-[#F5F0E6]">
                          {r.label}
                        </span>
                        <span className="text-[10px] text-[#758496] dark:text-[#9EAAB8] block">
                          {r.desc}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Optional details */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] flex items-center justify-between">
                <span>{copy.detailsLabel}</span>
                <span className="text-[10px] text-[#758496] dark:text-[#9EAAB8]">{copy.maxChars}</span>
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder={copy.detailsPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs text-[#26364A] dark:text-[#F5F0E6] outline-none focus:border-[#C1A46B] resize-none leading-relaxed"
              />
            </div>

            {/* Note */}
            <div className="p-3 rounded-2xl bg-[#FAF6EE] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex items-start gap-2 text-[11px] text-[#4B627F] dark:text-[#9EAAB8]">
              <AlertCircle className="w-4 h-4 text-[#C1A46B] shrink-0 mt-0.5" />
              <span>{copy.confidentialNote}</span>
            </div>

            {/* Buttons */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md active:scale-95 transition disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <span>{isSubmitting ? copy.submitting : copy.submitBtn}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-3 rounded-xl bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] text-xs font-bold hover:bg-[#FAF6EE] border border-[#E5DFD3] dark:border-[#2F435C] transition"
              >
                {copy.cancel}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

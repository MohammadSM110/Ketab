import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, AlertTriangle, CheckCircle2, Lock } from 'lucide-react';
import { MonetizationService } from '../../services/monetization.service';
import { RoomService } from '../../services/room.service';
import { useI18n } from '../../core/i18n/I18nContext';

interface PaidRoomCreatedNotice {
  roomId: string;
  roomTitle: string;
  hostId: string;
  entryFee: number;
}

export const HostResponsibilityModal: React.FC = () => {
  const { locale, direction, formatNumber } = useI18n();
  const [notice, setNotice] = useState<PaidRoomCreatedNotice | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const copy =
    locale === 'en'
      ? {
          title: 'Private Salon Host Responsibility',
          subtitle: (title: string, fee: string) => `"${title}" · Entry fee ${fee} Toman`,
          banner:
            'Your private paid gathering has been created. Please review and confirm the following terms before proceeding:',
          item1Title: 'Session Content Responsibility:',
          item1Desc:
            'As host, you are responsible for the topics, commentary, and moderation of this gathering.',
          item2Title: 'Reports & Complaints Review:',
          item2Desc:
            'Any participant report or complaint will be reviewed in accordance with LibRoom community moderation policies.',
          item3Title: 'Wallet Settlement & Refunds:',
          item3Desc:
            'Ticket earnings (with 0% platform fee) become withdrawable after successful completion; if cancelled or unheld, entry fees are automatically refunded to participants.',
          submitting: 'Confirming...',
          confirm: 'I Understand & Accept Responsibility',
        }
      : locale === 'ar'
      ? {
          title: 'تأكيد مسؤولية مضيف المجلس الخاص',
          subtitle: (title: string, fee: string) => `«${title}» · رسوم الدخول ${fee} تومان`,
          banner:
            'تم إنشاء مجلسك الخاص المدفوع بنجاح. يرجى قراءة وتأكيد البنود التالية قبل المتابعة:',
          item1Title: 'مسؤولية محتوى الجلسة:',
          item1Desc:
            'يتحمل المضيف كامل المسؤولية عن المحتوى المطروح وإدارة الحوار داخل هذا المجلس.',
          item2Title: 'معالجة البلاغات والشكاوى:',
          item2Desc:
            'في حال تقديم بلاغ أو شكوى من المشاركين، ستتم مراجعتها وفق سياسات الإشراف في لايبروم.',
          item3Title: 'تسوية المحفظة والاسترداد التلقائي:',
          item3Desc:
            'تصبح عوائد التذاكر (بعمولة ٠٪) متاحة للسحب بعد إتمام الجلسة بنجاح، وفي حال الإلغاء تُرد المبالغ تلقائياً إلى محافظ المشاركين.',
          submitting: 'جاري التأكيد...',
          confirm: 'أفهم وأتحمل المسؤولية',
        }
      : {
          title: 'تایید مسئولیت میزبان هم‌نشینی خصوصی',
          subtitle: (title: string, fee: string) => `«${title}» • ورودی ${fee} تومان`,
          banner:
            'هم‌نشینی خصوصی و پولی شما با موفقیت ایجاد شد. پیش از ادامه، مطالعه و تایید موارد زیر الزامی است:',
          item1Title: 'مسئولیت محتوای اتاق:',
          item1Desc:
            'کلیه مسئولیت محتوای ارائه‌شده، مباحث مطرح‌شده و مدیریت فضای گفت‌وگو در این هم‌نشینی بر عهده میزبان است.',
          item2Title: 'رسیدگی به گزارش‌ها و شکایات:',
          item2Desc:
            'در صورت ثبت گزارش تخلف یا شکایت از سوی شرکت‌کنندگان، موضوع مطابق فرآیند نظارت و بررسی تیم لایبروم رسیدگی خواهد شد.',
          item3Title: 'تسویه و بازپرداخت کیف پول:',
          item3Desc:
            'درآمد ورودی‌ها (با ۰٪ کارمزد سامانه) پس از اتمام موفق هم‌نشینی در کیف پول قابل درخواست تسویه خواهد بود و در صورت لغو یا عدم برگزاری، مبالغ به‌صورت خودکار به کیف پول شرکت‌کنندگان بازگردانده می‌شود.',
          submitting: 'در حال ثبت تاییدیه...',
          confirm: 'متوجه شدم و مسئولیت را می‌پذیرم',
        };

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<PaidRoomCreatedNotice>).detail;
      if (detail?.roomId) {
        setNotice(detail);
      }
    };
    window.addEventListener('ketabgap:paid-room-created-notice', handler);
    return () => window.removeEventListener('ketabgap:paid-room-created-notice', handler);
  }, []);

  const handleConfirm = async () => {
    if (!notice || submitting) return;
    setSubmitting(true);
    try {
      await MonetizationService.acknowledgeRoomModerationPolicy(notice.roomId, notice.hostId);
      RoomService.markLocalRoomPolicyAccepted(notice.roomId, new Date().toISOString());
    } catch {
      RoomService.markLocalRoomPolicyAccepted(notice.roomId, new Date().toISOString());
    } finally {
      setSubmitting(false);
      setNotice(null);
    }
  };

  return (
    <AnimatePresence>
      {notice && (
        <div
          dir={direction}
          className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-[#0F172A]/75 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-md bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-[28px] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 pt-6 pb-4 bg-gradient-to-b from-[#EFF6FF] to-white dark:from-[#1E3A8A]/30 dark:to-[#1E293B] border-b border-[#E2E8F0] dark:border-[#334155]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[16px] bg-[#2563EB] text-white flex items-center justify-center shadow-md shadow-[#2563EB]/25 shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {copy.title}
                  </h2>
                  <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>{copy.subtitle(notice.roomTitle, formatNumber(notice.entryFee))}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="px-6 py-5 space-y-3.5 text-[13px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
              <div className="p-3.5 rounded-[18px] bg-[#FFFBEB] dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[12.5px] font-medium text-amber-900 dark:text-amber-200 leading-relaxed">
                  {copy.banner}
                </p>
              </div>

              <ul className="space-y-2.5 text-[13px]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                  <span>
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{copy.item1Title}</strong>{' '}
                    {copy.item1Desc}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                  <span>
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{copy.item2Title}</strong>{' '}
                    {copy.item2Desc}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                  <span>
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{copy.item3Title}</strong>{' '}
                    {copy.item3Desc}
                  </span>
                </li>
              </ul>
            </div>

            {/* Footer */}
            <div className="px-6 pb-6 pt-2">
              <button
                type="button"
                onClick={handleConfirm}
                disabled={submitting}
                className="w-full py-3.5 px-5 rounded-[18px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-[14px] shadow-md shadow-[#2563EB]/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{submitting ? copy.submitting : copy.confirm}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

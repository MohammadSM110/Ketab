/**
 * KetabGap - Operator Audio Content Review Route (/monetization/operator)
 * Strictly scoped to Audio Monetization content review & quality verification.
 * Protected by server-side RBAC (Operator / Administrator).
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Headphones,
  Sparkles,
  Lock,
} from 'lucide-react';
import { MonetizationService } from '../services/monetization.service';
import {
  AudioCommentaryType,
  AudioContentSubmission,
  AudioReviewStatus,
  ContentCommentaryAssessment,
  RoleAuthorizationResponse,
} from '../types/monetization';
import { useCurrentUser } from '../core/user/UserContext';
import { useAuth } from '../core/auth/AuthContext';
import { auth } from '../services/firebase/client';

const COMMENTARY_LABELS: Record<AudioCommentaryType, string> = {
  analysis: 'تحلیل ادبی و محتوایی',
  criticism: 'نقد ساختاری و موشکافی',
  interpretation: 'تفسیر و رمزگشایی مفاهیم',
  personal_commentary: 'دیدگاه و برداشت شخصی',
};

export const OperatorReviewPage: React.FC = () => {
  const { currentUser } = useCurrentUser();
  const { user: authUser } = useAuth();

  const activeUserId = authUser?.id || currentUser.id;
  const activeDisplayName = authUser?.displayName || currentUser.displayName;
  const activeEmail = auth?.currentUser?.email || undefined;

  const [roleAuth, setRoleAuth] = useState<RoleAuthorizationResponse | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [statusFilter, setStatusFilter] = useState<AudioReviewStatus | 'all'>('all');
  const [submissions, setSubmissions] = useState<AudioContentSubmission[]>([]);
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [qualityMap, setQualityMap] = useState<Record<string, ContentCommentaryAssessment>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const toPersianNum = (n: number) => Math.round(n).toLocaleString('fa-IR');

  const formatDurationPersian = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toLocaleString('fa-IR')}:${secs < 10 ? '۰' : ''}${secs.toLocaleString('fa-IR')}`;
  };

  const loadQueue = useCallback(async () => {
    setIsCheckingAuth(true);
    try {
      const authRes = await MonetizationService.verifyServerRole(activeUserId, activeEmail);
      setRoleAuth(authRes);

      if (authRes.canAccessOperatorReview) {
        const list = await MonetizationService.getOperatorReviewQueue(
          activeUserId,
          activeEmail,
          statusFilter
        );
        setSubmissions(list);
      }
    } catch (err: any) {
      showToast(err?.message || 'خطا در دریافت صف بررسی اپراتور');
    } finally {
      setIsCheckingAuth(false);
    }
  }, [activeUserId, activeEmail, statusFilter, showToast]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleReviewDecision = async (
    item: AudioContentSubmission,
    decision: 'approved' | 'rejected' | 'correction_requested'
  ) => {
    const notes =
      notesMap[item.id] !== undefined ? notesMap[item.id] : item.reviewNotes || '';
    const qualityAssessment: ContentCommentaryAssessment =
      qualityMap[item.id] ||
      (item.isOriginalCommentaryConfirmed
        ? 'meaningful_commentary'
        : 'pure_reading_ineligible');

    setProcessingId(item.id);
    try {
      const res = await MonetizationService.submitOperatorReview({
        operatorUserId: activeUserId,
        operatorEmail: activeEmail,
        operatorName: activeDisplayName,
        contentId: item.id,
        decision,
        contentQualityScore: qualityAssessment,
        isPureReadingFlagged: qualityAssessment === 'pure_reading_ineligible',
        reviewNotes:
          notes.trim() ||
          (decision === 'approved'
            ? 'تحلیل صوتی و کیفیت صدا مورد تأیید اپراتور قرار گرفت.'
            : decision === 'correction_requested'
            ? 'لطفاً بخش تحلیل شخصی را کامل‌تر کرده و مجدداً ارسال نمایید.'
            : 'فاقد شرایط انتشار و تحلیل محتوایی.'),
      });

      if (decision === 'approved') {
        showToast(
          `تأیید شد • پاداش بارگذاری: ${toPersianNum(res.submission.uploadRewardAmount)} تومان`
        );
      } else if (decision === 'correction_requested') {
        showToast('درخواست اصلاح برای تولیدکننده ثبت شد');
      } else {
        showToast('محتوای صوتی رد شد');
      }
      await loadQueue();
    } catch (err: any) {
      showToast(err?.message || 'خطا در ثبت نتیجه بررسی');
    } finally {
      setProcessingId(null);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" dir="rtl">
        <p className="text-xs font-bold text-[#758496] dark:text-[#9FAFC2]">
          در حال بررسی دسترسی امنیتی اپراتور در سرور...
        </p>
      </div>
    );
  }

  if (!roleAuth?.canAccessOperatorReview) {
    return (
      <div className="min-h-screen max-w-md mx-auto pt-8 px-4" dir="rtl">
        <div className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-6 border border-[#E5DFD3] dark:border-[#2F435C] text-center space-y-4 shadow-[0_4px_24px_-4px_rgba(38,54,74,0.06)]">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-base font-black text-[#26364A] dark:text-[#F5F0E6]">
            عدم دسترسی به پنل بررسی محتوای صوتی
          </h1>
          <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2] leading-relaxed">
            این بخش صرفاً ویژه اپراتورهای بررسی کیفی محتوای صوتی لایبروم است و توسط سرور محافظت می‌شود.
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center h-10 px-5 rounded-[16px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold transition"
          >
            بازگشت به خانه
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-transparent pb-28 pt-4 px-4 sm:px-5 max-w-3xl mx-auto select-none"
      dir="rtl"
    >
      {toastMsg && (
        <div className="fixed top-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div className="bg-[#26364A] dark:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C1A46B]/40">
            <Sparkles className="w-4 h-4 text-[#D4BC84]" />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div className="flex items-center gap-2.5">
          <div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
              <h1 className="text-lg sm:text-xl font-black text-[#26364A] dark:text-[#F5F0E6]">
                بررسی و تأیید محتوای صوتی (اپراتور)
              </h1>
            </div>
            <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2]">
              شنیدن فایل‌های ارسالی، ارزیابی اصالت تحلیل ادبی و ثبت وضعیت انتشار
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/admin"
            className="px-3 py-1.5 rounded-[14px] bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/40 dark:border-[#C1A46B]/30 text-xs font-bold"
          >
            مرکز کنترل جامع
          </Link>
          {roleAuth.canAccessAdminMonetization && (
            <Link
              to="/monetization/admin"
              className="px-3 py-1.5 rounded-[14px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold transition"
            >
              پنل مدیریت تعرفه و تسویه
            </Link>
          )}
        </div>
      </header>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-4">
        {(
          [
            { key: 'all', label: 'همه موارد' },
            { key: 'pending_review', label: 'در انتظار بررسی' },
            { key: 'correction_requested', label: 'نیازمند اصلاح' },
            { key: 'approved', label: 'تأیید و منتشرشده' },
            { key: 'rejected', label: 'رد شده' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3.5 py-2 rounded-[16px] text-xs font-bold whitespace-nowrap border transition ${
              statusFilter === tab.key
                ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] border-[#26364A] dark:border-[#C1A46B]'
                : 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9FAFC2] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/60'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Submissions Queue */}
      <div className="space-y-4">
        {submissions.length === 0 ? (
          <div className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-8 text-center border border-[#E5DFD3] dark:border-[#2F435C]">
            <Headphones className="w-8 h-8 text-[#87672B] dark:text-[#D4BC84] mx-auto mb-2 opacity-70" />
            <p className="text-xs font-bold text-[#758496] dark:text-[#9FAFC2]">
              موردی در این بخش از صف بررسی وجود ندارد.
            </p>
          </div>
        ) : (
          submissions.map((item) => {
            const currentQuality: ContentCommentaryAssessment =
              qualityMap[item.id] ||
              (item.isOriginalCommentaryConfirmed
                ? 'meaningful_commentary'
                : 'pure_reading_ineligible');

            return (
              <section
                key={item.id}
                className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-5 shadow-[0_4px_24px_-4px_rgba(38,54,74,0.06)] border border-[#E5DFD3] dark:border-[#2F435C] space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={item.bookCoverUrl || '/covers/white-nights.jpg'}
                      alt={item.bookTitle}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/covers/white-nights.jpg';
                      }}
                      className="w-12 h-16 rounded-xl object-cover border border-[#E5DFD3] dark:border-[#2F435C] shrink-0"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/30 text-[10px] font-bold">
                          {COMMENTARY_LABELS[item.commentaryType]}
                        </span>
                        <span className="text-[11px] font-bold text-[#4B627F] dark:text-[#9FAFC2]">
                          کتاب «{item.bookTitle}»
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6]">
                        {item.title}
                      </h3>
                      <p className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2]">
                        ارسال‌کننده: <strong>{item.creatorName}</strong> (@{item.creatorUsername}) • مدت:{' '}
                        {formatDurationPersian(item.durationSeconds)}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                      item.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : item.status === 'pending_review'
                        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300'
                        : item.status === 'correction_requested'
                        ? 'bg-[#FAF6EE] text-[#87672B] border-[#C1A46B]/50 dark:bg-[#26364A] dark:text-[#D4BC84] dark:border-[#C1A46B]/40'
                        : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                    }`}
                  >
                    {item.status === 'approved'
                      ? 'تأییدشده'
                      : item.status === 'pending_review'
                      ? 'در انتظار بررسی'
                      : item.status === 'correction_requested'
                      ? 'نیازمند اصلاح'
                      : 'رد شده'}
                  </span>
                </div>

                {/* Commentary Description */}
                <div className="p-3.5 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs text-[#3A4B5F] dark:text-[#E5DFD3] leading-relaxed">
                  <span className="text-[10px] font-bold text-[#758496] dark:text-[#9FAFC2] block mb-1">
                    شرح تحلیل و دیدگاه ثبت‌شده توسط تولیدکننده:
                  </span>
                  {item.description}
                </div>

                {/* Audio Player for Operator Verification */}
                <div className="p-3 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] space-y-1.5">
                  <span className="text-[11px] font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                    پخش و کنترل کیفیت فایل صوتی:
                  </span>
                  <audio
                    controls
                    preload="none"
                    src={MonetizationService.getAudioStreamUrl(item)}
                    className="w-full h-9"
                  />
                </div>

                {/* Operator Quality & Commentary Assessment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-[#26364A] dark:text-[#F5F0E6] block mb-1">
                      ارزیابی محتوایی (قانون منع روخوانی صرف):
                    </label>
                    <select
                      value={currentQuality}
                      onChange={(e) =>
                        setQualityMap((prev) => ({
                          ...prev,
                          [item.id]: e.target.value as ContentCommentaryAssessment,
                        }))
                      }
                      className="w-full h-10 px-3 rounded-[14px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] focus:outline-none focus:border-[#C1A46B]"
                    >
                      <option value="meaningful_commentary">
                        دارای تحلیل، تفسیر، نقد یا دیدگاه شخصی معنادار (واجد شرایط)
                      </option>
                      <option value="pure_reading_ineligible">
                        صرفاً روخوانی متن کتاب بدون تحلیل (فاقد شرایط پاداش)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#26364A] dark:text-[#F5F0E6] block mb-1">
                      یادداشت اپراتور / علت تأیید یا اصلاح:
                    </label>
                    <input
                      type="text"
                      value={
                        notesMap[item.id] !== undefined
                          ? notesMap[item.id]
                          : item.reviewNotes || ''
                      }
                      onChange={(e) =>
                        setNotesMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="توضیحات برای تولیدکننده محتوا..."
                      className="w-full h-10 px-3 rounded-[14px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs text-[#26364A] dark:text-[#F5F0E6] placeholder:text-[#758496] focus:outline-none focus:border-[#C1A46B]"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DFD3] dark:border-[#2F435C]">
                  <div className="text-[11px] text-[#758496] dark:text-[#9FAFC2]">
                    {item.reviewedAt && (
                      <span>
                        آخرین بررسی: {new Date(item.reviewedAt).toLocaleDateString('fa-IR')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={processingId === item.id}
                      onClick={() => handleReviewDecision(item, 'approved')}
                      className="px-3.5 py-2 rounded-[14px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs transition active:scale-95 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تأیید و انتشار</span>
                    </button>

                    <button
                      type="button"
                      disabled={processingId === item.id}
                      onClick={() => handleReviewDecision(item, 'correction_requested')}
                      className="px-3.5 py-2 rounded-[14px] bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1 shadow-xs transition active:scale-95 disabled:opacity-50"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>درخواست اصلاح</span>
                    </button>

                    <button
                      type="button"
                      disabled={processingId === item.id}
                      onClick={() => handleReviewDecision(item, 'rejected')}
                      className="px-3.5 py-2 rounded-[14px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs transition active:scale-95 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>رد محتوا</span>
                    </button>
                  </div>
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
};

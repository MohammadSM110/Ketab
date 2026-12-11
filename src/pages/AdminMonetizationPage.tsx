/**
 * KetabGap - Administrator Audio Monetization Management Route (/monetization/admin)
 * Strictly scoped to Audio Monetization operations:
 * - Effective-dated centralized rate configuration
 * - Idempotent monthly settlement processing & payout status tracking
 * - Auditable creator earnings & transaction records
 * Modularly architected for future integration into a centralized KetabGap Admin Panel.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Sliders,
  ShieldCheck,
  Sparkles,
  Lock,
  Calendar,
  Wallet,
  Award,
} from 'lucide-react';
import { MonetizationService } from '../services/monetization.service';
import {
  CreatorProfile,
  MonetizationRateConfig,
  MonthlySettlementRecord,
  RoleAuthorizationResponse,
  UserWallet,
  WalletTransaction,
} from '../types/monetization';
import { useCurrentUser } from '../core/user/UserContext';
import { useAuth } from '../core/auth/AuthContext';
import { auth } from '../services/firebase/client';

export const AdminMonetizationPage: React.FC = () => {
  const { currentUser } = useCurrentUser();
  const { user: authUser } = useAuth();

  const activeUserId = authUser?.id || currentUser.id;
  const activeEmail = auth?.currentUser?.email || undefined;

  const [roleAuth, setRoleAuth] = useState<RoleAuthorizationResponse | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<'rates' | 'settlements' | 'ledger'>('rates');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Overview state
  const [activeRate, setActiveRate] = useState<MonetizationRateConfig | null>(null);
  const [rateHistory, setRateHistory] = useState<MonetizationRateConfig[]>([]);
  const [settlements, setSettlements] = useState<MonthlySettlementRecord[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [wallets, setWallets] = useState<UserWallet[]>([]);
  const [creators, setCreators] = useState<CreatorProfile[]>([]);

  // Rate configuration form state
  const [uploadRateInput, setUploadRateInput] = useState<number>(50000);
  const [listeningRateInput, setListeningRateInput] = useState<number>(5000);
  const [minDurationMinInput, setMinDurationMinInput] = useState<number>(3);
  const [maxMonthlyCreatorInput, setMaxMonthlyCreatorInput] = useState<number>(15000000);
  const [monthlyBudgetInput, setMonthlyBudgetInput] = useState<number>(250000000);
  const [effectiveFromInput, setEffectiveFromInput] = useState<string>(
    new Date().toISOString().slice(0, 16)
  );
  const [rateNotesInput, setRateNotesInput] = useState<string>('');
  const [isSavingRate, setIsSavingRate] = useState(false);

  // Monthly settlement runner state
  const [settlementMonthKey, setSettlementMonthKey] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );
  const [isRunningSettlement, setIsRunningSettlement] = useState(false);
  const [updatingSettlementId, setUpdatingSettlementId] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const toPersianNum = (n: number) => Math.round(n).toLocaleString('fa-IR');

  const loadAdminData = useCallback(async () => {
    setIsCheckingAuth(true);
    try {
      const authRes = await MonetizationService.verifyServerRole(activeUserId, activeEmail);
      setRoleAuth(authRes);

      if (authRes.canAccessAdminMonetization) {
        const overview = await MonetizationService.getAdminOverview(
          activeUserId,
          activeEmail
        );
        setActiveRate(overview.activeRate);
        setRateHistory(overview.rateHistory || []);
        setSettlements(overview.settlements || []);
        setTransactions(overview.transactions || []);
        setWallets(overview.wallets || []);
        setCreators(overview.creators || []);

        if (overview.activeRate) {
          setUploadRateInput(overview.activeRate.uploadRewardPerHour);
          setListeningRateInput(overview.activeRate.listeningRewardPer30Min);
          setMinDurationMinInput(
            Math.max(1, Math.round(overview.activeRate.minAudioDurationSeconds / 60))
          );
          setMaxMonthlyCreatorInput(overview.activeRate.maxMonthlyCreatorEarnings);
          setMonthlyBudgetInput(overview.activeRate.maxMonthlyPlatformBudget);
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'خطا در بارگذاری اطلاعات مدیریت درآمدزایی');
    } finally {
      setIsCheckingAuth(false);
    }
  }, [activeUserId, activeEmail, showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleSaveNewRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingRate(true);
    try {
      const effectiveIso = effectiveFromInput
        ? new Date(effectiveFromInput).toISOString()
        : new Date().toISOString();

      await MonetizationService.updateMonetizationRates({
        adminUserId: activeUserId,
        adminEmail: activeEmail,
        uploadRewardPerHour: Number(uploadRateInput),
        listeningRewardPer30Min: Number(listeningRateInput),
        minAudioDurationSeconds: Math.max(60, Number(minDurationMinInput) * 60),
        maxMonthlyCreatorEarnings: Number(maxMonthlyCreatorInput),
        maxMonthlyPlatformBudget: Number(monthlyBudgetInput),
        effectiveFrom: effectiveIso,
        notes:
          rateNotesInput.trim() ||
          'به‌روزرسانی تعرفه درآمدزایی صوتی بدون تغییر در تراکنش‌های گذشته',
      });

      setRateNotesInput('');
      showToast('تعرفه جدید با تاریخ اعمال مشخص ثبت شد (درآمدهای پیشین دست‌نخورده باقی ماندند)');
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'خطا در ثبت تعرفه جدید');
    } finally {
      setIsSavingRate(false);
    }
  };

  const handleRunMonthlySettlement = async () => {
    setIsRunningSettlement(true);
    try {
      const res = await MonetizationService.runMonthlySettlement({
        adminUserId: activeUserId,
        adminEmail: activeEmail,
        periodYearMonth: settlementMonthKey.trim(),
      });
      showToast(
        `تسویه ماه ${res.periodYearMonth} با موفقیت اجرا شد (${toPersianNum(res.processedSettlements.length)} رکورد جدید، ${toPersianNum(res.skippedAlreadySettledCount)} رکورد از قبل تسویه‌شده)`
      );
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'خطا در اجرای تسویه ماهانه');
    } finally {
      setIsRunningSettlement(false);
    }
  };

  const handleToggleSettlementPaid = async (st: MonthlySettlementRecord) => {
    const nextStatus = st.payoutStatus === 'paid' ? 'unpaid' : 'paid';
    setUpdatingSettlementId(st.id);
    try {
      await MonetizationService.updateSettlementPayoutStatus({
        adminUserId: activeUserId,
        adminEmail: activeEmail,
        settlementId: st.id,
        payoutStatus: nextStatus,
        payoutReference:
          nextStatus === 'paid' ? `SHABA-REF-${Date.now().toString().slice(-6)}` : undefined,
      });
      showToast(
        nextStatus === 'paid'
          ? 'وضعیت تسویه به «پرداخت‌شده» تغییر یافت'
          : 'وضعیت تسویه به «در انتظار پرداخت» بازگردانده شد'
      );
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'خطا در تغییر وضعیت پرداخت');
    } finally {
      setUpdatingSettlementId(null);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" dir="rtl">
        <p className="text-xs font-bold text-[#758496] dark:text-[#9FAFC2]">
          در حال بررسی سطح دسترسی مدیر درآمدزایی در سرور...
        </p>
      </div>
    );
  }

  if (!roleAuth?.canAccessAdminMonetization) {
    return (
      <div className="min-h-screen max-w-md mx-auto pt-8 px-4" dir="rtl">
        <div className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-6 border border-[#E5DFD3] dark:border-[#2F435C] text-center space-y-4 shadow-[0_4px_24px_-4px_rgba(38,54,74,0.06)]">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-base font-black text-[#26364A] dark:text-[#F5F0E6]">
            عدم دسترسی به تنظیمات تعرفه و تسویه
          </h1>
          <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2] leading-relaxed">
            این مسیر صرفاً ویژه مدیران مجاز سامانه درآمدزایی صوتی است و توسط سرور کنترل می‌شود.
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
              <Sliders className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
              <h1 className="text-lg sm:text-xl font-black text-[#26364A] dark:text-[#F5F0E6]">
                مدیریت تعرفه‌ها و تسویه ماهانه محتوای صوتی
              </h1>
            </div>
            <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2]">
              تنظیم متمرکز نرخ‌های پاداش، سقف بودجه و اجرای تسویه‌های ماهانه (محدود به عملیات درآمدزایی صوتی)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/admin"
            className="px-3 py-1.5 rounded-[14px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold transition"
          >
            مرکز کنترل جامع
          </Link>
          <Link
            to="/monetization/operator"
            className="px-3 py-1.5 rounded-[14px] bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/40 text-xs font-bold flex items-center gap-1"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>صف بررسی اپراتور</span>
          </Link>
        </div>
      </header>

      {/* Navigation Sub-Tabs */}
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-[22px] bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] mb-5">
        <button
          type="button"
          onClick={() => setActiveTab('rates')}
          className={`h-10 rounded-[16px] text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            activeTab === 'rates'
              ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
              : 'text-[#4B627F] dark:text-[#9FAFC2] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>نرخ‌ها و تعرفه‌ها</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settlements')}
          className={`h-10 rounded-[16px] text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            activeTab === 'settlements'
              ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
              : 'text-[#4B627F] dark:text-[#9FAFC2] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>تسویه‌های ماهانه</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`h-10 rounded-[16px] text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            activeTab === 'ledger'
              ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
              : 'text-[#4B627F] dark:text-[#9FAFC2] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>دفتر کل و کیف پول‌ها</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: CENTRALIZED EFFECTIVE-DATED RATE CONFIGURATION                     */}
      {/* ========================================================================= */}
      {activeTab === 'rates' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveNewRate}
            className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-5 shadow-[0_4px_24px_-4px_rgba(38,54,74,0.06)] border border-[#E5DFD3] dark:border-[#2F435C] space-y-4"
          >
            <div className="border-b border-[#E5DFD3] dark:border-[#2F435C] pb-3">
              <h2 className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6]">
                ثبت تعرفه جدید پاداش تولید و شنیدن محتوا
              </h2>
              <p className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2] mt-0.5">
                هر تغییر با تاریخ اعمال (`Effective From`) ذخیره می‌شود و درآمدهای محاسبه‌شده قبلی هرگز بازنویسی نمی‌شوند.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block mb-1">
                  پاداش هر ۱ ساعت محتوای صوتی تأییدشده (تومان)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={uploadRateInput}
                  onChange={(e) => setUploadRateInput(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-[16px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] focus:outline-none focus:border-[#C1A46B]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block mb-1">
                  پاداش هر ۳۰ دقیقه شنیدن معتبر (تومان)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={listeningRateInput}
                  onChange={(e) => setListeningRateInput(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-[16px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] focus:outline-none focus:border-[#C1A46B]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block mb-1">
                  حداقل مدت زمان مجاز فایل صوتی (دقیقه)
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={minDurationMinInput}
                  onChange={(e) => setMinDurationMinInput(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-[16px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] focus:outline-none focus:border-[#C1A46B]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block mb-1">
                  تاریخ و ساعت اعمال تعرفه (Effective Date)
                </label>
                <input
                  type="datetime-local"
                  value={effectiveFromInput}
                  onChange={(e) => setEffectiveFromInput(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[16px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] focus:outline-none focus:border-[#C1A46B]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block mb-1">
                  سقف درآمد ماهانه هر تولیدکننده (تومان)
                </label>
                <input
                  type="number"
                  min={100000}
                  step={500000}
                  value={maxMonthlyCreatorInput}
                  onChange={(e) => setMaxMonthlyCreatorInput(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-[16px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] focus:outline-none focus:border-[#C1A46B]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block mb-1">
                  سقف بودجه ماهانه کل سامانه (تومان)
                </label>
                <input
                  type="number"
                  min={1000000}
                  step={5000000}
                  value={monthlyBudgetInput}
                  onChange={(e) => setMonthlyBudgetInput(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-[16px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] focus:outline-none focus:border-[#C1A46B]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block mb-1">
                توضیحات مصوبه تعرفه
              </label>
              <input
                type="text"
                value={rateNotesInput}
                onChange={(e) => setRateNotesInput(e.target.value)}
                placeholder="مثال: تعرفه مصوب فصل پاییز..."
                className="w-full h-11 px-3.5 rounded-[16px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs text-[#26364A] dark:text-[#F5F0E6] placeholder:text-[#758496] focus:outline-none focus:border-[#C1A46B]"
              />
            </div>

            <button
              type="submit"
              disabled={isSavingRate}
              className="w-full h-11 rounded-[18px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-black shadow-md transition active:scale-[0.98]"
            >
              {isSavingRate ? 'در حال ثبت...' : 'ذخیره و اعمال تعرفه جدید در سرور'}
            </button>
          </form>

          {/* Effective-Dated Rate History */}
          <section className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-5 border border-[#E5DFD3] dark:border-[#2F435C] space-y-3">
            <h3 className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6]">
              تاریخچه نسخه‌های تعرفه (Effective-Dated Pricing History)
            </h3>
            <div className="space-y-2.5">
              {rateHistory.map((rate) => (
                <div
                  key={rate.id}
                  className="p-3.5 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-[#26364A] dark:text-[#F5F0E6]">
                        بارگذاری: {toPersianNum(rate.uploadRewardPerHour)} تومان/ساعت • شنیدن:{' '}
                        {toPersianNum(rate.listeningRewardPer30Min)} تومان/۳۰ دقیقه
                      </span>
                      {activeRate?.id === rate.id && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">
                          تعرفه جاری
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#758496] dark:text-[#9FAFC2]">
                      حداقل مدت: {toPersianNum(Math.round(rate.minAudioDurationSeconds / 60))}{' '}
                      دقیقه • تاریخ اعمال: {new Date(rate.effectiveFrom).toLocaleDateString('fa-IR')}{' '}
                      {rate.notes ? `• ${rate.notes}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: IDEMPOTENT MONTHLY SETTLEMENTS                                     */}
      {/* ========================================================================= */}
      {activeTab === 'settlements' && (
        <div className="space-y-5">
          <section className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-5 border border-[#E5DFD3] dark:border-[#2F435C] space-y-3">
            <h2 className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6]">
              اجرای تسویه حساب پایان ماه (Idempotent Monthly Settlement)
            </h2>
            <p className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2] leading-relaxed">
              محاسبه و بستن حساب درآمدهای تأییدشده تولیدکنندگان برای ماه انتخابی. اجرای مجدد برای یک ماه، پرداخت یا سند تکراری ایجاد نمی‌کند.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <input
                type="text"
                dir="ltr"
                value={settlementMonthKey}
                onChange={(e) => setSettlementMonthKey(e.target.value)}
                placeholder="YYYY-MM (e.g. 2026-10)"
                className="h-11 px-3.5 rounded-[16px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-mono font-bold text-[#26364A] dark:text-[#F5F0E6] focus:outline-none focus:border-[#C1A46B]"
              />
              <button
                type="button"
                disabled={isRunningSettlement}
                onClick={handleRunMonthlySettlement}
                className="h-11 px-5 rounded-[16px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-black shadow-xs transition active:scale-95"
              >
                {isRunningSettlement ? 'در حال محاسبه تسویه...' : 'اجرای تسویه ماهانه'}
              </button>
            </div>
          </section>

          <section className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-5 border border-[#E5DFD3] dark:border-[#2F435C] space-y-3">
            <h3 className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6]">
              فهرست اسناد تسویه ماهانه ({toPersianNum(settlements.length)})
            </h3>
            <div className="space-y-2.5">
              {settlements.map((st) => (
                <div
                  key={st.id}
                  className="p-4 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6]">
                        {st.userDisplayName} • دوره {st.periodYearMonth}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          st.payoutStatus === 'paid'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {st.payoutStatus === 'paid' ? 'پرداخت‌شده' : 'پرداخت‌نشده'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2]">
                      پاداش بارگذاری: {toPersianNum(st.uploadEarnings)} تومان • پاداش شنیدن:{' '}
                      {toPersianNum(st.listeningEarnings)} تومان • مجموع:{' '}
                      <strong>{toPersianNum(st.totalConfirmedAmount)} تومان</strong>
                    </p>
                    {st.payoutReference && (
                      <p className="text-[10px] font-mono text-[#758496] dark:text-[#9FAFC2]">
                        شناسه پرداخت: {st.payoutReference}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={updatingSettlementId === st.id}
                    onClick={() => handleToggleSettlementPaid(st)}
                    className={`px-3.5 py-2 rounded-[14px] text-xs font-bold transition ${
                      st.payoutStatus === 'paid'
                        ? 'bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] text-[#4B627F] dark:text-[#9FAFC2]'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {st.payoutStatus === 'paid' ? 'تغییر به پرداخت‌نشده' : 'ثبت به عنوان پرداخت‌شده'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: CREATOR WALLETS & AUDITABLE TRANSACTIONS LEDGER                    */}
      {/* ========================================================================= */}
      {activeTab === 'ledger' && (
        <div className="space-y-5">
          <section className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-5 border border-[#E5DFD3] dark:border-[#2F435C] space-y-3">
            <h3 className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6]">
              وضعیت کیف پول تولیدکنندگان ({toPersianNum(wallets.length)})
            </h3>
            <div className="space-y-2">
              {wallets.map((w) => {
                const creator = creators.find((c) => c.userId === w.userId);
                return (
                  <div
                    key={w.userId}
                    className="p-3.5 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-black text-[#26364A] dark:text-[#F5F0E6] block">
                        {creator?.displayName || w.userId}
                      </span>
                      <span className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2]">
                        در انتظار: {toPersianNum(w.pendingEarnings)} • کل تأییدشده:{' '}
                        {toPersianNum(w.confirmedEarnings)} • پرداخت‌شده:{' '}
                        {toPersianNum(w.totalSettledPaid)} تومان
                      </span>
                    </div>
                    <span className="font-black text-[#87672B] dark:text-[#D4BC84]">
                      موجودی قابل برداشت: {toPersianNum(w.availableBalance)} تومان
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-5 border border-[#E5DFD3] dark:border-[#2F435C] space-y-3">
            <h3 className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6]">
              دفتر کل تراکنش‌های مالی ({toPersianNum(transactions.length)})
            </h3>
            <div className="space-y-2">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#26364A] dark:text-[#F5F0E6] block truncate">
                      {tx.description}
                    </span>
                    <span className="text-[10px] text-[#758496] dark:text-[#9FAFC2]">
                      کاربر: {tx.userId} • نوع: {tx.type} •{' '}
                      {new Date(tx.createdAt).toLocaleDateString('fa-IR')}
                    </span>
                  </div>
                  <span className="font-black text-emerald-600 dark:text-emerald-400 shrink-0">
                    {tx.amount >= 0 ? '+' : ''}
                    {toPersianNum(tx.amount)} تومان
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

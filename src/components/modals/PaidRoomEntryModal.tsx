import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Lock,
  Wallet,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { MonetizationService } from '../../services/monetization.service';
import { RoomService } from '../../services/room.service';
import { useI18n } from '../../core/i18n/I18nContext';

interface PaidRoomEntryModalProps {
  isOpen: boolean;
  roomId: string;
  roomTitle: string;
  entryFee: number;
  userId: string;
  userDisplayName: string;
  onPaymentSuccess: () => void;
  onCancel: () => void;
}

export const PaidRoomEntryModal: React.FC<PaidRoomEntryModalProps> = ({
  isOpen,
  roomId,
  roomTitle,
  entryFee,
  userId,
  userDisplayName,
  onPaymentSuccess,
  onCancel,
}) => {
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const [availableBalance, setAvailableBalance] = useState<number>(0);
  const [loadingWallet, setLoadingWallet] = useState<boolean>(true);
  const [isTopUpOpen, setIsTopUpOpen] = useState<boolean>(false);
  const [topUpAmount, setTopUpAmount] = useState<string>('100000');
  const [isToppingUp, setIsToppingUp] = useState<boolean>(false);
  const [isPaying, setIsPaying] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const copy =
    locale === 'en'
      ? {
          currency: 'Toman',
          currencyShort: 'T',
          topUpRangeError: 'Wallet top-up must be between 10,000 and 50,000,000 Toman.',
          topUpSuccess: (amt: string) => `Wallet topped up with ${amt} Toman.`,
          topUpError: 'Wallet top-up failed.',
          payError: 'Entry payment could not be completed.',
          headerTitle: 'Private Salon Entry',
          back: 'Back',
          entryFeeLabel: 'Room entry fee',
          walletBalanceLabel: 'Available wallet balance',
          shortfallLabel: 'Amount needed to cover entry:',
          quickTopUpTitle: 'Quick Wallet Top-Up',
          close: 'Close',
          coverShortfall: (amt: string) => `Cover shortfall (${amt} T)`,
          topUpPlaceholder: 'Custom amount in Toman',
          toppingUp: 'Processing...',
          topUpBtn: 'Top Up Wallet',
          increaseBalance: 'Add funds to wallet',
          guaranteeNote:
            '100% of the entry fee goes to the host (0% platform fee). If the salon is cancelled or unheld, your payment is automatically refunded to your wallet.',
          paying: 'Processing entry...',
          payAndEnter: (amt: string) => `Pay ${amt} Toman & Enter Salon`,
        }
      : locale === 'ar'
      ? {
          currency: 'تومان',
          currencyShort: 'ت',
          topUpRangeError: 'يجب أن يتراوح مبلغ شحن المحفظة بين ١٠٬٠٠٠ و ٥٠٬٠٠٠٬٠٠٠ تومان.',
          topUpSuccess: (amt: string) => `تم شحن المحفظة بمبلغ ${amt} تومان.`,
          topUpError: 'تعذر شحن المحفظة.',
          payError: 'تعذر إتمام دفع رسوم الدخول.',
          headerTitle: 'دخول مجلس خاص',
          back: 'رجوع',
          entryFeeLabel: 'رسوم دخول الغرفة',
          walletBalanceLabel: 'الرصيد المتاح في محفظتك',
          shortfallLabel: 'المبلغ المطلوب لإكمال الرصيد:',
          quickTopUpTitle: 'شحن سريع لمحفظة لايبروم',
          close: 'إغلاق',
          coverShortfall: (amt: string) => `إكمال النقص (${amt} ت)`,
          topUpPlaceholder: 'مبلغ مخصص بالتومان',
          toppingUp: 'جاري الشحن...',
          topUpBtn: 'شحن المحفظة',
          increaseBalance: 'زيادة رصيد المحفظة',
          guaranteeNote:
            'يذهب ١٠٠٪ من رسوم الدخول إلى المضيف (عمولة ٠٪). في حال إلغاء المجلس أو عدم عقده، يُرد المبلغ تلقائياً إلى محفظتك.',
          paying: 'جاري الدفع والدخول...',
          payAndEnter: (amt: string) => `دفع ${amt} تومان ودخول المجلس`,
        }
      : {
          currency: 'تومان',
          currencyShort: 'ت',
          topUpRangeError: 'مبلغ شارژ کیف پول باید بین ۱۰,۰۰۰ تا ۵۰,۰۰۰,۰۰۰ تومان باشد.',
          topUpSuccess: (amt: string) => `کیف پول به مبلغ ${amt} تومان شارژ شد.`,
          topUpError: 'شارژ کیف پول با خطا مواجه شد.',
          payError: 'پرداخت ورودی اتاق با خطا مواجه شد.',
          headerTitle: 'ورود به هم‌نشینی خصوصی',
          back: 'بازگشت',
          entryFeeLabel: 'مبلغ ورودی اتاق',
          walletBalanceLabel: 'موجودی قابل استفاده کیف پول شما',
          shortfallLabel: 'مبلغ مورد نیاز برای تکمیل موجودی:',
          quickTopUpTitle: 'شارژ سریع کیف پول لایبروم',
          close: 'بستن',
          coverShortfall: (amt: string) => `تکمیل کسری (${amt} ت)`,
          topUpPlaceholder: 'مبلغ دلخواه به تومان',
          toppingUp: 'در حال شارژ...',
          topUpBtn: 'شارژ کیف پول',
          increaseBalance: 'افزایش موجودی کیف پول',
          guaranteeNote:
            '۱۰۰٪ مبلغ ورودی به میزبان تعلق می‌گیرد (۰٪ کارمزد). در صورت لغو یا عدم برگزاری هم‌نشینی، مبلغ پرداخت‌شده به‌صورت کامل به کیف پول شما بازمی‌گردد.',
          paying: 'در حال پرداخت و ورود...',
          payAndEnter: (amt: string) => `پرداخت ${amt} تومان و ورود به هم‌نشینی`,
        };

  const loadWallet = async () => {
    if (!userId) return;
    setLoadingWallet(true);
    try {
      const summary = await MonetizationService.getWalletSummary(userId);
      setAvailableBalance(summary.wallet?.availableBalance || 0);
    } catch {
      setAvailableBalance(0);
    } finally {
      setLoadingWallet(false);
    }
  };

  useEffect(() => {
    if (isOpen && userId) {
      setErrorMsg(null);
      setSuccessMsg(null);
      loadWallet();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, userId, roomId]);

  const shortfall = Math.max(0, entryFee - availableBalance);
  const canAfford = availableBalance >= entryFee;

  const normalizeDigits = (raw: string): string =>
    raw
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[^0-9]/g, '');

  const handleTopUp = async (customAmount?: number) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const amount = customAmount ?? Number(normalizeDigits(topUpAmount));
    if (!Number.isFinite(amount) || amount < 10000 || amount > 50000000) {
      setErrorMsg(copy.topUpRangeError);
      return;
    }

    setIsToppingUp(true);
    try {
      const result = await MonetizationService.topUpWallet(
        userId,
        Math.round(amount),
        `شارژ کیف پول برای ورود به هم‌نشینی «${roomTitle}»`
      );
      setAvailableBalance(result.wallet.availableBalance);
      setSuccessMsg(copy.topUpSuccess(formatNumber(Math.round(amount))));
      setIsTopUpOpen(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : copy.topUpError);
    } finally {
      setIsToppingUp(false);
    }
  };

  const handlePayAndEnter = async () => {
    if (isPaying) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsPaying(true);
    try {
      const result = await MonetizationService.payRoomEntry({
        roomId,
        participantId: userId,
        participantName: userDisplayName,
      });

      if (!result.success) {
        if (result.insufficientBalance) {
          setAvailableBalance(result.availableBalance ?? availableBalance);
          setIsTopUpOpen(true);
        }
        setErrorMsg(result.error || copy.payError);
        return;
      }

      if (result.wallet) {
        setAvailableBalance(result.wallet.availableBalance);
      }
      RoomService.markLocalRoomPaidParticipant(roomId, userId);
      onPaymentSuccess();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : copy.payError);
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          dir={direction}
          className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-[#0F172A]/75 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-md bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-[28px] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 pt-5 pb-4 bg-gradient-to-b from-[#EFF6FF] to-white dark:from-[#1E3A8A]/30 dark:to-[#1E293B] border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-[16px] bg-[#2563EB] text-white flex items-center justify-center shadow-md shadow-[#2563EB]/25 shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                    {copy.headerTitle}
                  </h2>
                  <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                    {roomTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancel}
                className="px-3 py-1.5 rounded-xl bg-[#F1F5F9] dark:bg-[#0F172A] text-[#475569] dark:text-[#CBD5E1] text-xs font-bold flex items-center gap-1 hover:opacity-80 transition shrink-0"
              >
                {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                <span>{copy.back}</span>
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-5 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Fee & Wallet Balance Card */}
              <div className="p-4 rounded-2xl border bg-[#F8FAFC] dark:bg-[#0F172A] border-[#E2E8F0] dark:border-[#334155] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">
                    {copy.entryFeeLabel}
                  </span>
                  <span className="text-base font-black text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                    {formatNumber(entryFee)} {copy.currency}
                  </span>
                </div>

                <div className="h-px bg-[#E2E8F0] dark:bg-[#334155]" />

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>{copy.walletBalanceLabel}</span>
                  </span>
                  {loadingWallet ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                  ) : (
                    <span
                      className={`text-sm font-black tabular-nums ${
                        canAfford
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {formatNumber(availableBalance)} {copy.currency}
                    </span>
                  )}
                </div>

                {!loadingWallet && !canAfford && (
                  <div className="pt-1 flex items-center justify-between text-[11px] text-amber-700 dark:text-amber-300 font-bold">
                    <span>{copy.shortfallLabel}</span>
                    <span className="tabular-nums">
                      {formatNumber(shortfall)} {copy.currency}
                    </span>
                  </div>
                )}
              </div>

              {/* Inline Wallet Top-up Drawer */}
              {(isTopUpOpen || (!loadingWallet && !canAfford)) && (
                <div className="p-4 rounded-2xl border bg-[#EFF6FF]/70 dark:bg-[#1E3A8A]/20 border-[#BFDBFE] dark:border-[#2563EB]/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-1.5">
                      <PlusCircle className="w-4 h-4 text-[#2563EB]" />
                      <span>{copy.quickTopUpTitle}</span>
                    </span>
                    {canAfford && (
                      <button
                        type="button"
                        onClick={() => setIsTopUpOpen(false)}
                        className="text-[11px] font-bold text-[#64748B] hover:text-[#0F172A]"
                      >
                        {copy.close}
                      </button>
                    )}
                  </div>

                  {/* Quick presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {shortfall > 0 && (
                      <button
                        type="button"
                        disabled={isToppingUp}
                        onClick={() => handleTopUp(Math.max(10000, shortfall))}
                        className="px-2.5 py-1.5 rounded-xl bg-[#2563EB] text-white text-[11px] font-bold hover:bg-[#1D4ED8] transition disabled:opacity-60"
                      >
                        {copy.coverShortfall(formatNumber(Math.max(10000, shortfall)))}
                      </button>
                    )}
                    {[50000, 100000, 200000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={isToppingUp}
                        onClick={() => handleTopUp(preset)}
                        className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0F172A] border border-[#BFDBFE] dark:border-[#334155] text-[#0F172A] dark:text-[#F8FAFC] text-[11px] font-bold hover:border-[#2563EB] transition disabled:opacity-60"
                      >
                        +{formatNumber(preset)} {copy.currencyShort}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={topUpAmount}
                      onChange={(e) => setTopUpAmount(normalizeDigits(e.target.value))}
                      placeholder={copy.topUpPlaceholder}
                      className="flex-1 px-3 py-2 rounded-xl border bg-white dark:bg-[#0F172A] border-[#CBD5E1] dark:border-[#334155] text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] text-left outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      disabled={isToppingUp}
                      onClick={() => handleTopUp()}
                      className="px-3.5 py-2 rounded-xl bg-[#0F172A] dark:bg-[#2563EB] text-white text-xs font-bold hover:opacity-90 transition disabled:opacity-60 shrink-0"
                    >
                      {isToppingUp ? copy.toppingUp : copy.topUpBtn}
                    </button>
                  </div>
                </div>
              )}

              {!isTopUpOpen && canAfford && (
                <button
                  type="button"
                  onClick={() => setIsTopUpOpen(true)}
                  className="text-[11px] font-bold text-[#2563EB] hover:underline flex items-center gap-1"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{copy.increaseBalance}</span>
                </button>
              )}

              {/* Guarantee & 0% commission note */}
              <div className="flex items-start gap-2 text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{copy.guaranteeNote}</span>
              </div>
            </div>

            {/* Footer CTA */}
            <div className="px-6 pb-6 pt-1">
              <button
                type="button"
                disabled={isPaying || loadingWallet || !canAfford}
                onClick={handlePayAndEnter}
                className="w-full py-3.5 px-5 rounded-[18px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-[14px] shadow-md shadow-[#2563EB]/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isPaying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{copy.paying}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>{copy.payAndEnter(formatNumber(entryFee))}</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

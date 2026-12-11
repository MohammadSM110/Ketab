/**
 * KetabGap - Account Management & Security Modal
 * Handles Email verification, Password reset, Logout, and Account Deletion with confirmation.
 */

import React, { useState } from 'react';
import {
  X,
  Shield,
  KeyRound,
  LogOut,
  Trash2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import { BottomSheet } from '../common/BottomSheet';
import { useI18n } from '../../core/i18n/I18nContext';

export interface AccountSecurityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

export const AccountSecurityModal: React.FC<AccountSecurityModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user, resetPassword, logout, deleteAccount } = useAuth();
  const { locale, direction } = useI18n();

  const copy =
    locale === 'en'
      ? {
          deleteKeyword: 'DELETE',
          resetSent: (email: string) => `Password reset link sent to ${email}.`,
          resetFail: 'Could not send reset email.',
          logoutOk: 'Signed out successfully.',
          deleteMismatch: 'Please type "DELETE" exactly to confirm.',
          deleteOk: 'Your account has been permanently deleted.',
          deleteFail: 'Failed to delete account.',
          title: 'Account & Security',
          subtitle: 'Password recovery, active session, and account deletion',
          resetTitle: 'Change or Reset Password',
          resetDesc: 'Send a password reset link to your registered email',
          resetBtn: 'Send Email',
          logoutTitle: 'Sign Out',
          logoutDesc: 'End your active session on this device',
          logoutBtn: 'Sign Out',
          deleteTitle: 'Permanently Delete Account',
          deleteDesc: 'Your profile, saved library, and room history will be erased forever.',
          deleteRequestBtn: 'Request Account Deletion',
          deletePrompt: 'To confirm, type "DELETE" in the field below:',
          cancelBtn: 'Cancel',
          deletingBtn: 'Deleting...',
          confirmDeleteBtn: 'Confirm Deletion',
        }
      : locale === 'ar'
        ? {
            deleteKeyword: 'حذف الحساب',
            resetSent: (email: string) => `تم إرسال رابط إعادة تعيين كلمة المرور إلى ${email}.`,
            resetFail: 'تعذر إرسال بريد إعادة التعيين.',
            logoutOk: 'تم تسجيل الخروج بنجاح.',
            deleteMismatch: 'يُرجى كتابة «حذف الحساب» بدقة للتأكيد.',
            deleteOk: 'تم حذف حسابك بنجاح.',
            deleteFail: 'تعذر حذف الحساب.',
            title: 'إدارة الحساب والأمان',
            subtitle: 'إعدادات كلمة المرور، الجلسة النشطة، وحذف الحساب',
            resetTitle: 'تغيير أو استعادة كلمة المرور',
            resetDesc: 'إرسال رابط إعادة التعيين إلى بريدك الإلكتروني المسجّل',
            resetBtn: 'إرسال بريد',
            logoutTitle: 'تسجيل الخروج',
            logoutDesc: 'إنهاء الجلسة الحالية على هذا الجهاز',
            logoutBtn: 'خروج',
            deleteTitle: 'الحذف النهائي للحساب',
            deleteDesc: 'سيتم حذف بياناتك واهتماماتك وغرفك بشكل دائم.',
            deleteRequestBtn: 'طلب حذف الحساب',
            deletePrompt: 'للتأكيد، اكتب عبارة «حذف الحساب» في الحقل أدناه:',
            cancelBtn: 'إلغاء',
            deletingBtn: 'جارٍ الحذف...',
            confirmDeleteBtn: 'تأكيد الحذف النهائي',
          }
        : {
            deleteKeyword: 'حذف حساب',
            resetSent: (email: string) => `لینک بازنشانی رمز عبور به ${email} ارسال شد.`,
            resetFail: 'ارسال ایمیل بازنشانی ناموفق بود.',
            logoutOk: 'با موفقیت از حساب کاربری خارج شدید.',
            deleteMismatch: 'لطفاً عبارت «حذف حساب» را دقیقاً تایپ کنید.',
            deleteOk: 'حساب کاربری شما با موفقیت حذف شد.',
            deleteFail: 'حذف حساب کاربری ناموفق بود.',
            title: 'مدیریت حساب و امنیت',
            subtitle: 'تنظیمات رمز عبور، نشست فعال و حذف حساب کاربری',
            resetTitle: 'تغییر یا بازنشانی رمز عبور',
            resetDesc: 'ارسال پیوند بازنشانی به آدرس ایمیل ثبت‌شده',
            resetBtn: 'ارسال ایمیل',
            logoutTitle: 'خروج از حساب کاربری',
            logoutDesc: 'پایان نشست جاری روی این دستگاه',
            logoutBtn: 'خروج',
            deleteTitle: 'حذف دائمی حساب کاربری',
            deleteDesc: 'اطلاعات، علاقه‌مندی‌ها و اتاق‌های شما برای همیشه حذف می‌گردد.',
            deleteRequestBtn: 'درخواست حذف حساب کاربری',
            deletePrompt: 'برای تأیید، عبارت «حذف حساب» را در کادر زیر وارد نمایید:',
            cancelBtn: 'انصراف',
            deletingBtn: 'در حال حذف...',
            confirmDeleteBtn: 'تأیید نهایی حذف',
          };

  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handlePasswordReset = async () => {
    setMessage(null);
    setIsLoading(true);
    try {
      const targetEmail = (user as { email?: string } | null)?.email || `${user?.username || 'user'}@libroom.app`;
      await resetPassword(targetEmail);
      setMessage({
        type: 'success',
        text: copy.resetSent(targetEmail),
      });
    } catch (err: unknown) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : copy.resetFail,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      await logout();
      onSuccess?.(copy.logoutOk);
      onClose();
    } catch {
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmationText.trim() !== copy.deleteKeyword) {
      setMessage({
        type: 'error',
        text: copy.deleteMismatch,
      });
      return;
    }

    setIsLoading(true);
    try {
      await deleteAccount();
      onSuccess?.(copy.deleteOk);
      onClose();
    } catch (err: unknown) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : copy.deleteFail,
      });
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
              <Shield className="w-5 h-5 stroke-[2.2]" />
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

        {/* Alert Feedback */}
        {message && (
          <div
            className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
              message.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <div className="space-y-3">
          {/* 1. Password Reset Action */}
          <div className="p-4 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/30 flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                  {copy.resetTitle}
                </span>
                <span className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2]">
                  {copy.resetDesc}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handlePasswordReset}
              disabled={isLoading}
              className="px-3 py-1.5 rounded-xl bg-[#FAF6EE] dark:bg-[#26364A] hover:bg-[#EAE4D8] dark:hover:bg-[#223144] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/40 text-xs font-bold transition shrink-0"
            >
              {copy.resetBtn}
            </button>
          </div>

          {/* 2. Logout Action */}
          <div className="p-4 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FAF6EE] dark:bg-[#26364A] text-[#26364A] dark:text-[#F5F0E6] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center shrink-0">
                <LogOut className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                  {copy.logoutTitle}
                </span>
                <span className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2]">
                  {copy.logoutDesc}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoading}
              className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold transition shrink-0"
            >
              {copy.logoutBtn}
            </button>
          </div>

          {/* 3. Account Deletion Section */}
          <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-rose-800 dark:text-rose-300 block">
                  {copy.deleteTitle}
                </span>
                <span className="text-[11px] text-rose-600/80 dark:text-rose-400">
                  {copy.deleteDesc}
                </span>
              </div>
            </div>

            {!isDeleting ? (
              <button
                type="button"
                onClick={() => setIsDeleting(true)}
                className="w-full py-2 rounded-xl bg-rose-600 text-white text-xs font-bold transition shadow-xs hover:bg-rose-700 active:scale-98"
              >
                {copy.deleteRequestBtn}
              </button>
            ) : (
              <div className="space-y-2 pt-2 border-t border-rose-200 dark:border-rose-900/60 animate-in fade-in">
                <p className="text-[11px] font-bold text-rose-800 dark:text-rose-300">
                  {copy.deletePrompt}
                </p>
                <input
                  type="text"
                  value={deleteConfirmationText}
                  onChange={(e) => setDeleteConfirmationText(e.target.value)}
                  placeholder={copy.deleteKeyword}
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#141B24] border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100 text-xs font-bold focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsDeleting(false)}
                    className="flex-1 py-2 rounded-xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-bold"
                  >
                    {copy.cancelBtn}
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteAccount}
                    disabled={isLoading || deleteConfirmationText.trim() !== copy.deleteKeyword}
                    className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 transition"
                  >
                    {isLoading ? copy.deletingBtn : copy.confirmDeleteBtn}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </BottomSheet>
  );
};

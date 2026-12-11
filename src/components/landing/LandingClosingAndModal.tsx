import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpLeft,
  ArrowUpRight,
  Download,
  Check,
  Copy,
  X,
  CheckCircle2,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { copyTextSafely } from '../../utils/clipboard';
import { useI18n } from '../../core/i18n/I18nContext';
import { BrandLogo } from '../ui/BrandLogo';

interface LandingClosingAndModalProps {
  isDownloadModalOpen: boolean;
  onOpenAndroidDownload: () => void;
  onCloseAndroidDownload: () => void;
}

export const LandingClosingAndModal: React.FC<LandingClosingAndModalProps> = ({
  isDownloadModalOpen,
  onOpenAndroidDownload,
  onCloseAndroidDownload,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [linkCopied, setLinkCopied] = useState(false);
  const { locale, direction, isRtl, t, formatNumber } = useI18n();
  const EnterIcon = isRtl ? ArrowUpLeft : ArrowUpRight;

  const handleCopyWebUrl = async () => {
    const targetUrl =
      typeof window !== 'undefined' ? `${window.location.origin}/web` : 'https://libroom.app/web';
    const copied = await copyTextSafely(targetUrl);
    if (copied) {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2500);
    }
  };

  const copy =
    locale === 'en'
      ? {
          previewTitle: "Tonight's Featured Salons",
          previewRooms: `${formatNumber(3)} open rooms`,
          r1: 'Pride and Prejudice — Jane Austen',
          r1Sub: `Host: Sara Ahmadi · ${formatNumber(28)} listeners`,
          r2: 'When Nietzsche Wept — Irvin Yalom',
          r2Sub: `Host: Sohrab Kiani · ${formatNumber(51)} listeners`,
          footerAria: 'Footer links',
          footerYear: '2026',
          modalTitle: 'Install LibRoom for Android',
          modalPkg: 'LibRoom Android · v1.0.0',
          closeAria: 'Close download dialog',
          b1: 'Low-battery live audio rooms with background playback support',
          b2: 'Instant push alerts for book club launches and stage turns',
          b3: 'Automatic library and wallet sync across Web and Android',
          pwaBtn: 'Install Web App (PWA) directly on this device',
          iosHint: 'On iPhone or iPad, open Safari, tap Share, and select Add to Home Screen.',
          continueWeb: 'Continue in Web App',
          copiedBtn: 'Web URL copied for mobile browser',
          copyBtn: 'Copy direct link to open on Android',
        }
      : locale === 'ar'
        ? {
            previewTitle: 'مجالس القراءة المختارة الليلة',
            previewRooms: `${formatNumber(3)} غرف مفتوحة`,
            r1: 'كبرياء وتحامل — جين أوستن',
            r1Sub: `المضيفة: سارة أحمدي · ${formatNumber(28)} مشاركاً`,
            r2: 'عندما بكى نيتشه — إرفين يالوم',
            r2Sub: `المضيف: سهراب كياني · ${formatNumber(51)} مشاركاً`,
            footerAria: 'روابط التذييل',
            footerYear: formatNumber(2026),
            modalTitle: 'تثبيت وتحميل لايبروم لأندرويد',
            modalPkg: `لايبروم أندرويد · الإصدار ${formatNumber(1)}.${formatNumber(0)}.${formatNumber(0)}`,
            closeAria: 'إغلاق نافذة التحميل',
            b1: 'غرف صوتية موفّرة للطاقة مع دعم التشغيل في الخلفية',
            b2: 'تنبيهات فورية لبدء الجلسات ودعوات التحدث على المنصّة',
            b3: 'مزامنة تلقائية للمكتبة والمحفظة مع نسخة الويب',
            pwaBtn: 'تثبيت نسخة الويب التقدمية (PWA) مباشرة',
            iosHint: 'على آيفون وآيباد، افتح Safari واضغط مشاركة ثم أضف إلى الشاشة الرئيسية.',
            continueWeb: 'المتابعة في نسخة الويب',
            copiedBtn: 'تم نسخ الرابط لفتحه في متصفح الهاتف',
            copyBtn: 'نسخ الرابط المباشر لفتحه على أندرويد',
          }
        : {
            previewTitle: 'روم‌های برگزیده امشب',
            previewRooms: `${formatNumber(3)} روم باز`,
            r1: 'غرور و تعصب — جین آستن',
            r1Sub: `میزبان: سارا احمدی · ${formatNumber(28)} نفر`,
            r2: 'وقتی نیچه گریست — اروین یالوم',
            r2Sub: `میزبان: سهراب کیانی · ${formatNumber(51)} نفر`,
            footerAria: 'لینک‌های فوتر',
            footerYear: '۱۴۰۵',
            modalTitle: 'نصب و دانلود لایبروم برای اندروید',
            modalPkg: `اپلیکیشن اندروید لایبروم · نسخه ${formatNumber(1)}.${formatNumber(0)}.${formatNumber(0)}`,
            closeAria: 'بستن پنجره دانلود',
            b1: 'اتاق‌های صوتی کم‌مصرف و پشتیبانی از پس‌زمینه',
            b2: 'اعلان‌های لحظه‌ای شروع هم‌نشینی و نوبت تریبون',
            b3: 'همگام‌سازی خودکار کتابخانه و کیف پول با نسخه وب',
            pwaBtn: 'نصب مستقیم نسخه وب‌اپ پیش‌رونده (PWA) روی دستگاه',
            iosHint: 'در آیفون و آیپد، مرورگر Safari را باز کرده و از منوی Share گزینه Add to Home Screen را انتخاب کنید.',
            continueWeb: 'ادامه و اجرا در نسخه وب',
            copiedBtn: 'نشانی نصب در مرورگر گوشی کپی شد',
            copyBtn: 'کپی لینک مستقیم برای باز کردن در گوشی اندروید',
          };

  return (
    <>
      {/* Section 7: Closing Atmospheric CTA Section */}
      <section
        id="install"
        className="relative overflow-hidden pt-16 sm:pt-24 pb-16 border-t border-[#E5DFD3] dark:border-[#2F435C]"
        dir={direction}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[#FAF8F5] via-[#F2EEE5] to-[#E6D7C5]/80 dark:from-[#141B24] dark:via-[#1B2735] dark:to-[#141B24]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-80px] inset-x-0 mx-auto w-[860px] h-[360px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(193,164,107,0.28)_0%,transparent_72%)] blur-2xl -z-10"
        />

        <div className="max-w-[1000px] mx-auto px-4 sm:px-6 text-center">
          <h2
            className="text-2xl sm:text-4xl lg:text-[42px] font-black text-[#26364A] dark:text-[#F5F0E6] leading-[1.3] mb-4"
            style={{ textWrap: 'balance' }}
          >
            {t('landing.closingTitleStart')}{' '}
            <span className="text-[#87672B] dark:text-[#D4BC84]">{t('landing.closingTitleAccent')}</span>{' '}
            {t('landing.closingTitleEnd')}
          </h2>
          <p className="text-sm sm:text-base text-[#4B627F] dark:text-[#9EAAB8] max-w-xl mx-auto mb-8 leading-relaxed">
            {t('landing.closingSubtitle')}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
            <Link
              to="/web"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[18px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-sm font-bold whitespace-nowrap shrink-0 shadow-[0_10px_26px_-6px_rgba(38,54,74,0.3)] transition-transform duration-200 hover:-translate-y-0.5"
            >
              <span>{t('landing.closingOpenWeb')}</span>
              <EnterIcon className="w-4 h-4 stroke-[2.2]" />
            </Link>

            <button
              type="button"
              onClick={onOpenAndroidDownload}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[18px] bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] text-[#26364A] dark:text-[#F5F0E6] text-sm font-bold whitespace-nowrap shrink-0 transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
              <span>{t('landing.closingDownloadAndroid')}</span>
            </button>
          </div>

          {/* Closing Smartphone Preview */}
          <div className="mx-auto w-full max-w-[310px] rounded-t-[40px] bg-[#26364A] dark:bg-[#0D131B] p-2.5 pb-0 shadow-[0_-8px_50px_-14px_rgba(27,39,53,0.35)] border-t border-x border-[#C1A46B]/40">
            <div className="rounded-t-[32px] bg-[#FAF8F5] dark:bg-[#1B2735] px-4 pt-5 pb-6 text-start">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6]">
                  {copy.previewTitle}
                </span>
                <span className="text-[11px] font-bold text-[#87672B] dark:text-[#D4BC84] tabular-nums">
                  {copy.previewRooms}
                </span>
              </div>
              <div className="space-y-2.5">
                <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-3 flex items-center gap-3">
                  <img
                    src="/covers/pride-and-prejudice.jpg"
                    alt={copy.r1}
                    referrerPolicy="no-referrer"
                    className="w-10 h-14 rounded-lg object-cover shrink-0 bg-[#26364A]"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6] truncate">
                      {copy.r1}
                    </p>
                    <p className="text-[11px] text-[#758496] dark:text-[#9EAAB8] mt-0.5 tabular-nums">
                      {copy.r1Sub}
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-3 flex items-center gap-3">
                  <img
                    src="/covers/when-nietzsche-wept.jpg"
                    alt={copy.r2}
                    referrerPolicy="no-referrer"
                    className="w-10 h-14 rounded-lg object-cover shrink-0 bg-[#26364A]"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6] truncate">
                      {copy.r2}
                    </p>
                    <p className="text-[11px] text-[#758496] dark:text-[#9EAAB8] mt-0.5 tabular-nums">
                      {copy.r2Sub}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer
        className="bg-[#FAF8F5] dark:bg-[#141B24] border-t border-[#E5DFD3] dark:border-[#2F435C] py-8"
        dir={direction}
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="xs" alt={t('app.name')} />
            <span className="text-base font-black text-[#26364A] dark:text-[#F5F0E6]">{t('app.name')}</span>
          </div>

          <nav aria-label={copy.footerAria} className="flex flex-wrap items-center justify-center gap-6 text-xs font-bold text-[#4B627F] dark:text-[#9EAAB8]">
            <Link to="/web" className="hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition-colors">
              {t('landing.enterWeb')}
            </Link>
            <Link to="/web/explore" className="hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition-colors">
              {t('nav.exploreLibrary')}
            </Link>
            <Link to="/web/rooms" className="hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition-colors">
              {t('nav.rooms')}
            </Link>
            <Link to="/web/monetization" className="hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition-colors">
              {t('nav.monetization')}
            </Link>
          </nav>

          <p className="text-xs text-[#758496] dark:text-[#9EAAB8]">
            {t('landing.footerCopyright', { year: copy.footerYear })}
          </p>
        </div>
      </footer>

      {/* Android APK & PWA Installation Modal */}
      {isDownloadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141B24]/65 backdrop-blur-xs p-4"
          dir={direction}
          role="dialog"
          aria-modal="true"
          aria-labelledby="android-download-title"
        >
          <div className="w-full max-w-md rounded-[28px] bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] p-6 shadow-2xl text-[#26364A] dark:text-[#F5F0E6]">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <BrandLogo size="md" alt={t('app.name')} />
                <div>
                  <h3 id="android-download-title" className="text-base font-black">
                    {copy.modalTitle}
                  </h3>
                  <p className="text-xs text-[#758496] dark:text-[#9EAAB8] mt-0.5">
                    {copy.modalPkg}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseAndroidDownload}
                aria-label={copy.closeAria}
                className="p-1.5 rounded-xl text-[#758496] hover:text-[#26364A] dark:hover:text-[#F5F0E6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-4 mb-5 space-y-2.5 text-xs text-[#3A4B5F] dark:text-[#DFCBB0]">
              <div className="flex items-center gap-2 font-bold text-[#26364A] dark:text-[#F5F0E6]">
                <CheckCircle2 className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84] shrink-0" />
                <span>{copy.b1}</span>
              </div>
              <div className="flex items-center gap-2 font-bold text-[#26364A] dark:text-[#F5F0E6]">
                <CheckCircle2 className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84] shrink-0" />
                <span>{copy.b2}</span>
              </div>
              <div className="flex items-center gap-2 font-bold text-[#26364A] dark:text-[#F5F0E6]">
                <CheckCircle2 className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84] shrink-0" />
                <span>{copy.b3}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              {isInstallable && !isInstalled && (
                <button
                  type="button"
                  onClick={install}
                  className="w-full py-3 px-4 rounded-xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{copy.pwaBtn}</span>
                </button>
              )}

              {isIOS && (
                <p className="rounded-xl bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-3 text-xs text-[#4B627F] dark:text-[#9EAAB8] leading-relaxed">
                  {copy.iosHint}
                </p>
              )}

              <Link
                to="/web"
                onClick={onCloseAndroidDownload}
                className="w-full py-3 px-4 rounded-xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <span>{copy.continueWeb}</span>
                <EnterIcon className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={handleCopyWebUrl}
                className="w-full py-2.5 px-4 rounded-xl bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] text-[#26364A] dark:text-[#F5F0E6] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {linkCopied ? (
                  <>
                    <Check className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
                    <span>{copy.copiedBtn}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
                    <span>{copy.copyBtn}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

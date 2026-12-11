import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useI18n } from '../../core/i18n/I18nContext';

export const PWAInstallButton: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { t } = useI18n();

  // If already installed as standalone PWA or native, do not render
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop flow
  if (isInstallable) {
    return (
      <button
        onClick={install}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-medium transition shadow-sm ${className}`}
      >
        <Download className="w-3.5 h-3.5" />
        <span>{t('app.installApp')}</span>
      </button>
    );
  }

  // iOS Safari flow
  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E5DFD3] dark:border-[#2F435C] bg-[#FAF8F5] dark:bg-[#1B2735] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium hover:border-[#C1A46B] transition ${className}`}
        >
          <Download className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
          <span>نصب روی iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141B24]/65 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-[28px] bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] p-6 shadow-2xl text-[#26364A] dark:text-[#F5F0E6]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold">نصب روی آیفون / آیپد</h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-lg text-[#758496] hover:text-[#26364A] dark:hover:text-[#F5F0E6]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#4B627F] dark:text-[#9EAAB8] leading-relaxed space-y-2">
                ۱. دکمه <strong>Share</strong> را در نوار پایین مرورگر Safari لمس کنید.<br />
                ۲. به پایین اسکرول کرده و گزینه <strong>Add to Home Screen</strong> را انتخاب فرمایید.
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-xl bg-[#26364A] dark:bg-[#C1A46B] py-2 text-xs font-bold text-[#FAF8F5] dark:text-[#141B24] hover:opacity-90 transition"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

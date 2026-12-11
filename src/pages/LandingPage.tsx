import React, { useEffect, useState } from 'react';
import { LandingTopBar } from '../components/landing/LandingTopBar';
import { LandingHero } from '../components/landing/LandingHero';
import { LandingShowcaseSections } from '../components/landing/LandingShowcaseSections';
import { LandingPricingAndProof } from '../components/landing/LandingPricingAndProof';
import { LandingClosingAndModal } from '../components/landing/LandingClosingAndModal';
import { useI18n } from '../core/i18n/I18nContext';

export const LandingPage: React.FC = () => {
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const { locale, direction, t } = useI18n();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = t('landing.pageTitle');
    return () => {
      document.title = previousTitle;
    };
  }, [locale, t]);

  return (
    <div
      dir={direction}
      lang={locale}
      className="min-h-screen bg-[#FAF8F5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] selection:bg-[#C1A46B]/30 selection:text-[#26364A] dark:selection:text-[#F5F0E6]"
    >
      <LandingTopBar />
      <main>
        <LandingHero onOpenAndroidDownload={() => setIsDownloadModalOpen(true)} />
        <LandingShowcaseSections />
        <LandingPricingAndProof />
        <LandingClosingAndModal
          isDownloadModalOpen={isDownloadModalOpen}
          onOpenAndroidDownload={() => setIsDownloadModalOpen(true)}
          onCloseAndroidDownload={() => setIsDownloadModalOpen(false)}
        />
      </main>
    </div>
  );
};

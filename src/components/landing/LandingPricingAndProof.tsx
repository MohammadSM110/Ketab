import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ArrowUpLeft, ArrowUpRight, Quote } from 'lucide-react';
import { useI18n, getDictionaryList } from '../../core/i18n/I18nContext';
import { resolveRegionalPricing } from '../../core/config/pricing.config';
import { formatUsdPrice } from '../../utils/localeFormat';

type BillingCycle = 'monthly' | 'annual';

export const LandingPricingAndProof: React.FC = () => {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const { locale, direction, isRtl, t, formatNumber } = useI18n();

  const regionalPricing = resolveRegionalPricing(locale);
  const isUsd = regionalPricing.currency === 'USD';
  const EnterIcon = isRtl ? ArrowUpLeft : ArrowUpRight;

  const tiers = [
    {
      id: 'free-reader' as const,
      name: t('landing.plansTiers.freeName'),
      subtitle: t('landing.plansTiers.freeSubtitle'),
      ctaLabel: t('landing.plansTiers.freeCta'),
      ctaTo: '/web',
      features: getDictionaryList(locale, 'landing.plansTiers.freeFeatures'),
      config: regionalPricing.tiers['free-reader'],
    },
    {
      id: 'plus-reader' as const,
      name: t('landing.plansTiers.plusName'),
      subtitle: t('landing.plansTiers.plusSubtitle'),
      featuredNote: t('landing.plansTiers.plusFeaturedNote'),
      ctaLabel: t('landing.plansTiers.plusCta'),
      ctaTo: '/web/rooms',
      features: getDictionaryList(locale, 'landing.plansTiers.plusFeatures'),
      config: regionalPricing.tiers['plus-reader'],
    },
    {
      id: 'host-pro' as const,
      name: t('landing.plansTiers.hostName'),
      subtitle: t('landing.plansTiers.hostSubtitle'),
      ctaLabel: t('landing.plansTiers.hostCta'),
      ctaTo: '/web/monetization',
      features: getDictionaryList(locale, 'landing.plansTiers.hostFeatures'),
      config: regionalPricing.tiers['host-pro'],
    },
  ];

  const testimonials =
    locale === 'en'
      ? [
          {
            quote:
              'Before LibRoom, discussions around novels like White Nights were buried in text comment threads. Here, gathering around a book in live audio brings back the warmth of an independent bookshop salon.',
            name: 'Niloofar Farhadi',
            role: 'Literary Book Club Host',
            avatar: '/avatars/avatar-03.png',
          },
          {
            quote:
              'The Plus Reader pass lets me drop into every philosophy and classic literature salon without buying individual tickets. Stage etiquette and sound clarity are genuinely top-tier.',
            name: 'Amirhossein Moradi',
            role: 'Literature Researcher & Active Listener',
            avatar: '/avatars/avatar-06.png',
          },
          {
            quote:
              'As a critic and audio essayist, transparent payouts per verified listening minute and ticketed salons have given me a sustainable reason to craft deeper book analyses.',
            name: 'Sohrab Kiani',
            role: 'Translator & Literary Critique Host',
            avatar: '/avatars/avatar-08.png',
          },
        ]
      : locale === 'ar'
        ? [
            {
              quote:
                'قبل لايبروم كانت نقاشات الروايات مثل الليالي البيضاء محصورة في التعليقات النصية. هنا نجتمع ليلاً حول كتاب واحد بصوت حقيقي يعيد أجواء الصالونات الأدبية الدافئة.',
              name: 'نيلوفر فرهادي',
              role: 'مضيفة نادي قراءة أدبي',
              avatar: '/avatars/avatar-03.png',
            },
            {
              quote:
                'اشتراك القارئ المميّز أتاح لي دخول جميع مجالس الفلسفة والأدب المتخصصة دون شراء تذاكر منفصلة. نقاء الصوت ونظام المنصّة استثنائيان فعلاً.',
              name: 'أميرحسين مرادي',
              role: 'باحث أدبي ومستمع نشط',
              avatar: '/avatars/avatar-06.png',
            },
            {
              quote:
                'بصفتي ناقداً ومقدّماً للتحليلات الصوتية، وفّر لي لايبروم عوائد شفافة مقابل دقائق الاستماع الحقيقية ودافعاً رائعاً لإنتاج محتوى أدبي عميق.',
              name: 'سهراب كياني',
              role: 'مترجم ومضيف مجالس النقد الأدبي',
              avatar: '/avatars/avatar-08.png',
            },
          ]
        : [
            {
              quote:
                'پیش از لایبروم، گفتگو درباره رمان‌هایی مثل شب‌های روشن فقط در حاشیه شبکه‌های متنی می‌ماند. اینجا شب‌ها دور یک کتاب جمع می‌شویم و صدای واقعی خواننده‌ها حس کتاب‌فروشی‌های قدیمی را زنده کرده است.',
              name: 'نیلوفر فرهادی',
              role: 'میزبان باشگاه کتاب‌خوانی شیراز',
              avatar: '/avatars/avatar-03.png',
            },
            {
              quote:
                'اشتراک کتاب‌خوان ویژه باعث شد بدون دغدغه پرداخت بلیت‌های جداگانه، در همه روم‌های تخصصی فلسفه و ادبیات شرکت کنم. کیفیت صدای اتاق‌ها و نظم تریبون‌ها واقعاً کم‌نظیر است.',
              name: 'امیرحسین مرادی',
              role: 'پژوهشگر ادبیات و شنونده فعال',
              avatar: '/avatars/avatar-06.png',
            },
            {
              quote:
                'به‌عنوان منتقد و راوی تحلیل کتاب، امکان درآمدزایی شفاف از دقایق شنیده‌شده و برگزاری هم‌نشینی‌های تخصصی در لایبروم انگیزه فوق‌العاده‌ای برای تولید محتوای عمیق ایجاد کرده است.',
              name: 'سهراب کیانی',
              role: 'مترجم و میزبان روم‌های نقد ادبی',
              avatar: '/avatars/avatar-08.png',
            },
          ];

  return (
    <div dir={direction}>
      {/* Section 5: 3-Column Membership & Host Earning Plans */}
      <section
        id="plans"
        className="py-16 sm:py-24 bg-[#F2EEE5]/65 dark:bg-[#141B24] border-y border-[#E5DFD3]/70 dark:border-[#2F435C]/70"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2
              className="text-2xl sm:text-4xl font-black text-[#26364A] dark:text-[#F5F0E6] mb-3"
              style={{ textWrap: 'balance' }}
            >
              {t('landing.plansTitleStart')}{' '}
              <span className="text-[#87672B] dark:text-[#D4BC84]">{t('landing.plansTitleAccent')}</span>
            </h2>
            <p className="text-sm sm:text-base text-[#4B627F] dark:text-[#9EAAB8] mb-3">
              {t('landing.plansSubtitle')}
            </p>
            <p className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84] mb-6">
              {isUsd ? t('landing.plansRegionalNoteIntl') : t('landing.plansRegionalNoteIr')}
            </p>

            {/* Billing Cadence Segmented Toggle */}
            <div
              role="group"
              aria-label={t('landing.plansBillingAria')}
              className="inline-flex items-center p-1 rounded-2xl bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C]"
            >
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  billingCycle === 'monthly'
                    ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
                    : 'text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
                }`}
              >
                {t('landing.plansMonthly')}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  billingCycle === 'annual'
                    ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
                    : 'text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
                }`}
              >
                {t('landing.plansAnnual')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {tiers.map((tier) => {
              const displayedPrice =
                billingCycle === 'annual'
                  ? tier.config.annualMonthlyPrice
                  : tier.config.monthlyPrice;
              const isFeatured = Boolean(tier.config.featured);

              const formattedMainPrice =
                displayedPrice === 0
                  ? t('landing.plansFreeLabel')
                  : isUsd
                    ? formatUsdPrice(displayedPrice)
                    : formatNumber(displayedPrice);

              const annualTotalStr = isUsd
                ? formatUsdPrice(tier.config.annualBilledTotal)
                : formatNumber(tier.config.annualBilledTotal);

              return (
                <div
                  key={tier.id}
                  className={`rounded-[28px] p-6 sm:p-7 flex flex-col justify-between transition-transform duration-200 ${
                    isFeatured
                      ? 'bg-[#26364A] dark:bg-[#1E2E42] text-[#FAF8F5] border-2 border-[#C1A46B] shadow-[0_24px_54px_-14px_rgba(27,39,53,0.4)]'
                      : 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#26364A] dark:text-[#F5F0E6] border border-[#E5DFD3] dark:border-[#2F435C]'
                  }`}
                >
                  <div>
                    <div className="mb-4">
                      {tier.featuredNote && (
                        <p className="text-xs font-bold text-[#D4BC84] mb-2">
                          {tier.featuredNote}
                        </p>
                      )}
                      <h3 className="text-xl font-black mb-1.5">{tier.name}</h3>
                      <p
                        className={`text-xs sm:text-sm leading-relaxed ${
                          isFeatured
                            ? 'text-[#DFCBB0]'
                            : 'text-[#4B627F] dark:text-[#9EAAB8]'
                        }`}
                      >
                        {tier.subtitle}
                      </p>
                    </div>

                    <div
                      className={`pb-5 mb-5 border-b ${
                        isFeatured
                          ? 'border-[#3A4E66]'
                          : 'border-[#E5DFD3] dark:border-[#2F435C]'
                      }`}
                    >
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-black tabular-nums">
                          {formattedMainPrice}
                        </span>
                        {displayedPrice > 0 && (
                          <span
                            className={`text-xs font-bold ${
                              isFeatured
                                ? 'text-[#D4BC84]'
                                : 'text-[#87672B] dark:text-[#D4BC84]'
                            }`}
                          >
                            {isUsd ? t('landing.plansPerMonthUsd') : t('landing.plansPerMonthToman')}
                          </span>
                        )}
                      </div>
                      {displayedPrice > 0 && billingCycle === 'annual' && (
                        <p
                          className={`text-[11px] mt-1 tabular-nums ${
                            isFeatured
                              ? 'text-[#9EAAB8]'
                              : 'text-[#758496] dark:text-[#9EAAB8]'
                          }`}
                        >
                          {isUsd
                            ? t('landing.plansAnnualCalcUsd', { total: annualTotalStr })
                            : t('landing.plansAnnualCalcToman', { total: annualTotalStr })}
                        </p>
                      )}
                    </div>

                    <ul className="space-y-3 mb-8">
                      {tier.features.map((feature, idx) => (
                        <li key={feature} className="flex items-start gap-2.5 text-xs sm:text-sm">
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isFeatured
                                ? 'text-[#D4BC84]'
                                : 'text-[#87672B] dark:text-[#D4BC84]'
                            }`}
                          />
                          <span
                            className={`leading-relaxed ${
                              idx === 0 && (tier.id === 'plus-reader' || tier.id === 'host-pro')
                                ? 'font-bold'
                                : ''
                            }`}
                          >
                            {feature}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={tier.ctaTo}
                    className={`w-full py-3 px-4 rounded-[16px] text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                      isFeatured
                        ? 'bg-[#C1A46B] hover:bg-[#D4BC84] text-[#141B24]'
                        : 'bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#2F435C] dark:hover:bg-[#3A4E66] text-[#FAF8F5]'
                    }`}
                  >
                    <span>{tier.ctaLabel}</span>
                    <EnterIcon className="w-4 h-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 6: Reader & Host Testimonials */}
      <section id="testimonials" className="py-16 sm:py-24 bg-[#FAF8F5] dark:bg-[#141B24]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2
              className="text-2xl sm:text-4xl font-black text-[#26364A] dark:text-[#F5F0E6] mb-3"
              style={{ textWrap: 'balance' }}
            >
              {t('landing.testimonialsTitleStart')}{' '}
              <span className="text-[#87672B] dark:text-[#D4BC84]">
                {t('landing.testimonialsTitleAccent')}
              </span>{' '}
              {t('landing.testimonialsTitleEnd')}
            </h2>
            <p className="text-sm sm:text-base text-[#4B627F] dark:text-[#9EAAB8]">
              {t('landing.testimonialsSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((item) => (
              <article
                key={item.name}
                className="rounded-[28px] bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] p-6 sm:p-7 flex flex-col justify-between"
              >
                <div>
                  <Quote className="w-6 h-6 text-[#C1A46B] mb-4" aria-hidden="true" />
                  <p className="text-sm text-[#3A4B5F] dark:text-[#DFCBB0]/90 leading-[1.85] mb-6">
                    {locale === 'en' ? `"${item.quote}"` : `«${item.quote}»`}
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-[#E5DFD3]/70 dark:border-[#2F435C]/70">
                  <img
                    src={item.avatar}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover bg-[#EAE4D8] border border-[#C1A46B]/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6] truncate">
                      {item.name}
                    </div>
                    <div className="text-xs text-[#758496] dark:text-[#9EAAB8] truncate">
                      {item.role}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

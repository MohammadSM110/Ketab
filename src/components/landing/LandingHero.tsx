import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpLeft,
  ArrowUpRight,
  Download,
  Mic,
  Hand,
  Headphones,
  Users,
} from 'lucide-react';
import { useI18n } from '../../core/i18n/I18nContext';
import { BrandLogo } from '../ui/BrandLogo';

interface LandingHeroProps {
  onOpenAndroidDownload: () => void;
}

export const LandingHero: React.FC<LandingHeroProps> = ({ onOpenAndroidDownload }) => {
  const [handRaised, setHandRaised] = useState(false);
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const EnterIcon = isRtl ? ArrowUpLeft : ArrowUpRight;

  const copy =
    locale === 'en'
      ? {
          eyebrow: 'Global Voice Salon for Book Lovers · Live Rooms, Verified Books, Creator Earnings',
          titleStart: 'Books come alive when',
          titleAccent: 'readers speak together',
          desc: 'On LibRoom, every book opens a live literary salon. Join thoughtful readers, share your critique on the live voice stage, or host your own book club.',
          enterWeb: 'Enter Web App',
          downloadAndroid: 'Download for Android',
          weeklyPulse: 'Weekly discussion pulse',
          minutesUnit: 'salon mins',
          activeNowTitle: 'Active readers right now',
          listenerAlt: (n: string) => `Reader ${n}`,
          liveListeners: 'live listeners',
          mockupHeader: 'LibRoom · Live Room',
          peopleCount: (n: string) => `${n} people`,
          bookCategory: 'Psychology & Literary Fiction',
          bookCoverAlt: 'White Nights book cover',
          bookTitle: 'White Nights — Chapter Three Reading',
          bookAuthor: 'Fyodor Dostoevsky · Curated Edition',
          onStage: 'On the voice stage',
          speakersCount: (n: string) => `${n} speakers`,
          handRaisedLabel: 'Speak request sent',
          handRaiseLabel: 'Raise hand to speak',
          trendingTopics: 'Trending topics today',
          t1: 'Literary Fiction',
          t2: 'Philosophy & Ideas',
          t3: 'Psychology',
          blindOwlAlt: 'The Blind Owl book cover',
          blindOwlTitle: 'The Blind Owl · Tonight 21:00',
          blindOwlSub: 'Sadegh Hedayat · Featured Room',
          speakers: [
            { name: 'Sara Ahmadi', role: 'Host', avatar: '/avatars/avatar-01.png', speaking: true },
            { name: 'Ali Rezaei', role: 'Critic', avatar: '/avatars/avatar-02.png', speaking: false },
            { name: 'Maryam Kazemi', role: 'Reader', avatar: '/avatars/avatar-03.png', speaking: true },
            { name: 'Kianoush Nouri', role: 'Reader', avatar: '/avatars/avatar-04.png', speaking: false },
          ],
        }
      : locale === 'ar'
        ? {
            eyebrow: 'الصالون الصوتي لعشّاق الكتب · غرف حيّة، كتب موثّقة، أرباح للمضيفين',
            titleStart: 'صوت الكتب الحيّ، ولقاء',
            titleAccent: 'أهل القراءة',
            desc: 'في لايبروم، لكل كتاب غرفة حوار صوتي حيّة. اجلس مع قرّاء يشاركونك الذوق، وشارك قراءتك على المنصّة أو أدر ناديك الأدبي.',
            enterWeb: 'دخول نسخة الويب',
            downloadAndroid: 'تحميل تطبيق أندرويد',
            weeklyPulse: 'زخم الحوارات الأسبوعية',
            minutesUnit: 'دقيقة حوار',
            activeNowTitle: 'القرّاء النشطون الآن',
            listenerAlt: (n: string) => `قارئ ${n}`,
            liveListeners: 'مستمع مباشر',
            mockupHeader: 'لايبروم · غرفة حيّة',
            peopleCount: (n: string) => `${n} مشاركاً`,
            bookCategory: 'علم النفس والأدب الروائي',
            bookCoverAlt: 'غلاف كتاب الليالي البيضاء',
            bookTitle: 'الليالي البيضاء — قراءة الفصل الثالث',
            bookAuthor: 'فيودور دوستويفسكي · طبعة أدبية',
            onStage: 'على منصّة الحوار',
            speakersCount: (n: string) => `${n} متحدثين`,
            handRaisedLabel: 'تم إرسال طلب التحدث',
            handRaiseLabel: 'رفع اليد للتحدث',
            trendingTopics: 'أبرز الموضوعات اليوم',
            t1: 'الأدب الروائي',
            t2: 'الفلسفة والفكر',
            t3: 'علم النفس',
            blindOwlAlt: 'غلاف كتاب البومة العمياء',
            blindOwlTitle: 'البومة العمياء · الليلة ٢١:٠٠',
            blindOwlSub: 'صادق هدايت · غرفة مميزة',
            speakers: [
              { name: 'سارة أحمدي', role: 'مضيفة', avatar: '/avatars/avatar-01.png', speaking: true },
              { name: 'علي رضائي', role: 'ناقد', avatar: '/avatars/avatar-02.png', speaking: false },
              { name: 'مريم كاظمي', role: 'قارئة', avatar: '/avatars/avatar-03.png', speaking: true },
              { name: 'كيانوش نوري', role: 'قارئ', avatar: '/avatars/avatar-04.png', speaking: false },
            ],
          }
        : {
            eyebrow: 'پاتوق صوتی کتاب‌خوانان · اتاق‌های زنده، کتاب‌های تاییدشده، درآمدزایی میزبانان',
            titleStart: 'صدای زنده کتاب‌ها، هم‌نشینی با',
            titleAccent: 'اهل خواندن',
            desc: 'در لایبروم، هر کتاب یک روم گفتگوی زنده دارد. کنار خوانندگان هم‌ذوق بنشینید، نقد و برداشت خود را روی تریبون صوتی به اشتراک بگذارید یا باشگاه کتاب خودتان را میزبانی کنید.',
            enterWeb: 'ورود به نسخه وب',
            downloadAndroid: 'دانلود نسخه اندروید',
            weeklyPulse: 'پویایی گفتگوهای هفته',
            minutesUnit: 'دقیقه هم‌نشینی',
            activeNowTitle: 'هم‌نشینان فعال همین لحظه',
            listenerAlt: (n: string) => `هم‌نشین ${n}`,
            liveListeners: 'شنونده زنده',
            mockupHeader: 'لایبروم · روم زنده',
            peopleCount: (n: string) => `${n} نفر`,
            bookCategory: 'روان‌شناسی و ادبیات داستانی',
            bookCoverAlt: 'جلد کتاب شب‌های روشن',
            bookTitle: 'شب‌های روشن — خوانش فصل سوم',
            bookAuthor: 'فئودور داستایفسکی · ترجمه سروش حبیبی',
            onStage: 'روی تریبون گفتگو',
            speakersCount: (n: string) => `${n} سخنران`,
            handRaisedLabel: 'درخواست صحبت ثبت شد',
            handRaiseLabel: 'بالا بردن دست',
            trendingTopics: 'موضوعات پرطرفدار امروز',
            t1: 'ادبیات داستانی',
            t2: 'فلسفه و اندیشه',
            t3: 'روان‌شناسی',
            blindOwlAlt: 'جلد کتاب بوف کور',
            blindOwlTitle: 'بوف کور · امشب ۲۱:۰۰',
            blindOwlSub: 'صادق هدایت · اتاق ویژه',
            speakers: [
              { name: 'سارا احمدی', role: 'میزبان', avatar: '/avatars/avatar-01.png', speaking: true },
              { name: 'علی رضایی', role: 'منتقد', avatar: '/avatars/avatar-02.png', speaking: false },
              { name: 'مریم کاظمی', role: 'خواننده', avatar: '/avatars/avatar-03.png', speaking: true },
              { name: 'کیانوش نوری', role: 'خواننده', avatar: '/avatars/avatar-04.png', speaking: false },
            ],
          };

  return (
    <section
      className="relative overflow-hidden pt-10 sm:pt-14 pb-16 sm:pb-24 border-b border-[#E5DFD3]/70 dark:border-[#2F435C]/70"
      dir={direction}
    >
      {/* Atmospheric Literary Horizon Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[#EAE1D0] via-[#F2EEE5] to-[#FAF8F5] dark:from-[#1B2735] dark:via-[#141B24] dark:to-[#141B24]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-120px] inset-x-0 mx-auto w-[960px] h-[540px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(193,164,107,0.28)_0%,rgba(242,238,229,0.12)_52%,transparent_75%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(193,164,107,0.14)_0%,rgba(27,39,53,0.22)_52%,transparent_75%)] blur-2xl -z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-[#FAF8F5] dark:from-[#141B24] to-transparent -z-10"
      />

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Asymmetric Hero Header Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end mb-12 sm:mb-16">
          <div className="lg:col-span-7">
            <p className="text-xs sm:text-sm font-bold text-[#87672B] dark:text-[#D4BC84] mb-3 tracking-wide">
              {copy.eyebrow}
            </p>
            <h1
              className="text-3xl sm:text-5xl lg:text-[54px] font-black text-[#26364A] dark:text-[#F5F0E6] leading-[1.2] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              {copy.titleStart}{' '}
              <span className="text-[#87672B] dark:text-[#D4BC84]">{copy.titleAccent}</span>
            </h1>
          </div>

          <div className="lg:col-span-5 flex flex-col items-start lg:pb-1">
            <p className="text-sm sm:text-base text-[#4B627F] dark:text-[#9EAAB8] leading-[1.85] mb-6 max-w-lg">
              {copy.desc}
            </p>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <Link
                to="/web"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[18px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-sm font-bold whitespace-nowrap shrink-0 shadow-[0_8px_24px_-4px_rgba(38,54,74,0.28)] dark:shadow-[0_8px_24px_-4px_rgba(193,164,107,0.3)] transition-all duration-200 hover:-translate-y-0.5"
              >
                <span>{copy.enterWeb}</span>
                <EnterIcon className="w-4 h-4 stroke-[2.2]" />
              </Link>

              <button
                type="button"
                onClick={onOpenAndroidDownload}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[18px] bg-[#FFFFFF]/90 dark:bg-[#1B2735]/90 border border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] text-[#26364A] dark:text-[#F5F0E6] text-sm font-bold whitespace-nowrap shrink-0 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <Download className="w-4 h-4 stroke-[2] text-[#87672B] dark:text-[#D4BC84]" />
                <span>{copy.downloadAndroid}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Centerpiece Composition: Phone Showcase + Floating Literary Cards */}
        <div className="relative flex items-center justify-center pt-2 pb-4">
          <div className="relative w-full max-w-[980px] flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-0">
            {/* Floating Start Satellite Cards */}
            <div className="hidden lg:flex flex-col gap-5 w-[250px] me-[-28px] z-20 translate-y-4">
              {/* Card 1: Listening Momentum Sparkline */}
              <div className="rounded-[24px] bg-[#FFFFFF]/92 dark:bg-[#1B2735]/95 backdrop-blur-md border border-[#E5DFD3] dark:border-[#2F435C] p-4 shadow-[0_14px_34px_-8px_rgba(38,54,74,0.12)]">
                <div className="flex items-center justify-between text-xs text-[#758496] dark:text-[#9EAAB8] mb-2">
                  <span className="font-bold text-[#26364A] dark:text-[#F5F0E6]">{copy.weeklyPulse}</span>
                  <span className="tabular-nums text-[#87672B] dark:text-[#D4BC84] font-bold">
                    +{formatNumber(28)}%
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 mb-3">
                  <span className="text-xl font-black text-[#26364A] dark:text-[#F5F0E6] tabular-nums">
                    {formatNumber(12480)}
                  </span>
                  <span className="text-xs text-[#758496] dark:text-[#9EAAB8]">{copy.minutesUnit}</span>
                </div>
                <svg
                  viewBox="0 0 180 44"
                  className="w-full h-10 overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="kgSparkGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C1A46B" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#C1A46B" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 36 C25 32, 35 18, 60 22 C85 26, 95 10, 120 14 C145 18, 158 6, 180 4 L180 44 L0 44 Z"
                    fill="url(#kgSparkGradient)"
                  />
                  <path
                    d="M0 36 C25 32, 35 18, 60 22 C85 26, 95 10, 120 14 C145 18, 158 6, 180 4"
                    fill="none"
                    stroke="#C1A46B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              {/* Card 2: Active Book Club Voices */}
              <div className="rounded-[24px] bg-[#FFFFFF]/92 dark:bg-[#1B2735]/95 backdrop-blur-md border border-[#E5DFD3] dark:border-[#2F435C] p-4 shadow-[0_14px_34px_-8px_rgba(38,54,74,0.12)]">
                <p className="text-xs text-[#758496] dark:text-[#9EAAB8] mb-2.5">
                  {copy.activeNowTitle}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex -space-x-2.5 rtl:space-x-reverse">
                    {['/avatars/avatar-05.png', '/avatars/avatar-06.png', '/avatars/avatar-07.png', '/avatars/avatar-08.png'].map(
                      (src, idx) => (
                        <img
                          key={src}
                          src={src}
                          alt={copy.listenerAlt(formatNumber(idx + 1))}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover ring-2 ring-[#FAF8F5] dark:ring-[#1B2735] bg-[#EAE4D8]"
                        />
                      )
                    )}
                  </div>
                  <div className="text-end">
                    <div className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6] tabular-nums">
                      {formatNumber(184)}+
                    </div>
                    <div className="text-[11px] text-[#758496] dark:text-[#9EAAB8]">{copy.liveListeners}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Central Smartphone Mockup */}
            <div className="relative z-10 w-[300px] sm:w-[324px] rounded-[42px] bg-[#26364A] dark:bg-[#0D131B] p-2.5 shadow-[0_32px_70px_-14px_rgba(27,39,53,0.38)] border border-[#C1A46B]/40">
              <div
                aria-hidden="true"
                className="mx-auto mb-2 mt-1 w-20 h-4 rounded-full bg-[#141B24] flex items-center justify-center"
              >
                <span className="w-8 h-1 rounded-full bg-[#3A4E66]" />
              </div>

              <div className="rounded-[32px] bg-[#FAF8F5] dark:bg-[#1B2735] overflow-hidden border border-[#E5DFD3]/60 dark:border-[#2F435C]/80 px-4 pt-4 pb-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <BrandLogo size="xs" alt="LibRoom" className="!w-7 !h-7 !rounded-lg" />
                    <span className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6]">
                      {copy.mockupHeader}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#87672B] dark:text-[#D4BC84] tabular-nums">
                    {copy.peopleCount(formatNumber(42))}
                  </span>
                </div>

                {/* Featured Book inside Live Room */}
                <div className="rounded-[22px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-3.5 mb-4 flex items-center gap-3">
                  <img
                    src="/covers/white-nights.jpg"
                    alt={copy.bookCoverAlt}
                    referrerPolicy="no-referrer"
                    className="w-14 h-20 rounded-xl object-cover shadow-md shrink-0 bg-[#26364A]"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#87672B] dark:text-[#D4BC84] font-bold mb-0.5">
                      {copy.bookCategory}
                    </p>
                    <h2 className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6] truncate">
                      {copy.bookTitle}
                    </h2>
                    <p className="text-[11px] text-[#4B627F] dark:text-[#9EAAB8] mt-1 truncate">
                      {copy.bookAuthor}
                    </p>
                  </div>
                </div>

                {/* Live Stage Speakers */}
                <div className="mb-4">
                  <div className="flex items-center justify-between text-[11px] text-[#758496] dark:text-[#9EAAB8] mb-2.5">
                    <span>{copy.onStage}</span>
                    <span className="tabular-nums">{copy.speakersCount(formatNumber(4))}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {copy.speakers.map((speaker) => (
                      <div key={speaker.name} className="flex flex-col items-center text-center">
                        <div
                          className={`relative p-0.5 rounded-full ${
                            speaker.speaking
                              ? 'ring-2 ring-[#C1A46B] ring-offset-2 ring-offset-[#FAF8F5] dark:ring-offset-[#1B2735]'
                              : 'border border-[#E5DFD3] dark:border-[#2F435C]'
                          }`}
                        >
                          <img
                            src={speaker.avatar}
                            alt={speaker.name}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-full object-cover bg-[#EAE4D8]"
                          />
                          {speaker.speaking && (
                            <span
                              aria-hidden="true"
                              className="absolute -bottom-0.5 -end-0.5 w-4 h-4 rounded-full bg-[#26364A] dark:bg-[#C1A46B] flex items-center justify-center"
                            >
                              <Mic className="w-2.5 h-2.5 text-[#FAF8F5] dark:text-[#141B24]" />
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-bold text-[#26364A] dark:text-[#F5F0E6] mt-1.5 truncate w-full">
                          {speaker.name.split(' ')[0]}
                        </span>
                        <span className="text-[9px] text-[#758496] dark:text-[#9EAAB8]">
                          {speaker.role}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Interactive Room Controls Bar */}
                <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] px-3 py-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setHandRaised((prev) => !prev)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      handRaised
                        ? 'bg-[#C1A46B] text-[#141B24]'
                        : 'bg-[#F2EEE5] dark:bg-[#1B2735] text-[#26364A] dark:text-[#F5F0E6] hover:bg-[#EAE1D0]'
                    }`}
                  >
                    <Hand className="w-3.5 h-3.5" />
                    <span>{handRaised ? copy.handRaisedLabel : copy.handRaiseLabel}</span>
                  </button>
                  <div className="w-9 h-9 rounded-xl bg-[#FAF6EE] dark:bg-[#26364A] flex items-center justify-center text-[#87672B] dark:text-[#D4BC84]">
                    <Headphones className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </div>

            {/* Floating End Satellite Card: Literary Topic Share Ring */}
            <div className="hidden lg:flex flex-col gap-5 w-[248px] ms-[-28px] z-20 -translate-y-4">
              <div className="rounded-[24px] bg-[#FFFFFF]/92 dark:bg-[#1B2735]/95 backdrop-blur-md border border-[#E5DFD3] dark:border-[#2F435C] p-4 shadow-[0_14px_34px_-8px_rgba(38,54,74,0.12)]">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                    {copy.trendingTopics}
                  </span>
                  <Users className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
                </div>

                <div className="flex items-center gap-3">
                  <svg viewBox="0 0 64 64" className="w-16 h-16 shrink-0" aria-hidden="true">
                    <circle cx="32" cy="32" r="22" fill="none" stroke="#E5DFD3" strokeWidth="8" />
                    <circle
                      cx="32"
                      cy="32"
                      r="22"
                      fill="none"
                      stroke="#26364A"
                      strokeWidth="8"
                      strokeDasharray="66 138"
                      strokeDashoffset="0"
                      transform="rotate(-90 32 32)"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="22"
                      fill="none"
                      stroke="#C1A46B"
                      strokeWidth="8"
                      strokeDasharray="44 138"
                      strokeDashoffset="-68"
                      transform="rotate(-90 32 32)"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="22"
                      fill="none"
                      stroke="#758496"
                      strokeWidth="8"
                      strokeDasharray="24 138"
                      strokeDashoffset="-114"
                      transform="rotate(-90 32 32)"
                    />
                  </svg>

                  <div className="space-y-1.5 text-[11px] flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#26364A] dark:text-[#F5F0E6] truncate">{copy.t1}</span>
                      <span className="font-bold text-[#26364A] dark:text-[#F5F0E6] tabular-nums">
                        {formatNumber(48)}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#87672B] dark:text-[#D4BC84] truncate">{copy.t2}</span>
                      <span className="font-bold text-[#87672B] dark:text-[#D4BC84] tabular-nums">
                        {formatNumber(32)}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#4B627F] dark:text-[#9EAAB8] truncate">{copy.t3}</span>
                      <span className="font-bold text-[#4B627F] dark:text-[#9EAAB8] tabular-nums">
                        {formatNumber(20)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Catalog Peek Card */}
              <div className="rounded-[24px] bg-[#FFFFFF]/92 dark:bg-[#1B2735]/95 backdrop-blur-md border border-[#E5DFD3] dark:border-[#2F435C] p-4 shadow-[0_14px_34px_-8px_rgba(38,54,74,0.12)] flex items-center gap-3">
                <img
                  src="/covers/the-blind-owl.jpg"
                  alt={copy.blindOwlAlt}
                  referrerPolicy="no-referrer"
                  className="w-10 h-14 rounded-lg object-cover shrink-0 shadow-sm bg-[#26364A]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6] truncate">
                    {copy.blindOwlTitle}
                  </p>
                  <p className="text-[11px] text-[#758496] dark:text-[#9EAAB8] mt-0.5 truncate">
                    {copy.blindOwlSub}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

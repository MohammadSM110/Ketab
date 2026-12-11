import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  BookOpen,
  CalendarClock,
  ShieldCheck,
  Bell,
  BellRing,
  CheckCircle2,
  Wallet,
  ArrowUpLeft,
  ArrowUpRight,
} from 'lucide-react';
import { useI18n } from '../../core/i18n/I18nContext';
import { BrandLogo } from '../ui/BrandLogo';

interface InstantRoomPreview {
  id: string;
  bookTitle: string;
  author: string;
  hostName: string;
  cover: string;
  statusLabel: string;
  accessLabel: string;
  listeners: number;
}

export const LandingShowcaseSections: React.FC = () => {
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const [selectedRoomId, setSelectedRoomId] = useState<string>('white-nights');
  const [followedScheduleIds, setFollowedScheduleIds] = useState<Record<string, boolean>>({
    'sched-1': true,
  });
  const [stageMicRequest, setStageMicRequest] = useState(false);

  const EnterIcon = isRtl ? ArrowUpLeft : ArrowUpRight;

  const data =
    locale === 'en'
      ? {
          statementStart: 'From discovering a book to deep shared reflection —',
          statementAccent: 'live literary conversation',
          statementEnd: 'has never felt this intimate and effortless.',
          libraryHeading: 'Gathering Library',
          libraryCount: `${formatNumber(21)} curated titles`,
          shelfBooks: [
            {
              title: 'One Hundred Years of Solitude',
              author: 'Gabriel García Márquez',
              cover: '/covers/hundred-years-of-solitude.jpg',
              rooms: '3 active rooms',
            },
            {
              title: "Man's Search for Meaning",
              author: 'Viktor Frankl',
              cover: '/covers/mans-search-for-meaning.jpg',
              rooms: '2 active rooms',
            },
            {
              title: 'The Alchemist',
              author: 'Paulo Coelho',
              cover: '/covers/the-alchemist.jpg',
              rooms: '1 room tonight',
            },
          ],
          stagePreviewActive: 'Ready to join the voice stage',
          stagePreviewIdle: 'Preview stage presence',
          capHeading: 'Designed for calm focus, built for deep dialogue',
          capDesc:
            'LibRoom brings every tool of a modern literary salon—from book discovery and audio critiques to structured live book clubs—into one refined, distraction-free space.',
          capabilities: [
            {
              icon: Mic,
              title: 'Crystal-Clear Live Voice Stage',
              description:
                'Stable real-time audio dialogue with speaker queue management and one-tap hand raising.',
            },
            {
              icon: BookOpen,
              title: 'Verified Book Catalog',
              description:
                'Every gathering links directly to verified book metadata, edition details, and literary topics.',
            },
            {
              icon: CalendarClock,
              title: 'Scheduling & Smart Reminders',
              description:
                'Follow upcoming salons and receive timely alerts before sessions open on Web or Android.',
            },
            {
              icon: ShieldCheck,
              title: 'Authoritative Host Controls',
              description:
                'Complete stage moderation tools to invite speakers, manage mics, and keep discussions respectful.',
            },
          ],
          livePreviewHeading: 'Smart gathering management at a glance',
          livePreviewDesc:
            'Switch seamlessly between live rooms and upcoming salon schedules to join the discussion you love.',
          selectRoomLabel: 'Select room to preview',
          listenersLabel: (n: string) => `${n} listeners`,
          hostedBy: (name: string) => `Hosted by ${name}`,
          enterRoomsList: 'Browse live book salons',
          instantTitle: 'Instant access to free & member-only salons',
          instantDesc:
            'Join open public book chats for free, or unlock all paid expert salons automatically with Plus Reader.',
          upcomingHeading: 'Upcoming book salon schedule',
          seeAll: 'See all',
          paidRoomShort: 'Featured (Free with Plus)',
          freeRoomShort: 'Public Free',
          cancelReminder: 'Cancel reminder',
          setReminder: 'Set reminder',
          reminderActive: 'Reminded',
          notifyMe: 'Remind me',
          scheduleTitle: 'Reading calendar & automatic alerts',
          scheduleDesc:
            'Follow upcoming book salons in one tap and get direct entry notifications right before they begin.',
          monetTitleStart: 'Sustainable earnings for',
          monetTitleAccent: 'hosts and literary critics',
          monetDesc:
            'Your literary insight creates real value. Earn transparently from curated salons, ticketed book clubs, and verified audio critiques.',
          benefits: [
            'Earn per verified listening minute on literary critiques and book readings',
            'Host ticketed specialist rooms for independent book clubs',
            'Transparent fraud-checked listening telemetry in your host wallet',
            'Scheduled payouts with clear monthly settlement reporting',
            'Plus Reader members enter all paid salons with zero extra fee',
          ],
          monetCta: 'Explore Host Monetization',
          walletHeader: 'Creator Wallet',
          walletBalanceLabel: 'Available balance this month',
          walletAmount: '$1,420.00',
          walletCurrency: 'USD',
          breakdown1Title: 'Audio critique listening rewards',
          breakdown1Sub: `${formatNumber(1840)} verified minutes`,
          breakdown1Val: '+$540.00',
          breakdown2Title: 'Ticketed rooms & clubs',
          breakdown2Sub: `${formatNumber(6)} salons this month`,
          breakdown2Val: '+$880.00',
          instantRooms: [
            {
              id: 'white-nights',
              bookTitle: 'White Nights',
              author: 'Fyodor Dostoevsky',
              hostName: 'Sara Ahmadi',
              cover: '/covers/white-nights.jpg',
              statusLabel: 'Live now',
              accessLabel: 'Free public entry',
              listeners: 42,
            },
            {
              id: 'blind-owl',
              bookTitle: 'The Blind Owl',
              author: 'Sadegh Hedayat',
              hostName: 'Dr. Parsa Rad',
              cover: '/covers/the-blind-owl.jpg',
              statusLabel: 'Featured paid salon',
              accessLabel: 'Free with Plus subscription',
              listeners: 68,
            },
            {
              id: 'the-stranger',
              bookTitle: 'The Stranger',
              author: 'Albert Camus',
              hostName: 'Maryam Kazemi',
              cover: '/covers/the-stranger.jpg',
              statusLabel: 'Live now',
              accessLabel: 'Free public entry',
              listeners: 31,
            },
          ] as InstantRoomPreview[],
          upcomingSchedule: [
            {
              id: 'sched-1',
              title: 'Reading & Analysis of 1984',
              time: 'Tonight · 21:00',
              cover: '/covers/1984.jpg',
              isPaid: true,
            },
            {
              id: 'sched-2',
              title: 'Hafez Poetry Evening',
              time: 'Tomorrow · 19:30',
              cover: '/covers/hafez.jpg',
              isPaid: false,
            },
            {
              id: 'sched-3',
              title: 'Guilt & Conscience in Crime and Punishment',
              time: 'Wednesday · 20:00',
              cover: '/covers/crime-and-punishment.jpg',
              isPaid: true,
            },
          ],
        }
      : locale === 'ar'
        ? {
            statementStart: 'من اكتشاف الكتاب إلى التأمّل الجماعي العميق —',
            statementAccent: 'الحوار الأدبي الحيّ',
            statementEnd: 'لم يكن يوماً بهذا القرب والدفء.',
            libraryHeading: 'مكتبة المجالس',
            libraryCount: `${formatNumber(21)} كتاباً مختاراً`,
            shelfBooks: [
              {
                title: 'مئة عام من العزلة',
                author: 'غابرييل غارسيا ماركيز',
                cover: '/covers/hundred-years-of-solitude.jpg',
                rooms: '٣ غرف نشطة',
              },
              {
                title: 'الإنسان يبحث عن المعنى',
                author: 'فيكتور فرانكل',
                cover: '/covers/mans-search-for-meaning.jpg',
                rooms: 'غرفتان نشطتان',
              },
              {
                title: 'الخيميائي',
                author: 'باولو كويلو',
                cover: '/covers/the-alchemist.jpg',
                rooms: 'غرفة واحدة الليلة',
              },
            ],
            stagePreviewActive: 'جاهز للانضمام إلى المنصّة',
            stagePreviewIdle: 'معاينة الحضور على المنصّة',
            capHeading: 'مصمّم للبساطة، ومبنيّ لعمق الحوار',
            capDesc:
              'يجمع لايبروم كل أدوات نادي الكتاب العصري — من اكتشاف الكتب وسماع المراجعات الصوتية إلى استضافة الجلسات الدورية — في بيئة أدبية هادئة.',
            capabilities: [
              {
                icon: Mic,
                title: 'منصّة صوتية نقية وحيّة',
                description: 'حوار صوتي فوري بجودة مستقرة مع طابور متحدثين ورفع اليد بلمسة واحدة.',
              },
              {
                icon: BookOpen,
                title: 'دليل كتب موثّق',
                description: 'كل جلسة مرتبطة ببيانات الكتاب الدقيقة والمؤلف والموضوع الأدبي.',
              },
              {
                icon: CalendarClock,
                title: 'جدولة وتنبيهات ذكية',
                description: 'تابع الجلسات القادمة وتلقَّ تنبيهاً قبل بدئها على الويب وأندرويد.',
              },
              {
                icon: ShieldCheck,
                title: 'إدارة احترافية للمضيف',
                description: 'أدوات متكاملة لدعوة المتحدثين والتحكم بالصوت وصون أجواء الحوار.',
              },
            ],
            livePreviewHeading: 'إدارة ذكية للمجالس في لمحة واحدة',
            livePreviewDesc:
              'انتقل بين الغرف الحيّة وجدول الجلسات القادمة واختر المجلس الأدبي الذي يناسبك.',
            selectRoomLabel: 'اختر غرفة للمعاينة',
            listenersLabel: (n: string) => `${n} مستمعاً`,
            hostedBy: (name: string) => `استضافة ${name}`,
            enterRoomsList: 'استعراض المجالس الحيّة',
            instantTitle: 'دخول فوري للغرف المجانية والمتخصصة',
            instantDesc:
              'شارك في النقاشات العامة مجاناً، أو ادخل جميع الغرف المدفوعة تلقائياً باشتراك القارئ المميّز.',
            upcomingHeading: 'جدول المجالس القادمة',
            seeAll: 'عرض الكل',
            paidRoomShort: 'غرفة متخصصة (مجانية بالاشتراك)',
            freeRoomShort: 'عامة مجانية',
            cancelReminder: 'إلغاء التذكير',
            setReminder: 'تفعيل التذكير',
            reminderActive: 'التذكير مفعّل',
            notifyMe: 'ذكّرني',
            scheduleTitle: 'تقويم القراءة والتنبيه التلقائي',
            scheduleDesc:
              'تابع جلسات الكتب المقبلة بلمسة واحدة ليصلك تنبيه الدخول المباشر قبل بدئها.',
            monetTitleStart: 'دخل مستدام',
            monetTitleAccent: 'للمضيفين والنقّاد الأدبيين',
            monetDesc:
              'معرفتك الأدبية ذات قيمة حقيقية. حقّق عوائد واضحة بالدولار من الجلسات المتخصصة والتحليلات الصوتية.',
            benefits: [
              'عوائد واضحة مقابل دقائق الاستماع الموثّقة للنقد والتحليل الصوتي',
              'إقامة غرف متخصصة وبيع التذاكر لأندية القراءة',
              'احتساب دقيق لدقائق الاستماع مع حماية كاملة لمحفظة المضيف',
              'سحوبات دورية منظّمة وتقارير شفافة للأرباح',
              'دخول مجاني لمشتركي الباقة المميّزة إلى جميع الغرف المدفوعة',
            ],
            monetCta: 'استعراض لوحة أرباح المضيفين',
            walletHeader: 'محفظة المضيف',
            walletBalanceLabel: 'الرصيد المتاح هذا الشهر',
            walletAmount: '$1,420.00',
            walletCurrency: 'USD',
            breakdown1Title: 'عوائد التحليلات الصوتية',
            breakdown1Sub: `${formatNumber(1840)} دقيقة موثّقة`,
            breakdown1Val: '+$540.00',
            breakdown2Title: 'الغرف المتخصصة والتذاكر',
            breakdown2Sub: `${formatNumber(6)} جلسات هذا الشهر`,
            breakdown2Val: '+$880.00',
            instantRooms: [
              {
                id: 'white-nights',
                bookTitle: 'الليالي البيضاء',
                author: 'فيودور دوستويفسكي',
                hostName: 'سارة أحمدي',
                cover: '/covers/white-nights.jpg',
                statusLabel: 'مباشر الآن',
                accessLabel: 'دخول مجاني للجميع',
                listeners: 42,
              },
              {
                id: 'blind-owl',
                bookTitle: 'البومة العمياء',
                author: 'صادق هدايت',
                hostName: 'د. بارسا راد',
                cover: '/covers/the-blind-owl.jpg',
                statusLabel: 'جلسة متخصصة مدفوعة',
                accessLabel: 'مجاني مع الاشتراك المميّز',
                listeners: 68,
              },
              {
                id: 'the-stranger',
                bookTitle: 'الغريب',
                author: 'ألبير كامو',
                hostName: 'مريم كاظمي',
                cover: '/covers/the-stranger.jpg',
                statusLabel: 'مباشر الآن',
                accessLabel: 'دخول مجاني للجميع',
                listeners: 31,
              },
            ] as InstantRoomPreview[],
            upcomingSchedule: [
              {
                id: 'sched-1',
                title: 'قراءة وتحليل رواية ١٩٨٤',
                time: 'الليلة · ٢١:٠٠',
                cover: '/covers/1984.jpg',
                isPaid: true,
              },
              {
                id: 'sched-2',
                title: 'أمسية شعر حافظ الشيرازي',
                time: 'غداً · ١٩:٣٠',
                cover: '/covers/hafez.jpg',
                isPaid: false,
              },
              {
                id: 'sched-3',
                title: 'الذنب والضمير في الجريمة والعقاب',
                time: 'الأربعاء · ٢٠:٠٠',
                cover: '/covers/crime-and-punishment.jpg',
                isPaid: true,
              },
            ],
          }
        : {
            statementStart: 'از معرفی کتاب تا هم‌فکری عمیق — تجربه‌ی',
            statementAccent: 'گفتگوی زنده کتاب',
            statementEnd: 'هیچ‌وقت تا این اندازه صمیمی و در دسترس نبوده است',
            libraryHeading: 'کتابخانه هم‌نشینی',
            libraryCount: `${formatNumber(21)} عنوان منتخب`,
            shelfBooks: [
              {
                title: 'صد سال تنهایی',
                author: 'گابریل گارسیا مارکز',
                cover: '/covers/hundred-years-of-solitude.jpg',
                rooms: '۳ اتاق فعال',
              },
              {
                title: 'انسان در جستجوی معنا',
                author: 'ویکتور فرانکل',
                cover: '/covers/mans-search-for-meaning.jpg',
                rooms: '۲ اتاق فعال',
              },
              {
                title: 'کیمیاگر',
                author: 'پائولو کوئیلو',
                cover: '/covers/the-alchemist.jpg',
                rooms: '۱ اتاق امشب',
              },
            ],
            stagePreviewActive: 'آماده پیوستن به گفتگو روی تریبون',
            stagePreviewIdle: 'پیش‌نمایش حضور در تریبون',
            capHeading: 'طراحی‌شده برای سادگی، ساخته‌شده برای عمق گفتگو',
            capDesc:
              'لایبروم تمام ابزارهای یک باشگاه کتاب مدرن را—از کشف اثر و شنیدن تحلیل صوتی تا میزبانی روم‌های منظم—در محیطی آرام و بی‌حاشیه یکجا گرد آورده است.',
            capabilities: [
              {
                icon: Mic,
                title: 'تریبون صوتی شفاف و زنده',
                description: 'گفتگوی هم‌زمان با کیفیت پایدار، صف نوبت‌دهی سخنران و امکان بالا بردن دست با یک لمس.',
              },
              {
                icon: BookOpen,
                title: 'کاتالوگ کتاب‌های تاییدشده',
                description: 'هر هم‌نشینی به شناسنامه دقیق کتاب، مترجم، ناشر و موضوع ادبی متصل است تا کشف کتاب دقیق بماند.',
              },
              {
                icon: CalendarClock,
                title: 'زمان‌بندی و یادآور روم‌ها',
                description: 'روم‌های آینده را دنبال کنید و پیش از آغاز هم‌نشینی روی وب یا اندروید اعلان دریافت کنید.',
              },
              {
                icon: ShieldCheck,
                title: 'مدیریت حرفه‌ای میزبان',
                description: 'اختیارات کامل میزبان برای دعوت سخنران، کنترل صدا و حفظ فضای گفتگوی محترمانه و امن.',
              },
            ],
            livePreviewHeading: 'مدیریت هوشمند هم‌نشینی‌ها در یک نگاه',
            livePreviewDesc:
              'بین روم‌های زنده و برنامه روم‌های پیش‌رو جابه‌جا شوید و هم‌نشینی مورد علاقه خود را انتخاب کنید.',
            selectRoomLabel: 'انتخاب روم برای پیش‌نمایش',
            listenersLabel: (n: string) => `${n} شنونده`,
            hostedBy: (name: string) => `میزبانی ${name}`,
            enterRoomsList: 'ورود به فهرست هم‌نشینی‌های زنده',
            instantTitle: 'ورود سریع به روم‌های رایگان و تخصصی',
            instantDesc:
              'هم در روم‌های عمومی رایگان شرکت کنید و هم با اشتراک کتاب‌خوان ویژه بدون پرداخت هزینه جداگانه وارد تمام روم‌های تخصصی و پولی شوید.',
            upcomingHeading: 'برنامه هم‌نشینی‌های پیش‌رو',
            seeAll: 'مشاهده همه',
            paidRoomShort: 'روم تخصصی (رایگان با اشتراک)',
            freeRoomShort: 'عمومی رایگان',
            cancelReminder: 'لغو یادآوری روم',
            setReminder: 'ثبت یادآوری روم',
            reminderActive: 'یادآور فعال',
            notifyMe: 'خبرم کن',
            scheduleTitle: 'تقویم خوانش و یادآوری خودکار',
            scheduleDesc:
              'روم‌های آتی کتاب‌های دلخواه‌تان را با یک لمس دنبال کنید تا پیش از شروع گفتگو، اعلان ورود مستقیم برای شما ارسال شود.',
            monetTitleStart: 'کسب درآمد پایدار برای',
            monetTitleAccent: 'میزبانان و منتقدان',
            monetDesc:
              'علاقه و دانش ادبی شما ارزش اقتصادی واقعی دارد. از برگزاری روم‌های تخصصی و تحلیل صوتی کتاب‌ها به صورت شفاف درآمد تومانی کسب کنید.',
            benefits: [
              'دریافت پاداش تومانی برای تحلیل، نقد و خوانش تخصصی کتاب',
              'برگزاری روم‌های هزینه‌ای و فروش بلیت هم‌نشینی برای باشگاه‌های کتاب',
              'محاسبه دقیق دقایق شنیده‌شده معتبر و شفافیت کامل در کیف پول میزبان',
              'تسویه حساب منظم به شماره شبا بدون پیچیدگی مالی',
              'دسترسی رایگان اعضای اشتراک ویژه به روم‌های هزینه‌ای',
            ],
            monetCta: 'مشاهده پنل درآمدزایی میزبانان',
            walletHeader: 'کیف پول میزبان',
            walletBalanceLabel: 'موجودی قابل تسویه این ماه',
            walletAmount: formatNumber(12450000),
            walletCurrency: 'تومان',
            breakdown1Title: 'پاداش دقایق شنیده‌شده',
            breakdown1Sub: `${formatNumber(1840)} دقیقه تاییدشده`,
            breakdown1Val: `+${formatNumber(4800000)}`,
            breakdown2Title: 'روم‌های تخصصی و بلیت',
            breakdown2Sub: `${formatNumber(6)} روم در ماه جاری`,
            breakdown2Val: `+${formatNumber(7650000)}`,
            instantRooms: [
              {
                id: 'white-nights',
                bookTitle: 'شب‌های روشن',
                author: 'فئودور داستایفسکی',
                hostName: 'سارا احمدی',
                cover: '/covers/white-nights.jpg',
                statusLabel: 'در حال برگزاری',
                accessLabel: 'ورود رایگان برای عموم',
                listeners: 42,
              },
              {
                id: 'blind-owl',
                bookTitle: 'بوف کور',
                author: 'صادق هدایت',
                hostName: 'دکتر پارسا راد',
                cover: '/covers/the-blind-owl.jpg',
                statusLabel: 'روم تخصصی هزینه‌ای',
                accessLabel: 'رایگان با اشتراک ویژه',
                listeners: 68,
              },
              {
                id: 'the-stranger',
                bookTitle: 'بیگانه',
                author: 'آلبر کامو',
                hostName: 'مریم کاظمی',
                cover: '/covers/the-stranger.jpg',
                statusLabel: 'در حال برگزاری',
                accessLabel: 'ورود رایگان برای عموم',
                listeners: 31,
              },
            ] as InstantRoomPreview[],
            upcomingSchedule: [
              {
                id: 'sched-1',
                title: 'خوانش و تحلیل ۱۹۸۴',
                time: 'امشب · ۲۱:۰۰',
                cover: '/covers/1984.jpg',
                isPaid: true,
              },
              {
                id: 'sched-2',
                title: 'حافظ‌خوانی و شرح غزلیات',
                time: 'فردا · ۱۹:۳۰',
                cover: '/covers/hafez.jpg',
                isPaid: false,
              },
              {
                id: 'sched-3',
                title: 'تراژدی و قدرت در مکبث',
                time: 'چهارشنبه · ۲۰:۰۰',
                cover: '/covers/crime-and-punishment.jpg',
                isPaid: true,
              },
            ],
          };

  const selectedRoom =
    data.instantRooms.find((room) => room.id === selectedRoomId) || data.instantRooms[0];

  const toggleScheduleFollow = (id: string) => {
    setFollowedScheduleIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div dir={direction}>
      {/* Section 1: Centered Brand Statement & Emblem */}
      <section className="py-16 sm:py-24 bg-[#FAF8F5] dark:bg-[#141B24]">
        <div className="max-w-[920px] mx-auto px-4 sm:px-6 text-center">
          <div className="relative inline-flex items-center justify-center mb-8">
            <span
              aria-hidden="true"
              className="absolute w-28 h-28 rounded-full bg-[radial-gradient(circle,rgba(193,164,107,0.34)_0%,rgba(193,164,107,0.06)_60%,transparent_75%)] blur-md"
            />
            <BrandLogo
              size="xl"
              alt="LibRoom"
              className="relative !w-16 !h-16 !rounded-[22px] shadow-[0_14px_30px_-8px_rgba(38,54,74,0.3)]"
            />
          </div>

          <h2
            className="text-2xl sm:text-4xl font-black text-[#26364A] dark:text-[#F5F0E6] leading-[1.45]"
            style={{ textWrap: 'balance' }}
          >
            {data.statementStart}{' '}
            <span className="text-[#87672B] dark:text-[#D4BC84]">{data.statementAccent}</span>{' '}
            {data.statementEnd}
          </h2>
        </div>
      </section>

      {/* Section 2: Split Showcase (Device Stage Frame + 2x2 Capabilities) */}
      <section id="features" className="py-14 sm:py-20 bg-[#FAF8F5] dark:bg-[#141B24]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-[34px] bg-gradient-to-b from-[#EAE1D0] to-[#F2EEE5] dark:from-[#1B2735] dark:to-[#223142] border border-[#E5DFD3] dark:border-[#2F435C] p-6 sm:p-8 flex justify-center">
                <div className="w-full max-w-[290px] rounded-[34px] bg-[#26364A] dark:bg-[#0D131B] p-2.5 shadow-[0_24px_50px_-14px_rgba(27,39,53,0.35)] border border-[#C1A46B]/35">
                  <div className="rounded-[26px] bg-[#FAF8F5] dark:bg-[#1B2735] p-4">
                    <div className="flex items-center justify-between text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] mb-4">
                      <span>{data.libraryHeading}</span>
                      <span className="text-[#87672B] dark:text-[#D4BC84] tabular-nums">
                        {data.libraryCount}
                      </span>
                    </div>

                    <div className="space-y-2.5 mb-4">
                      {data.shelfBooks.map((book) => (
                        <div
                          key={book.title}
                          className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-2.5 flex items-center gap-3"
                        >
                          <img
                            src={book.cover}
                            alt={book.title}
                            referrerPolicy="no-referrer"
                            className="w-10 h-14 rounded-lg object-cover shrink-0 bg-[#26364A]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6] truncate">
                              {book.title}
                            </p>
                            <p className="text-[11px] text-[#758496] dark:text-[#9EAAB8] truncate">
                              {book.author}
                            </p>
                            <p className="text-[10px] font-bold text-[#87672B] dark:text-[#D4BC84] mt-0.5 tabular-nums">
                              {book.rooms}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setStageMicRequest((prev) => !prev)}
                      className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        stageMicRequest
                          ? 'bg-[#C1A46B] text-[#141B24]'
                          : 'bg-[#26364A] dark:bg-[#2F435C] text-[#FAF8F5]'
                      }`}
                    >
                      {stageMicRequest ? data.stagePreviewActive : data.stagePreviewIdle}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <h3
                className="text-2xl sm:text-3xl font-black text-[#26364A] dark:text-[#F5F0E6] mb-3"
                style={{ textWrap: 'balance' }}
              >
                {data.capHeading}
              </h3>
              <p className="text-sm sm:text-base text-[#4B627F] dark:text-[#9EAAB8] leading-[1.8] mb-8 max-w-2xl">
                {data.capDesc}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {data.capabilities.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <div
                      key={cap.title}
                      className="rounded-[24px] bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] p-5 transition-colors hover:border-[#C1A46B]"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#FAF6EE] dark:bg-[#26364A] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#87672B] dark:text-[#D4BC84] mb-4">
                        <Icon className="w-5 h-5 stroke-[1.9]" />
                      </div>
                      <h4 className="text-base font-black text-[#26364A] dark:text-[#F5F0E6] mb-1.5">
                        {cap.title}
                      </h4>
                      <p className="text-xs sm:text-sm text-[#4B627F] dark:text-[#9EAAB8] leading-[1.75]">
                        {cap.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Dual Side-by-Side Interactive Preview Cards */}
      <section id="live-preview" className="py-14 sm:py-20 bg-[#F2EEE5]/60 dark:bg-[#141B24]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h3
              className="text-2xl sm:text-3xl font-black text-[#26364A] dark:text-[#F5F0E6] mb-3"
              style={{ textWrap: 'balance' }}
            >
              {data.livePreviewHeading}
            </h3>
            <p className="text-sm sm:text-base text-[#4B627F] dark:text-[#9EAAB8]">
              {data.livePreviewDesc}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Start Card: Interactive Instant Join Preview */}
            <div className="rounded-[28px] bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="rounded-[22px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-4 sm:p-5 mb-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <span className="text-xs font-bold text-[#4B627F] dark:text-[#9EAAB8]">
                      {data.selectRoomLabel}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {data.instantRooms.map((room) => (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => setSelectedRoomId(room.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            selectedRoomId === room.id
                              ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
                              : 'bg-[#FFFFFF] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9EAAB8] border border-[#E5DFD3] dark:border-[#2F435C]'
                          }`}
                        >
                          {room.bookTitle}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] p-4 flex items-center gap-4 mb-4">
                    <img
                      src={selectedRoom.cover}
                      alt={selectedRoom.bookTitle}
                      referrerPolicy="no-referrer"
                      className="w-16 h-22 rounded-xl object-cover shadow-md shrink-0 bg-[#26364A]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] text-[#87672B] dark:text-[#D4BC84] font-bold mb-1">
                        <span>{selectedRoom.statusLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {data.listenersLabel(formatNumber(selectedRoom.listeners))}
                        </span>
                      </div>
                      <h4 className="text-base font-black text-[#26364A] dark:text-[#F5F0E6] truncate">
                        {selectedRoom.bookTitle}
                      </h4>
                      <p className="text-xs text-[#4B627F] dark:text-[#9EAAB8] mt-0.5 truncate">
                        {selectedRoom.author} · {data.hostedBy(selectedRoom.hostName)}
                      </p>
                      <p className="text-xs font-bold text-[#26364A] dark:text-[#D4BC84] mt-2">
                        {selectedRoom.accessLabel}
                      </p>
                    </div>
                  </div>

                  <Link
                    to="/web/rooms"
                    className="w-full py-2.5 px-4 rounded-xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>{data.enterRoomsList}</span>
                    <EnterIcon className="w-4 h-4" />
                  </Link>
                </div>

                <h4 className="text-lg font-black text-[#26364A] dark:text-[#F5F0E6] mb-1.5">
                  {data.instantTitle}
                </h4>
                <p className="text-sm text-[#4B627F] dark:text-[#9EAAB8] leading-[1.75]">
                  {data.instantDesc}
                </p>
              </div>
            </div>

            {/* End Card: Upcoming Schedule & Reminders */}
            <div className="rounded-[28px] bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="rounded-[22px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-4 sm:p-5 mb-6">
                  <div className="flex items-center justify-between mb-3.5">
                    <span className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                      {data.upcomingHeading}
                    </span>
                    <Link
                      to="/web"
                      className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84] hover:underline"
                    >
                      {data.seeAll}
                    </Link>
                  </div>

                  <div className="space-y-2.5">
                    {data.upcomingSchedule.map((item) => {
                      const isFollowed = Boolean(followedScheduleIds[item.id]);
                      return (
                        <div
                          key={item.id}
                          className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] px-3.5 py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={item.cover}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="w-9 h-12 rounded-lg object-cover shrink-0 bg-[#26364A]"
                            />
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#26364A] dark:text-[#F5F0E6] truncate">
                                {item.title}
                              </p>
                              <div className="flex items-center gap-1.5 text-[11px] text-[#758496] dark:text-[#9EAAB8] mt-0.5">
                                <span className="tabular-nums">{item.time}</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {item.isPaid ? data.paidRoomShort : data.freeRoomShort}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleScheduleFollow(item.id)}
                            aria-label={isFollowed ? data.cancelReminder : data.setReminder}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                              isFollowed
                                ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
                                : 'bg-[#FAF6EE] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] border border-[#E5DFD3] dark:border-[#2F435C]'
                            }`}
                          >
                            {isFollowed ? (
                              <>
                                <BellRing className="w-3.5 h-3.5" />
                                <span>{data.reminderActive}</span>
                              </>
                            ) : (
                              <>
                                <Bell className="w-3.5 h-3.5" />
                                <span>{data.notifyMe}</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <h4 className="text-lg font-black text-[#26364A] dark:text-[#F5F0E6] mb-1.5">
                  {data.scheduleTitle}
                </h4>
                <p className="text-sm text-[#4B627F] dark:text-[#9EAAB8] leading-[1.75]">
                  {data.scheduleDesc}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Host Monetization & Earnings Split */}
      <section id="monetization" className="py-16 sm:py-24 bg-[#FAF8F5] dark:bg-[#141B24]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <h3
                className="text-2xl sm:text-4xl font-black text-[#26364A] dark:text-[#F5F0E6] leading-[1.3] mb-4"
                style={{ textWrap: 'balance' }}
              >
                {data.monetTitleStart}{' '}
                <span className="text-[#87672B] dark:text-[#D4BC84]">{data.monetTitleAccent}</span>
              </h3>
              <p className="text-sm sm:text-base text-[#4B627F] dark:text-[#9EAAB8] leading-[1.85] mb-6">
                {data.monetDesc}
              </p>

              <ul className="space-y-3.5 mb-8">
                {data.benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#87672B] dark:text-[#D4BC84] shrink-0 mt-0.5" />
                    <span className="text-sm font-medium text-[#26364A] dark:text-[#F5F0E6] leading-relaxed">
                      {benefit}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                to="/web/monetization"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-[18px] bg-[#FAF6EE] dark:bg-[#1B2735] border border-[#C1A46B]/60 text-[#26364A] dark:text-[#D4BC84] text-sm font-bold hover:bg-[#F2EEE5] dark:hover:bg-[#26364A] transition-colors"
              >
                <span>{data.monetCta}</span>
                <EnterIcon className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-[34px] bg-gradient-to-br from-[#EAE1D0] via-[#F2EEE5] to-[#FAF6EE] dark:from-[#1B2735] dark:via-[#223142] dark:to-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-6 sm:p-10 flex justify-center">
                <div className="w-full max-w-[300px] rounded-[36px] bg-[#26364A] dark:bg-[#0D131B] p-2.5 shadow-[0_26px_54px_-14px_rgba(27,39,53,0.36)] border border-[#C1A46B]/40">
                  <div className="rounded-[28px] bg-[#FFFFFF] dark:bg-[#1B2735] p-5">
                    <div className="flex items-center justify-between mb-5">
                      <span className="text-xs font-bold text-[#758496] dark:text-[#9EAAB8]">
                        {data.walletHeader}
                      </span>
                      <Wallet className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
                    </div>

                    <div className="text-center pb-5 mb-5 border-b border-[#E5DFD3] dark:border-[#2F435C]">
                      <p className="text-[11px] text-[#758496] dark:text-[#9EAAB8] mb-1">
                        {data.walletBalanceLabel}
                      </p>
                      <div className="text-2xl sm:text-3xl font-black text-[#26364A] dark:text-[#F5F0E6] tabular-nums">
                        {data.walletAmount}
                        <span className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84] ms-1.5">
                          {data.walletCurrency}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-3 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                            {data.breakdown1Title}
                          </p>
                          <p className="text-[10px] text-[#758496] dark:text-[#9EAAB8] tabular-nums">
                            {data.breakdown1Sub}
                          </p>
                        </div>
                        <span className="text-xs font-black text-[#87672B] dark:text-[#D4BC84] tabular-nums">
                          {data.breakdown1Val}
                        </span>
                      </div>

                      <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] p-3 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                            {data.breakdown2Title}
                          </p>
                          <p className="text-[10px] text-[#758496] dark:text-[#9EAAB8] tabular-nums">
                            {data.breakdown2Sub}
                          </p>
                        </div>
                        <span className="text-xs font-black text-[#87672B] dark:text-[#D4BC84] tabular-nums">
                          {data.breakdown2Val}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

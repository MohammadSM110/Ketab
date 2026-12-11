/**
 * KetabGap - Book Catalog Service
 * Manages authentic literary catalog, book metadata, searches, and book-topic associations.
 */

import { collection, getDocs, doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { auth, db, isFirestoreReachable, withFirestoreTimeout } from './firebase/client';
import { appConfig, resolveApiUrl } from '../core/config/app.config';
import { Book } from '../types';
import { logger } from '../core/logger/logger';

const BOOKMARKED_BOOKS_KEY = 'ketabgap_bookmarked_books';

function loadBookmarkedBooks(): Set<string> {
  if (typeof window === 'undefined') return new Set<string>();
  try {
    const raw = localStorage.getItem(BOOKMARKED_BOOKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set<string>(parsed);
    }
  } catch {}
  return new Set<string>();
}

function saveBookmarkedBooks(set: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BOOKMARKED_BOOKS_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

const bookmarkedBooksStore = loadBookmarkedBooks();

export const VERIFIED_BOOK_CATALOG: (Book & { coverImageUrl: string; originalTitle?: string; translator?: string; categoryName: string })[] = [
  {
    id: 'book-white-nights',
    title: 'شب‌های روشن',
    originalTitle: 'Белые ночи (White Nights)',
    authors: ['فئودور داستایفسکی'],
    translator: 'سروش حبیبی',
    publisher: 'نشر ماهی',
    coverImage: '/covers/white-nights.jpg',
    coverImageUrl: '/covers/white-nights.jpg',
    isbn10: '9649971032',
    isbn13: '9789649971032',
    description: 'روایتی لطیف، شاعرانه و اندوه‌بار از چهار شب هم‌صحبتی یک جوان خیال‌پرداز و تنها با دختری چشم‌انتظار به نام ناستنکا در خیابان‌ها و کرانه کانال‌های سن‌پترزبورگ در موسم شب‌های روشن.',
    publicationYear: 1848,
    pageCount: 108,
    language: 'fa',
    categoryName: 'روان‌شناسی و ادبیات داستانی',
    topicIds: ['psychology', 'literature', 'novels'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-the-stranger',
    title: 'بیگانه',
    originalTitle: "L'Étranger",
    authors: ['آلبر کامو'],
    translator: 'جلال آل‌احمد / لیلی گلستان',
    publisher: 'انتشارات نیلوفر',
    coverImage: '/covers/the-stranger.jpg',
    coverImageUrl: '/covers/the-stranger.jpg',
    isbn10: '9644480030',
    isbn13: '9789644480034',
    description: 'شاهکار ماندگار آلبر کامو دربارهٔ مورسو، کارمندی الجزایری که مظهر صداقت عریان و عدم تظاهر به احساسات قراردادی است؛ دادگاهی که او را نه به خاطر قتل، بلکه به خاطر نگریستن در خاکسپاری مادرش محکوم می‌کند.',
    publicationYear: 1942,
    pageCount: 176,
    language: 'fa',
    categoryName: 'فلسفه و اگزیستانسیالیسم',
    topicIds: ['philosophy', 'literature', 'novels'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-blind-owl',
    title: 'بوف کور',
    originalTitle: 'The Blind Owl',
    authors: ['صادق هدایت'],
    publisher: 'سازمان کتاب‌های جیبی / انتشارات امیرکبیر',
    coverImage: '/covers/the-blind-owl.jpg',
    coverImageUrl: '/covers/the-blind-owl.jpg',
    isbn10: '9640001099',
    isbn13: '9789640001098',
    description: 'شاهکار بی‌بدیل ادبیات مدرن ایران؛ کاوشی تکان‌دهنده در تاریک‌خانه‌های روان انسان، زن اثیری، لکاته‌ها، مرگ‌اندیشی و زخم‌هایی که چون خوره روح را در انزوا می‌تراشند و می‌خورند.',
    publicationYear: 1937,
    pageCount: 128,
    language: 'fa',
    categoryName: 'ادبیات و سوررئالیسم',
    topicIds: ['literature', 'psychology'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-1984',
    title: '۱۹۸۴',
    originalTitle: 'Nineteen Eighty-Four',
    authors: ['جورج اورول'],
    translator: 'صالح حسینی / کاوه میرعباسی',
    publisher: 'نشر نیلوفر / نشر چشمه',
    coverImage: '/covers/1984.jpg',
    coverImageUrl: '/covers/1984.jpg',
    isbn10: '9644480448',
    isbn13: '9789644480447',
    description: 'تصویر هولناک پادآرمان‌شهری که در آن حزب ناظر و برادر بزرگ بر همه چیز حتی اندیشه‌ها و زبان تسلط دارند؛ مفهوم نوین دوگانه‌باوری، جنایت فکری و مقاومت ناامیدانه وینستون اسمیت.',
    publicationYear: 1949,
    pageCount: 328,
    language: 'fa',
    categoryName: 'جامعه‌شناسی و پادآرمان‌شهر',
    topicIds: ['sociology', 'novels', 'philosophy'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-crime-and-punishment',
    title: 'جنایت و مکافات',
    originalTitle: 'Преступление и наказание',
    authors: ['فئودور داستایفسکی'],
    translator: 'مهری آهی',
    publisher: 'انتشارات خوارزمی',
    coverImage: '/covers/crime-and-punishment.jpg',
    coverImageUrl: '/covers/crime-and-punishment.jpg',
    isbn10: '9644870424',
    isbn13: '9789644870422',
    description: 'کالبدشکافی عذاب وجدان و تب فلسفی راسکولنیکف، دانشجوی تهیدستی که با نظریه انسان برتر پیرزن نزول‌خوار را به قتل می‌رساند و در برزخ گناه و رستگاری دست‌وپا می‌زند.',
    publicationYear: 1866,
    pageCount: 680,
    language: 'fa',
    categoryName: 'روان‌شناسی و رمان کلاسیک',
    topicIds: ['psychology', 'literature', 'novels'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-when-nietzsche-wept',
    title: 'وقتی نیچه گریست',
    originalTitle: 'When Nietzsche Wept',
    authors: ['اروین یالوم'],
    translator: 'سپیده حبیب',
    publisher: 'نشر قطره',
    coverImage: '/covers/when-nietzsche-wept.jpg',
    coverImageUrl: '/covers/when-nietzsche-wept.jpg',
    isbn10: '9643411442',
    isbn13: '9789643411442',
    description: 'دیدار خیالی و شورانگیز فردریش نیچه، فیلسوف آلمانی، با دکتر یوزف بروئر استاد زیگموند فروید؛ روایتی عمیق از روان‌درمانی اگزیستانسیال، تنهایی، ترس از پیری و معنای زندگی.',
    publicationYear: 1992,
    pageCount: 480,
    language: 'fa',
    categoryName: 'روان‌شناسی و فلسفه',
    topicIds: ['psychology', 'philosophy'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-mans-search',
    title: 'انسان در جستجوی معنی',
    originalTitle: "Man's Search for Meaning",
    authors: ['ویکتور فرانکل'],
    translator: 'مهین میلانی / نهضت صالحیان',
    publisher: 'انتشارات درسا',
    coverImage: '/covers/mans-search-for-meaning.jpg',
    coverImageUrl: '/covers/mans-search-for-meaning.jpg',
    isbn10: '9646104443',
    isbn13: '9789646104440',
    description: 'خاطرات تکان‌دهنده دکتر ویکتور فرانکل از تجارب اسارت در اردوگاه آشویتس و ابداع مکتب معنادرمانی (لوگوتراپی)؛ اثبات اینکه انسان حتی در دل سیاه‌ترین رنج‌ها می‌تواند معنایی برای زیستن بیابد.',
    publicationYear: 1946,
    pageCount: 224,
    language: 'fa',
    categoryName: 'توسعه فردی و روان‌شناسی',
    topicIds: ['psychology', 'self_growth', 'philosophy'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-her-eyes',
    title: 'چشمهایش',
    originalTitle: 'Her Eyes',
    authors: ['بزرگ علوی'],
    publisher: 'موسسه انتشارات نگاه',
    coverImage: '/covers/her-eyes.jpg',
    coverImageUrl: '/covers/her-eyes.jpg',
    isbn10: '9643510521',
    isbn13: '9789643510527',
    description: 'یکی از ماندگارترین رمان‌های عاشقانه-سیاسی تاریخ معاصر ایران؛ کشف راز تابلوی نقاشی چشم‌های یک زن ناشناس که استاد ماکان پیش از مرگ در تبعید از خود به یادگار گذاشت.',
    publicationYear: 1952,
    pageCount: 288,
    language: 'fa',
    categoryName: 'ادبیات و رمان ایرانی',
    topicIds: ['literature', 'novels', 'art'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-symphony-of-dead',
    title: 'سمفونی مردگان',
    originalTitle: 'Symphony of the Dead',
    authors: ['عباس معروفی'],
    publisher: 'نشر ققنوس',
    coverImage: '/covers/symphony-of-the-dead.jpg',
    coverImageUrl: '/covers/symphony-of-the-dead.jpg',
    isbn10: '964311054X',
    isbn13: '9789643110543',
    description: 'روایتی چندصدایی و ارکسترال از زوال خانواده اورخانی در برف و سرمای اردبیل؛ برادرکشی، تعصب سنتی پدر و حسادت تباه‌کننده اورهان به نبوغ شاعرانه آیدین.',
    publicationYear: 1989,
    pageCount: 350,
    language: 'fa',
    categoryName: 'رمان و داستان ایرانی',
    topicIds: ['literature', 'novels'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-unbearable-lightness',
    title: 'بار هستی (سبکی تحمل‌ناپذیر وجود)',
    originalTitle: 'The Unbearable Lightness of Being',
    authors: ['میلان کوندرا'],
    translator: 'پرویز همایون‌پور',
    publisher: 'نشر قطره',
    coverImage: '/covers/unbearable-lightness.jpg',
    coverImageUrl: '/covers/unbearable-lightness.jpg',
    isbn10: '9643410292',
    isbn13: '9789643410292',
    description: 'تأمل درخشان میلان کوندرا در بازگشت ابدی نیچه، تقابل سبکی و سنگینی، و سرنوشت چهار شخصیت در بحبوحه بهار پراگ و اشغال چکسلواکی.',
    publicationYear: 1984,
    pageCount: 342,
    language: 'fa',
    categoryName: 'فلسفه و رمان مدرن',
    topicIds: ['philosophy', 'novels', 'literature'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-fraction-of-whole',
    title: 'جزء از کل',
    originalTitle: 'A Fraction of the Whole',
    authors: ['استیو تولتز'],
    translator: 'پیمان خاکسار',
    publisher: 'نشر چشمه',
    coverImage: '/covers/fraction-of-the-whole.jpg',
    coverImageUrl: '/covers/fraction-of-the-whole.jpg',
    isbn10: '9643628786',
    isbn13: '9789643628789',
    description: 'کمدی سیاه سرگیجه‌آور و پرکشش از سرگذشت مارتین دین و پسرش جسپر در استرالیا و پاریس؛ نقد عمیق ترس از معمولی بودن، جنون، مرگ و فلسفه زیستن.',
    publicationYear: 2008,
    pageCount: 656,
    language: 'fa',
    categoryName: 'رمان و طنز فلسفی',
    topicIds: ['novels', 'literature', 'psychology'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-hafez',
    title: 'دیوان حافظ شیرازی',
    originalTitle: 'Divan of Hafez',
    authors: ['حافظ شیرازی'],
    publisher: 'انتشارات قدیانی / نگاه (تصحیح قزوینی و غنی)',
    coverImage: '/covers/hafez.jpg',
    coverImageUrl: '/covers/hafez.jpg',
    isbn10: '9644171208',
    isbn13: '9789644171209',
    description: 'اوج اعتلای غزل فارسی و جهان‌بینی رندانه لسان‌الغیب؛ ایهام، موسیقی کلام، نقد ریاکاری زاهدانه و ستایش عشق و معرفت ناب.',
    publicationYear: 1390,
    pageCount: 540,
    language: 'fa',
    categoryName: 'شعر و غزل کلاسیک',
    topicIds: ['poetry', 'literature'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-blindness',
    title: 'کوری',
    originalTitle: 'Ensaio sobre a Cegueira (Blindness)',
    authors: ['ژوزه سارامگو'],
    translator: 'مینو مشیری',
    publisher: 'نشر مرکز',
    coverImage: '/covers/blindness.jpg',
    coverImageUrl: '/covers/blindness.jpg',
    isbn10: '9643054046',
    isbn13: '9789643054045',
    description: 'شیوع همه‌گیری ناشناخته از کوری سفید در شهری بی‌نام؛ فروپاشی اخلاق، وحشی‌گری قرنطینه و تنها زنی که می‌بیند و بار نجات انسانیت را بر دوش می‌کشد.',
    publicationYear: 1995,
    pageCount: 384,
    language: 'fa',
    categoryName: 'ادبیات و جامعه‌شناسی',
    topicIds: ['novels', 'sociology', 'literature'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-metamorphosis',
    title: 'مسخ',
    originalTitle: 'Die Verwandlung (The Metamorphosis)',
    authors: ['فرانتس کافکا'],
    translator: 'علی‌اصغر حداد / صادق هدایت',
    publisher: 'نشر ماهی',
    coverImage: '/covers/the-metamorphosis.jpg',
    coverImageUrl: '/covers/the-metamorphosis.jpg',
    isbn10: '9649971059',
    isbn13: '9789649971056',
    description: 'یک روز صبح، گره‌گوار سامسا از خوابی آشفته بیدار می‌شود و می‌بیند در رختخوابش به حشره‌ای غول‌پیکر بدل شده است؛ نمادی عمیق از بیگانگی انسان در مناسبات سوداگرانه خانواده و کار.',
    publicationYear: 1915,
    pageCount: 128,
    language: 'fa',
    categoryName: 'فلسفه و اگزیستانسیالیسم',
    topicIds: ['literature', 'novels', 'philosophy'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-zarathustra',
    title: 'چنین گفت زرتشت',
    originalTitle: 'Also sprach Zarathustra',
    authors: ['فردریش نیچه'],
    translator: 'داریوش آشوری',
    publisher: 'انتشارات آگاه',
    coverImage: '/covers/thus-spoke-zarathustra.jpg',
    coverImageUrl: '/covers/thus-spoke-zarathustra.jpg',
    isbn10: '9644160419',
    isbn13: '9789644160417',
    description: 'کتابی برای همه و برای هیچ‌کس؛ رسالهٔ شاعرانه و تمثیلی نیچه درباره ابرانسان، اراده معطوف به قدرت، بازگشت جاودانه و فراروی از اخلاق بردگان.',
    publicationYear: 1885,
    pageCount: 430,
    language: 'fa',
    categoryName: 'فلسفه بنیادین',
    topicIds: ['philosophy'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-the-clown',
    title: 'عقاید یک دلقک',
    originalTitle: 'Ansichten eines Clowns',
    authors: ['هاینریش بل'],
    translator: 'محمد اسماعیل‌زاده',
    publisher: 'نشر چشمه',
    coverImage: '/covers/the-clown.jpg',
    coverImageUrl: '/covers/the-clown.jpg',
    isbn10: '9643621455',
    isbn13: '9789643621452',
    description: 'تک‌گویی‌های هانس اشنیر، دلقک بی‌پول و رهاشده در آلمان پس از جنگ؛ نقد بی‌رحمانه ریاکاری جامعه بورژوا، دین دولتی و خاطرات عشقی که از دست رفت.',
    publicationYear: 1963,
    pageCount: 380,
    language: 'fa',
    categoryName: 'ادبیات و رمان معاصر',
    topicIds: ['literature', 'novels', 'sociology'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-the-alchemist',
    title: 'کیمیاگر',
    originalTitle: 'O Alquimista',
    authors: ['پائولو کوئیلو'],
    translator: 'دل‌آرا قهرمان / آرش حجازی',
    publisher: 'نشر کاروان',
    coverImage: '/covers/the-alchemist.jpg',
    coverImageUrl: '/covers/the-alchemist.jpg',
    isbn10: '964703306X',
    isbn13: '9789647033060',
    description: 'سفر سانتیاگو، چوپان جوان آندلسی در پی کشف گنجینه‌ای مدفون در اهرام مصر؛ افسانهٔ شخصی هر انسان و نشانه‌هایی که جهان در پیش پای رهروان می‌گذارد.',
    publicationYear: 1988,
    pageCount: 176,
    language: 'fa',
    categoryName: 'توسعه فردی و عرفان',
    topicIds: ['self_growth', 'novels'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-hundred-years',
    title: 'صد سال تنهایی',
    originalTitle: 'Cien años de soledad',
    authors: ['گابریل گارسیا مارکز'],
    translator: 'بهمن فرزانه',
    publisher: 'کتاب بهمن / امیرکبیر',
    coverImage: '/covers/hundred-years-of-solitude.jpg',
    coverImageUrl: '/covers/hundred-years-of-solitude.jpg',
    isbn10: '9643510203',
    isbn13: '9789643510206',
    description: 'حماسهٔ هفت نسل از خاندان بوئندیا در دهکده خیالی ماکوندو؛ اوج رئالیسم جادویی، تنهایی تاریخی، جنگ‌های بی‌پایان و چرخه تکرارشونده سرنوشت آمریکای لاتین.',
    publicationYear: 1967,
    pageCount: 416,
    language: 'fa',
    categoryName: 'ادبیات و رئالیسم جادویی',
    topicIds: ['literature', 'novels'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-pride-prejudice',
    title: 'غرور و تعصب',
    originalTitle: 'Pride and Prejudice',
    authors: ['جین آستین'],
    translator: 'رضا رضایی',
    publisher: 'نشر نی',
    coverImage: '/covers/pride-and-prejudice.jpg',
    coverImageUrl: '/covers/pride-and-prejudice.jpg',
    isbn10: '9643127892',
    isbn13: '9789643127893',
    description: 'داستان تقابل هوشمندانه الیزابت بنت و آقای دارسی متکبر؛ رمانی سرشار از طنز ظریف اجتماعی، درک قضاوت‌های شتاب‌زده و استقلال فکری زن در انگلستان قرن نوزدهم.',
    publicationYear: 1813,
    pageCount: 440,
    language: 'fa',
    categoryName: 'ادبیات کلاسیک',
    topicIds: ['literature', 'novels'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-ways-of-seeing',
    title: 'شیوه‌های دیدن',
    originalTitle: 'Ways of Seeing',
    authors: ['جان برجر'],
    translator: 'شوکا حسینی',
    publisher: 'نشر حرفه نویسنده',
    coverImage: '/covers/ways-of-seeing.jpg',
    coverImageUrl: '/covers/ways-of-seeing.jpg',
    isbn10: '964742512X',
    isbn13: '9789647425124',
    description: 'اثری دگرگون‌کننده در نقد تاریخ هنر، تبلیغات بصری، نگاه خیره مردانه به زن در نقاشی کلاسیک و نحوه رمزگشایی از تصاویر در جامعه سرمایه‌داری.',
    publicationYear: 1972,
    pageCount: 176,
    language: 'fa',
    categoryName: 'هنر و زیبایی‌شناسی',
    topicIds: ['art', 'sociology'],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-mashrooteh',
    title: 'تاریخ مشروطه ایران',
    originalTitle: 'History of the Iranian Constitutional Revolution',
    authors: ['احمد کسروی'],
    publisher: 'انتشارات امیرکبیر / نشر صدای معاصر',
    coverImage: '/covers/mashrooteh.jpg',
    coverImageUrl: '/covers/mashrooteh.jpg',
    isbn10: '9640003059',
    isbn13: '9789640003054',
    description: 'مهم‌ترین و معتبرترین منبع دست‌اول درباره خیزش مشروطه‌خواهان، مجاهدان تبریز، به توپ بستن مجلس و نبرد میان آزادی‌خواهی و استبداد قاجار در ایران.',
    publicationYear: 1940,
    pageCount: 950,
    language: 'fa',
    categoryName: 'تاریخ و اندیشه معاصر',
    topicIds: ['history', 'sociology'],
    createdAt: '2026-01-01T00:00:00Z',
  },
];

type CatalogBook = (typeof VERIFIED_BOOK_CATALOG)[number];

function normalizeCatalogBook(raw: Record<string, any>): CatalogBook {
  const cover =
    (typeof raw.coverImageUrl === 'string' && raw.coverImageUrl.trim()) ||
    (typeof raw.coverUrl === 'string' && raw.coverUrl.trim()) ||
    (typeof raw.coverImage === 'string' && raw.coverImage.trim()) ||
    '/covers/white-nights.jpg';

  const authorsList: string[] =
    Array.isArray(raw.authors) && raw.authors.length > 0
      ? raw.authors.map((a: unknown) => String(a).trim()).filter(Boolean)
      : typeof raw.author === 'string' && raw.author.trim()
      ? [raw.author.trim()]
      : ['نویسنده'];

  return {
    id: String(raw.id || ''),
    title: String(raw.title || 'بدون عنوان'),
    originalTitle: typeof raw.originalTitle === 'string' ? raw.originalTitle : undefined,
    authors: authorsList,
    translator: typeof raw.translator === 'string' ? raw.translator : undefined,
    publisher: typeof raw.publisher === 'string' ? raw.publisher : undefined,
    coverImage: cover,
    coverImageUrl: cover,
    isbn10: typeof raw.isbn10 === 'string' ? raw.isbn10 : undefined,
    isbn13: typeof raw.isbn13 === 'string' ? raw.isbn13 : undefined,
    description: typeof raw.description === 'string' ? raw.description : '',
    publicationYear: typeof raw.publicationYear === 'number' ? raw.publicationYear : undefined,
    pageCount: typeof raw.pageCount === 'number' ? raw.pageCount : undefined,
    language: typeof raw.language === 'string' ? raw.language : 'fa',
    categoryName: typeof raw.categoryName === 'string' && raw.categoryName.trim() ? raw.categoryName : 'ادبیات',
    topicIds: Array.isArray(raw.topicIds) && raw.topicIds.length > 0 ? raw.topicIds : ['literature'],
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    approvalStatus: raw.approvalStatus,
    isVisible: raw.isVisible,
    isFeatured: raw.isFeatured,
    submittedByUserId: raw.submittedByUserId,
    submittedByName: raw.submittedByName,
    reviewedByAdminId: raw.reviewedByAdminId,
    reviewedAt: raw.reviewedAt,
    reviewNotes: raw.reviewNotes,
  } as CatalogBook;
}

function isApprovedForExplore(book: Partial<CatalogBook>): boolean {
  if (book.approvalStatus === 'pending' || book.approvalStatus === 'rejected') {
    return false;
  }
  if (book.isVisible === false) {
    return false;
  }
  return true;
}

function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن فایل تصویر ناموفق بود.'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('فایل تصویر خالی است.'));
        return;
      }
      if (typeof document === 'undefined') {
        resolve(rawDataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 640;
          let width = img.naturalWidth || img.width || 400;
          let height = img.naturalHeight || img.height || 600;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          resolve(compressed);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export class BookService {
  /**
   * Upload a local book cover image file and return its persisted URL
   */
  public static async uploadBookCover(file: File): Promise<string> {
    if (!file || !file.type.startsWith('image/')) {
      throw new Error('لطفاً یک فایل تصویر معتبر (JPG، PNG یا WEBP) انتخاب کنید.');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('حجم تصویر انتخاب‌شده نباید بیشتر از ۱۰ مگابایت باشد.');
    }

    const dataUrl = await compressImageFileToDataUrl(file);
    const res = await fetch(resolveApiUrl('/api/uploads/book-cover'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, fileName: file.name }),
    });
    const data = await res.json();
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'خطا در بارگذاری تصویر جلد کتاب.');
    }
    return data.url as string;
  }

  /**
   * Submit a user-added book: usable immediately in the user's Gap,
   * while remaining `pending` until an admin approves adding it to Explore archive.
   */
  public static async submitUserBook(params: {
    title: string;
    authors: string[];
    coverImageUrl: string;
    description?: string;
    topicIds?: string[];
    categoryName?: string;
    submittedByUserId?: string;
    submittedByName?: string;
    roomId?: string;
  }): Promise<CatalogBook> {
    const normalizedTitle = params.title.trim().toLowerCase();
    const existingCatalog = VERIFIED_BOOK_CATALOG.find(
      (b) => b.title.trim().toLowerCase() === normalizedTitle
    );
    if (existingCatalog) {
      return existingCatalog;
    }

    const safeCover =
      params.coverImageUrl && params.coverImageUrl.trim().length <= 1000
        ? params.coverImageUrl.trim()
        : '/covers/white-nights.jpg';

    let savedBook: CatalogBook | null = null;
    try {
      const res = await fetch(resolveApiUrl('/api/books/submit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: params.title.trim(),
          authors: params.authors,
          author: params.authors[0] || 'نویسنده',
          coverImageUrl: safeCover,
          description: params.description?.trim() || '',
          topicIds: params.topicIds && params.topicIds.length > 0 ? params.topicIds : ['literature'],
          categoryName: params.categoryName || 'ادبیات',
          submittedByUserId: auth?.currentUser?.uid || params.submittedByUserId || 'anonymous',
          submittedByName: params.submittedByName || 'کاربر لایبروم',
          roomId: params.roomId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.book) {
        savedBook = normalizeCatalogBook(data.book);
      }
    } catch (err) {
      logger.warn('BookService', 'Server submitUserBook failed, creating local pending book', err);
    }

    if (!savedBook) {
      savedBook = normalizeCatalogBook({
        id: `book_user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: params.title.trim(),
        authors: params.authors.length > 0 ? params.authors : ['نویسنده'],
        coverImage: safeCover,
        coverImageUrl: safeCover,
        description: params.description?.trim() || '',
        topicIds: params.topicIds && params.topicIds.length > 0 ? params.topicIds : ['literature'],
        categoryName: params.categoryName || 'ادبیات',
        approvalStatus: 'pending',
        isVisible: false,
        submittedByUserId: auth?.currentUser?.uid || params.submittedByUserId || 'anonymous',
        submittedByName: params.submittedByName || 'کاربر لایبروم',
        createdAt: new Date().toISOString(),
      });
    }

    if (
      appConfig.isFirebaseConfigured &&
      db &&
      isFirestoreReachable &&
      auth?.currentUser &&
      savedBook.approvalStatus === 'pending'
    ) {
      const uid = auth.currentUser.uid;
      setDoc(doc(db, 'books', savedBook.id), {
        id: savedBook.id,
        title: savedBook.title.slice(0, 200),
        authors: savedBook.authors,
        coverImage: safeCover,
        coverImageUrl: safeCover,
        description: (savedBook.description || '').slice(0, 5000),
        categoryName: (savedBook.categoryName || 'ادبیات').slice(0, 100),
        topicIds: savedBook.topicIds || ['literature'],
        approvalStatus: 'pending',
        isVisible: false,
        submittedByUserId: uid,
        submittedByName: (params.submittedByName || 'کاربر لایبروم').slice(0, 100),
        createdAt: savedBook.createdAt || new Date().toISOString(),
      }).catch(() => {});
    }

    return savedBook;
  }

  /**
   * Get all approved & visible books for Explore / Catalog / Search
   */
  public static async getBooks(options?: {
    topicId?: string | null;
    searchQuery?: string;
    category?: string;
  }): Promise<typeof VERIFIED_BOOK_CATALOG> {
    const mergedById = new Map<string, CatalogBook>();
    const seenNormalizedTitles = new Map<string, string>();

    const registerBook = (raw: Record<string, any>, allowOverwriteSameId = false) => {
      const normalized = normalizeCatalogBook(raw);
      if (!normalized.id) return;
      const titleKey = normalized.title.trim().toLowerCase();

      if (mergedById.has(normalized.id)) {
        if (allowOverwriteSameId) {
          mergedById.set(normalized.id, normalized);
        }
        return;
      }

      const existingIdForTitle = seenNormalizedTitles.get(titleKey);
      if (existingIdForTitle && existingIdForTitle !== normalized.id) {
        return;
      }

      seenNormalizedTitles.set(titleKey, normalized.id);
      mergedById.set(normalized.id, normalized);
    };

    // 1. Seed verified literary catalog
    for (const b of VERIFIED_BOOK_CATALOG) {
      registerBook(b);
    }

    // 2. Overlay approved books from authoritative backend server
    if (typeof window !== 'undefined') {
      try {
        const res = await fetch(resolveApiUrl('/api/books'));
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.books)) {
            for (const b of data.books) {
              registerBook(b, true);
            }
          }
        }
      } catch (err) {
        logger.warn('BookService', 'Backend /api/books fetch failed, continuing with local catalog', err);
      }
    }

    // 3. Overlay approved books from Firestore if reachable
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable) {
      try {
        const booksRef = collection(db, 'books');
        const snapshot = await withFirestoreTimeout(getDocs(booksRef), 2500);
        if (!snapshot.empty) {
          snapshot.docs.forEach((docSnap) => {
            registerBook({ id: docSnap.id, ...docSnap.data() }, true);
          });
        }
      } catch (err) {
        logger.warn('BookService', 'Firestore query failed, using verified + server catalog', err);
      }
    }

    let books = Array.from(mergedById.values()).filter(isApprovedForExplore);

    if (options?.topicId) {
      books = books.filter((b) => b.topicIds?.includes(options.topicId!));
    }

    if (options?.category && options.category !== 'همه') {
      books = books.filter((b) => b.categoryName.includes(options.category!));
    }

    if (options?.searchQuery && options.searchQuery.trim().length > 0) {
      const q = options.searchQuery.trim().toLowerCase();
      books = books.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.authors.some((a) => a.toLowerCase().includes(q)) ||
          (b.description && b.description.toLowerCase().includes(q)) ||
          (b.publisher && b.publisher.toLowerCase().includes(q))
      );
    }

    return books;
  }

  /**
   * Get single book by ID (includes pending user-submitted books when accessed via direct room/book link)
   */
  public static async getBookById(id: string): Promise<(typeof VERIFIED_BOOK_CATALOG)[0] | null> {
    const aliasMap: Record<string, string> = {
      'book-alchemist': 'book-the-alchemist',
      'book_white_nights': 'book-white-nights',
    };
    const resolvedId = aliasMap[id] || id;
    const verifiedFound = VERIFIED_BOOK_CATALOG.find((b) => b.id === resolvedId);
    if (verifiedFound) return verifiedFound;

    if (typeof window !== 'undefined') {
      try {
        const res = await fetch(resolveApiUrl(`/api/books/${encodeURIComponent(id)}`));
        if (res.ok) {
          const data = await res.json();
          if (data.book) {
            return normalizeCatalogBook(data.book);
          }
        }
      } catch {}
    }

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable) {
      try {
        const docRef = doc(db, 'books', id);
        const docSnap = await withFirestoreTimeout(getDoc(docRef), 2500);
        if (docSnap.exists()) {
          return normalizeCatalogBook({ id: docSnap.id, ...docSnap.data() });
        }
      } catch (err) {
        logger.warn('BookService', 'Firestore getBookById failed', err);
      }
    }

    return null;
  }

  /**
   * Search books specifically (approved Explore books only)
   */
  public static async searchBooks(queryStr: string): Promise<typeof VERIFIED_BOOK_CATALOG> {
    return this.getBooks({ searchQuery: queryStr });
  }

  /**
   * Get all unique authors with their approved books count
   */
  public static async getAuthors(): Promise<{ name: string; bookCount: number; books: typeof VERIFIED_BOOK_CATALOG }[]> {
    const approvedBooks = await this.getBooks();
    const authorMap = new Map<string, typeof VERIFIED_BOOK_CATALOG>();

    approvedBooks.forEach((book) => {
      book.authors.forEach((author) => {
        if (!authorMap.has(author)) {
          authorMap.set(author, []);
        }
        authorMap.get(author)!.push(book);
      });
    });

    return Array.from(authorMap.entries()).map(([name, books]) => ({
      name,
      bookCount: books.length,
      books,
    }));
  }

  /**
   * Get books grouped by popular literary shelves
   */
  public static getCuratedShelves(
    booksSource: typeof VERIFIED_BOOK_CATALOG = VERIFIED_BOOK_CATALOG,
    locale: 'fa' | 'en' | 'ar' = 'fa'
  ) {
    const source = booksSource.length > 0 ? booksSource : VERIFIED_BOOK_CATALOG;
    const verifiedIds = new Set(VERIFIED_BOOK_CATALOG.map((b) => b.id));
    const newlyApprovedBooks = source.filter((b) => !verifiedIds.has(b.id));

    const copy = {
      fa: {
        communityTitle: 'تازه‌ترین کتاب‌های تأییدشده جامعه',
        communitySub: 'کتاب‌های افزوده‌شده توسط کاربران که پس از تأیید مدیریت در کاوش منتشر شده‌اند',
        mostTitle: 'پرگفت‌وگوترین آثار جامعه',
        mostSub: 'کتاب‌هایی که بیشترین اتاق‌های هم‌نشینی را رقم زده‌اند',
        existTitle: 'فلسفه و اگزیستانسیالیسم',
        existSub: 'اندیشه پیرامون آزادی، اضطراب وجودی و جستجوی معنا',
        persianTitle: 'ادبیات درخشان و رمان فارسی',
        persianSub: 'از شاهکارهای هدایت و معروفی تا غزلیات حافظ',
        psychTitle: 'روان‌شناسی و خودکاوی',
        psychSub: 'پیوند عمیق ادبیات داستانی با لایه‌های پنهان روان آدمی',
      },
      en: {
        communityTitle: 'Newly Approved Community Picks',
        communitySub: 'Reader-submitted editions reviewed and published to the explore library',
        mostTitle: 'Most Discussed Editions',
        mostSub: 'Books sparking the liveliest live audio salons on LibRoom',
        existTitle: 'Philosophy & Existentialism',
        existSub: 'Reflections on freedom, absurdity, anxiety, and the search for meaning',
        persianTitle: 'Luminous Persian Literature',
        persianSub: 'From Hedayat and Maroufi to the timeless ghazals of Hafez',
        psychTitle: 'Psychology & Inner Life',
        psychSub: 'Where narrative craft meets the hidden currents of the human mind',
      },
      ar: {
        communityTitle: 'أحدث الكتب المعتمدة من المجتمع',
        communitySub: 'إصدارات أضافها القرّاء ونُشرت في مكتبة الاستكشاف بعد المراجعة',
        mostTitle: 'الأعمال الأكثر نقاشاً',
        mostSub: 'الكتب التي أثارت أكبر عدد من المجالس الصوتية في لايبروم',
        existTitle: 'الفلسفة والوجودية',
        existSub: 'تأملات في الحرية والقلق الوجودي والبحث عن المعنى',
        persianTitle: 'روائع الأدب والرواية الفارسية',
        persianSub: 'من روائع هدايت ومعروفي إلى غزليات حافظ الشيرازي',
        psychTitle: 'علم النفس واكتشاف الذات',
        psychSub: 'تقاطع الأدب القصصي مع أعماق النفس البشرية',
      },
    }[locale];

    const shelves = [
      ...(newlyApprovedBooks.length > 0
        ? [
            {
              id: 'community-approved',
              title: copy.communityTitle,
              subtitle: copy.communitySub,
              books: newlyApprovedBooks,
            },
          ]
        : []),
      {
        id: 'most-discussed',
        title: copy.mostTitle,
        subtitle: copy.mostSub,
        books: source.slice(0, 6),
      },
      {
        id: 'existentialism',
        title: copy.existTitle,
        subtitle: copy.existSub,
        books: source.filter((b) => b.topicIds?.includes('philosophy')),
      },
      {
        id: 'persian-classics',
        title: copy.persianTitle,
        subtitle: copy.persianSub,
        books: source.filter(
          (b) =>
            b.id === 'book-blind-owl' ||
            b.id === 'book-symphony-of-dead' ||
            b.id === 'book-her-eyes' ||
            b.id === 'book-hafez' ||
            b.id === 'book-mashrooteh'
        ),
      },
      {
        id: 'psychology-mind',
        title: copy.psychTitle,
        subtitle: copy.psychSub,
        books: source.filter((b) => b.topicIds?.includes('psychology')),
      },
    ];

    return shelves.filter((s) => s.books.length > 0);
  }

  /**
   * Check if a book is bookmarked
   */
  public static isBookBookmarked(bookId: string): boolean {
    return bookmarkedBooksStore.has(bookId);
  }

  /**
   * Toggle bookmark state for a book with localStorage and Firestore persistence
   */
  public static toggleBookmarkBook(bookId: string): boolean {
    const wasBookmarked = bookmarkedBooksStore.has(bookId);
    if (wasBookmarked) {
      bookmarkedBooksStore.delete(bookId);
    } else {
      bookmarkedBooksStore.add(bookId);
    }
    saveBookmarkedBooks(bookmarkedBooksStore);

    const isNowBookmarked = !wasBookmarked;

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser) {
      const uid = auth.currentUser.uid;
      const bookmarkId = `book_${bookId}`;
      const bookmarkRef = doc(db, 'users', uid, 'bookmarks', bookmarkId);
      if (isNowBookmarked) {
        setDoc(bookmarkRef, {
          id: bookmarkId,
          userId: uid,
          targetType: 'book',
          targetId: bookId,
          createdAt: new Date().toISOString(),
        }).catch(() => {});
      } else {
        deleteDoc(bookmarkRef).catch(() => {});
      }
    }

    return isNowBookmarked;
  }

  /**
   * Get all bookmarked books
   */
  public static async getBookmarkedBooks(): Promise<typeof VERIFIED_BOOK_CATALOG> {
    const all = await this.getBooks();
    return all.filter((b) => bookmarkedBooksStore.has(b.id));
  }
}

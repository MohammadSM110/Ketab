/**
 * KetabGap - Localized Catalog Overlays (EN & AR)
 * Keeps underlying IDs, Persian source records, and Firestore structures untouched
 * while providing rich English and Arabic literary translations for Books, Topics,
 * Sample Rooms, and Seed Hosts.
 */

import type { SupportedLocale } from './I18nContext';
import type { Book, Topic } from '../../types';
import type { FeedRoomData } from '../../services/mock/mockFeedData';

interface LocalizedBookOverlay {
  title: string;
  authors: string[];
  translator?: string;
  publisher?: string;
  categoryName: string;
  description: string;
}

interface LocalizedTopicOverlay {
  name: string;
  description: string;
}

interface LocalizedRoomOverlay {
  title: string;
  subtitle?: string;
  description?: string;
  sessionSummary?: string;
  categoryName: string;
  activityText: string;
  friendsText: string;
  hostDisplayName?: string;
  bookTitle?: string;
  bookAuthors?: string[];
}

const BOOK_OVERLAYS: Record<'en' | 'ar', Record<string, LocalizedBookOverlay>> = {
  en: {
    'book-white-nights': {
      title: 'White Nights',
      authors: ['Fyodor Dostoevsky'],
      categoryName: 'Psychology & Fiction',
      description: 'A tender, melancholic chronicle of four nights in Saint Petersburg where a solitary dreamer meets Nastenka beside the quiet canals.',
    },
    'book-the-stranger': {
      title: 'The Stranger',
      authors: ['Albert Camus'],
      categoryName: 'Philosophy & Existentialism',
      description: 'Camus’s stark portrait of Meursault, a man judged not merely for an act on a sunlit beach, but for refusing social pretense.',
    },
    'book-blind-owl': {
      title: 'The Blind Owl',
      authors: ['Sadegh Hedayat'],
      categoryName: 'Literature & Surrealism',
      description: 'A haunting landmark of modern Persian fiction exploring solitude, obsession, memory, and the labyrinth of the psyche.',
    },
    'book-1984': {
      title: '1984',
      authors: ['George Orwell'],
      categoryName: 'Sociology & Dystopia',
      description: 'Orwell’s chilling vision of surveillance, Newspeak, doublethink, and Winston Smith’s fragile rebellion against historical erasure.',
    },
    'book-crime-and-punishment': {
      title: 'Crime and Punishment',
      authors: ['Fyodor Dostoevsky'],
      categoryName: 'Psychology & Classics',
      description: 'An intense psychological dissection of Raskolnikov’s moral torment, guilt, and search for redemption in nineteenth-century Saint Petersburg.',
    },
    'book-when-nietzsche-wept': {
      title: 'When Nietzsche Wept',
      authors: ['Irvin D. Yalom'],
      categoryName: 'Psychology & Philosophy',
      description: 'A philosophical novel set in 1882 Vienna imagining a transformative dialogue between physician Josef Breuer and Friedrich Nietzsche.',
    },
    'book-mans-search': {
      title: "Man's Search for Meaning",
      authors: ['Viktor E. Frankl'],
      categoryName: 'Psychology & Logotherapy',
      description: 'Viktor Frankl’s enduring memoir and logotherapy thesis on inner freedom, resilience, and discovering purpose amid extreme suffering.',
    },
    'book-her-eyes': {
      title: 'Her Eyes',
      authors: ['Bozorg Alavi'],
      categoryName: 'Modern Persian Literature',
      description: 'The mystery behind Master Makan’s final portrait—weaving love, political resistance, and art in modern Iranian literary history.',
    },
    'book-symphony-of-dead': {
      title: 'Symphony of the Dead',
      authors: ['Abbas Maroufi'],
      categoryName: 'Modern Fiction',
      description: 'Structured in four symphonic movements, Maroufi’s masterpiece follows Aydin Orkhani and the tragic silencing of genius in Ardabil.',
    },
    'book-unbearable-lightness': {
      title: 'The Unbearable Lightness of Being',
      authors: ['Milan Kundera'],
      categoryName: 'Philosophy & Novels',
      description: 'Kundera weaves the lives of Tomas, Tereza, Sabina, and Franz against eternal return, intimacy, and the weight of choices.',
    },
    'book-fraction-of-whole': {
      title: 'A Fraction of the Whole',
      authors: ['Steve Toltz'],
      categoryName: 'Contemporary Fiction',
      description: 'A darkly comic, sprawling saga of eccentric father Martin Dean and his son Jasper grappling with legacy and fear of the ordinary.',
    },
    'book-hafez': {
      title: 'Divan of Hafez',
      authors: ['Hafez of Shiraz'],
      categoryName: 'Persian Poetry & Mysticism',
      description: 'The luminous ghazals of Hafez—celebrating layered metaphor, spiritual wit, love, and gentle critique of hypocrisy.',
    },
    'book-blindness': {
      title: 'Blindness',
      authors: ['José Saramago'],
      categoryName: 'Sociology & Allegory',
      description: 'When an epidemic of white blindness strikes an unnamed city, social conventions fracture and human conscience faces a stark test.',
    },
    'book-metamorphosis': {
      title: 'The Metamorphosis',
      authors: ['Franz Kafka'],
      categoryName: 'Classics & Existentialism',
      description: 'Gregor Samsa wakes transformed into a monstrous insect—an unforgettable parable of alienation, duty, and familial rejection.',
    },
    'book-zarathustra': {
      title: 'Thus Spoke Zarathustra',
      authors: ['Friedrich Nietzsche'],
      categoryName: 'Philosophy',
      description: 'Nietzsche’s poetic philosophical work introducing the three metamorphoses of the spirit, eternal recurrence, and self-overcoming.',
    },
    'book-the-clown': {
      title: 'The Clown',
      authors: ['Heinrich Böll'],
      categoryName: 'Modern European Fiction',
      description: 'Hans Schnier’s candid telephone monologue in postwar Bonn—an unflinching look at memory, hypocrisy, and lost love.',
    },
    'book-the-alchemist': {
      title: 'The Alchemist',
      authors: ['Paulo Coelho'],
      categoryName: 'Personal Growth & Fiction',
      description: 'Santiago’s desert pilgrimage from Andalusia to the Pyramids in pursuit of his Personal Legend and the language of omens.',
    },
    'book-hundred-years': {
      title: 'One Hundred Years of Solitude',
      authors: ['Gabriel García Márquez'],
      categoryName: 'Magical Realism',
      description: 'Seven generations of the Buendía family in Macondo—a landmark of magical realism, time, and cyclical solitude.',
    },
    'book-pride-prejudice': {
      title: 'Pride and Prejudice',
      authors: ['Jane Austen'],
      categoryName: 'Classics & Social Satire',
      description: 'Elizabeth Bennet and Mr. Darcy navigate wit, class pride, and self-discovery in Austen’s enduring Regency comedy of manners.',
    },
    'book-ways-of-seeing': {
      title: 'Ways of Seeing',
      authors: ['John Berger'],
      categoryName: 'Art Criticism & Visual Culture',
      description: 'John Berger’s seminal inquiry into how reproduction, advertising, and perspective transform the way we look at art.',
    },
    'book-mashrooteh': {
      title: 'History of the Iranian Constitutional Revolution',
      authors: ['Ahmad Kasravi'],
      categoryName: 'History',
      description: 'A foundational chronicle of the intellectual, civic, and political turning points of Iran’s early twentieth-century Constitutional movement.',
    },
  },
  ar: {
    'book-white-nights': {
      title: 'الليالي البيضاء',
      authors: ['فيودور دوستويفسكي'],
      categoryName: 'علم النفس والأدب القصصي',
      description: 'حكاية شاعرية شجية عن أربع ليالٍ يلتقي فيها شاب حالم وحيد بالفتاة ناستينكا على ضفاف قنوات سانت بطرسبرغ.',
    },
    'book-the-stranger': {
      title: 'الغريب',
      authors: ['ألبير كامو'],
      categoryName: 'الفلسفة والوجودية',
      description: 'رائعة كامو الخالدة عن ميرسو الذي ترفض محكمته صراحته العارية ورفضه للمشاعر المصطنعة.',
    },
    'book-blind-owl': {
      title: 'البومة العمياء',
      authors: ['صادق هدايت'],
      categoryName: 'الأدب والسريالية',
      description: 'علامة فارقة في الأدب الفارسي الحديث تستكشف أعماق العزلة والذاكرة وتأملات النفس البشرية.',
    },
    'book-1984': {
      title: '١٩٨٤',
      authors: ['جورج أورويل'],
      categoryName: 'علم الاجتماع والديستوبيا',
      description: 'رؤية أورويل القاتمة لسلطة المراقبة واللغة المزدوجة وصراع ونستون سميث لحفظ الذاكرة الحرة.',
    },
    'book-crime-and-punishment': {
      title: 'الجريمة والعقاب',
      authors: ['فيودور دوستويفسكي'],
      categoryName: 'علم النفس والكلاسيكيات',
      description: 'تشريح نفسي عميق لعذاب ضمير راسكولنيكوف وبحثه عن الخلاص الأخلاقي.',
    },
    'book-when-nietzsche-wept': {
      title: 'عندما بكى نيتشه',
      authors: ['إرفين يالوم'],
      categoryName: 'علم النفس والفلسفة',
      description: 'حوار تخيلي عميق في فيينا عام ١٨٨٢ بين الطبيب جوزيف بروير والفيلسوف فريدريك نيتشه.',
    },
    'book-mans-search': {
      title: 'الإنسان يبحث عن المعنى',
      authors: ['فيكتور فرانكل'],
      categoryName: 'علم النفس والعلاج بالمعنى',
      description: 'تأملات فيكتور فرانكل في الحرية الداخلية والصمود واكتشاف المعنى في أقسى ظروف الحياة.',
    },
    'book-her-eyes': {
      title: 'عيناها',
      authors: ['بزرك علوي'],
      categoryName: 'الأدب الفارسي الحديث',
      description: 'لغز اللوحة الأخيرة للأستاذ ماكان بين الفن والحب والنضال في التاريخ المعاصر.',
    },
    'book-symphony-of-dead': {
      title: 'سيمفونية الموتى',
      authors: ['عباس معروفي'],
      categoryName: 'الرواية المعاصرة',
      description: 'عمل روائي مبني على أربع حركات سيمفونية يروي مأساة آيدين أورخاني وتيار الوعي في أردبيل.',
    },
    'book-unbearable-lightness': {
      title: 'كائن لا تُحتمل خفته',
      authors: ['ميلان كونديرا'],
      categoryName: 'الفلسفة والرواية',
      description: 'يتتبع كونديرا حياة توما وتيريزا وسابينا وفرانس عبر أسئلة العود الأبدي والخيارات المصيرية.',
    },
    'book-fraction-of-whole': {
      title: 'جزء من الكل',
      authors: ['ستيف تولتز'],
      categoryName: 'الأدب المعاصر',
      description: 'ملحمة ساخرة عميقة عن مارتن دين وابنه جاسبر في مواجهة الخوف من الحياة العادية.',
    },
    'book-hafez': {
      title: 'ديوان حافظ الشيرازي',
      authors: ['حافظ الشيرازي'],
      categoryName: 'الشعر والتصوف',
      description: 'غزليات حافظ التي تمزج بين التورية العميقة والروحانية ونقد الرياء بلطف وشاعرية.',
    },
    'book-blindness': {
      title: 'العمى',
      authors: ['جوزيه ساراماغو'],
      categoryName: 'علم الاجتماع والتمثيل الأخلاقي',
      description: 'حكاية رمزية مؤثرة عن هشاشة الأعراف المدنية عندما يجتاح مدينة وباء العمى الأبيض.',
    },
    'book-metamorphosis': {
      title: 'المسخ',
      authors: ['فرانتس كافكا'],
      categoryName: 'الأدب الكلاسيكي والوجودية',
      description: 'تحول غريغور سامسا في رمز أدبي خالد للاغتراب الإنساني وثقل الواجب.',
    },
    'book-zarathustra': {
      title: 'هكذا تكلم زرادشت',
      authors: ['فريدريك نيتشه'],
      categoryName: 'الفلسفة',
      description: 'عمل نيتشه الفلسفي الشعري حول تحولات الروح الثلاثة والعود الأبدي وتجاوز الذات.',
    },
    'book-the-clown': {
      title: 'آراء مهرج',
      authors: ['هاينريش بول'],
      categoryName: 'الرواية الأوروبية الحديثة',
      description: 'مونولوج هانس شنير الصادق في ألمانيا ما بعد الحرب في مواجهة الذاكرة والمجتمع.',
    },
    'book-the-alchemist': {
      title: 'الخيميائي',
      authors: ['باولو كويلو'],
      categoryName: 'تطوير الذات والرواية',
      description: 'رحلة الراعي سانتياغو من الأندلس إلى الأهرام بحثاً عن أسطورته الشخصية.',
    },
    'book-hundred-years': {
      title: 'مئة عام من العزلة',
      authors: ['غابرييل غارثيا ماركيز'],
      categoryName: 'الواقعية السحرية',
      description: 'ملحمة عائلة بوينديا في ماكوندو عبر سبعة أجيال من الذاكرة والعزلة.',
    },
    'book-pride-prejudice': {
      title: 'كبرياء وتحامل',
      authors: ['جين أوستن'],
      categoryName: 'الكلاسيكيات والنقد الاجتماعي',
      description: 'ذكاء إليزابيث بينيت وكبرياء دارسي في لوحة ساخرة رفيعة عن المجتمع الإنجليزي.',
    },
    'book-ways-of-seeing': {
      title: 'طرق الرؤية',
      authors: ['جون بيرجر'],
      categoryName: 'نقد الفن والثقافة البصرية',
      description: 'دراسة رائدة حول كيف غيّرت وسائل الإعلام والإعلان علاقتنا بتاريخ الفن.',
    },
    'book-mashrooteh': {
      title: 'تاريخ الحركة الدستورية الإيرانية',
      authors: ['أحمد كسروي'],
      categoryName: 'التاريخ',
      description: 'رصد تاريخي معمّق للتحولات الفكرية والمدنية في بدايات القرن العشرين.',
    },
  },
};

const TOPIC_OVERLAYS: Record<'en' | 'ar', Record<string, LocalizedTopicOverlay>> = {
  en: {
    psychology: {
      name: 'Psychology',
      description: 'Psychoanalysis, self-discovery, human emotion, and behavioral insight through literature.',
    },
    philosophy: {
      name: 'Philosophy',
      description: 'Fundamental questions of existence, ethics, meaning, and close readings of great thinkers.',
    },
    literature: {
      name: 'Literature',
      description: 'World literary masterpieces, modern novels, and timeless poetic traditions.',
    },
    history: {
      name: 'History',
      description: 'Civilizations, the history of ideas, and primary historical narratives.',
    },
    art: {
      name: 'Art & Aesthetics',
      description: 'Art criticism, visual culture, aesthetics, and where visual arts meet literature.',
    },
    sociology: {
      name: 'Sociology',
      description: 'Social structures, modern culture, and the tensions of collective life.',
    },
    poetry: {
      name: 'Poetry & Verse',
      description: 'Unpacking classical ghazals of Hafez, Rumi, and Saadi alongside modern verse.',
    },
    novels: {
      name: 'Novels & Fiction',
      description: 'Close analysis of landmark twentieth-century novels, narrative craft, and character psychology.',
    },
    self_growth: {
      name: 'Personal Growth',
      description: 'Mental habits, clarity of thought, and lifelong reflective reading.',
    },
    cinema: {
      name: 'Cinema & Drama',
      description: 'The dialogue between literature, screenwriting, film adaptations, and dramatic narrative.',
    },
  },
  ar: {
    psychology: {
      name: 'علم النفس',
      description: 'التحليل النفسي ومعرفة الذات وعواطف الإنسان في مرايا الأدب.',
    },
    philosophy: {
      name: 'الفلسفة',
      description: 'الأسئلة الكبرى للوجود والمعنى والأخلاق وقراءة نصوص المفكرين.',
    },
    literature: {
      name: 'الأدب',
      description: 'روائع الأدب العالمي والرواية الحديثة والتقاليد الشعرية الكلاسيكية.',
    },
    history: {
      name: 'التاريخ',
      description: 'تحولات الحضارات وتاريخ الأفكار ومطالعة السرديات التاريخية.',
    },
    art: {
      name: 'الفن والجمال',
      description: 'نقد الفن وعلم الجمال وتقاطعات الفنون البصرية مع الأدب.',
    },
    sociology: {
      name: 'علم الاجتماع',
      description: 'تحليل البنى الاجتماعية والثقافة المعاصرة وتحديات العيش المشترك.',
    },
    poetry: {
      name: 'الشعر والغزل',
      description: 'تأمل روائع الغزل الكلاسيكي والشعر الحديث وإيقاعاته.',
    },
    novels: {
      name: 'الرواية والقصة',
      description: 'نقد وتحليل الروايات الخالدة وبناء الحبكة والشخصيات.',
    },
    self_growth: {
      name: 'تطوير الذات',
      description: 'وضوح التفكير وبناء العادات الذهنية والتعلّم المستمر.',
    },
    cinema: {
      name: 'السينما والدراما',
      description: 'الصلة الإبداعية بين الأدب والسيناريو والاقتباسات السينمائية.',
    },
  },
};

const HOST_NAME_OVERLAYS: Record<'en' | 'ar', Record<string, string>> = {
  en: {
    user_sara_ahmadi: 'Sara Ahmadi',
    user_ali_rezaei: 'Ali Rezaei',
    user_maryam_tehrani: 'Maryam Tehrani',
    user_reza_moradi: 'Reza Moradi',
    user_mina: 'Mina Karimi',
    user_babak: 'Babak Nouri',
    user_negar: 'Negar Sabouri',
    user_farhad: 'Farhad Rostami',
    user_parisa: 'Parisa Danesh',
    user_arash: 'Arash Shams',
    user_niloufar: 'Niloufar Ebadi',
  },
  ar: {
    user_sara_ahmadi: 'سارة أحمدي',
    user_ali_rezaei: 'علي رضائي',
    user_maryam_tehrani: 'مريم طهراني',
    user_reza_moradi: 'رضا مرادي',
    user_mina: 'مينا كريمي',
    user_babak: 'بابك نوري',
    user_negar: 'نغار صبوري',
    user_farhad: 'فرهاد رستمي',
    user_parisa: 'بريسا دانش',
    user_arash: 'آرش شمس',
    user_niloufar: 'نيلوفر عبادي',
  },
};

const ROOM_OVERLAYS: Record<'en' | 'ar', Record<string, LocalizedRoomOverlay>> = {
  en: {
    'room-1-white-nights': {
      title: 'White Nights: Daydreaming & Solitude in Saint Petersburg',
      subtitle: 'Novella Salon · Fyodor Dostoevsky',
      description: 'A gentle discussion of four nights spent walking Saint Petersburg canals with a lonely dreamer and Nastenka.',
      sessionSummary: 'In this 85-minute salon we explored daydreaming as a defense mechanism and Nastenka as a catalyst for emotional awakening.',
      categoryName: 'Psychology',
      activityText: 'Recorded · 85 min',
      friendsText: 'With Sara Ahmadi, Mina Karimi & 34 readers',
    },
    'room-2-the-stranger': {
      title: 'Meursault & Alienation from Social Conventions',
      subtitle: 'Existentialism & Absurdism · Albert Camus',
      categoryName: 'Philosophy',
      activityText: 'Live now · 18 listeners',
      friendsText: 'Hosted by Maryam Tehrani & 18 attendees',
    },
    'room-3-the-blind-owl': {
      title: 'Wounds That Gnaw at the Soul in Solitude',
      subtitle: 'Psychological Symbolism · Sadegh Hedayat',
      categoryName: 'Literature',
      activityText: 'Scheduled · Tomorrow 8:00 PM',
      friendsText: '24 interested readers',
    },
    'room-4-1984': {
      title: 'Control of Language, Thought & Historical Memory',
      subtitle: 'Surveillance Dystopia · George Orwell',
      categoryName: 'Sociology',
      activityText: 'Live now · 42 listeners',
      friendsText: 'With Arash Shams & 42 attendees',
    },
    'room-5-crime-and-punishment': {
      title: "Raskolnikov's Tormented Conscience & the Illusion of Superiority",
      subtitle: 'Anatomy of Guilt · Fyodor Dostoevsky',
      categoryName: 'Psychology',
      activityText: 'Scheduled · Friday 7:30 PM',
      friendsText: '51 interested readers',
    },
    'room-6-when-nietzsche-wept': {
      title: 'Where Psychotherapy Meets Existential Philosophy in 1882 Vienna',
      subtitle: 'Dr. Breuer & Nietzsche · Irvin D. Yalom',
      categoryName: 'Psychology',
      activityText: 'Recorded · 95 min',
      friendsText: 'With Ali Rezaei & 29 attendees',
    },
    'room-7-mans-search-for-meaning': {
      title: 'Discovering Meaning Amid Extreme Human Suffering',
      subtitle: 'Logotherapy & Inner Freedom · Viktor Frankl',
      categoryName: 'Personal Growth',
      activityText: 'Scheduled · Sunday 9:00 PM',
      friendsText: '63 interested readers',
    },
    'room-8-her-eyes': {
      title: "The Secret Behind Master Makan's Painting & Farangis's Story",
      subtitle: 'Love, Art & Resistance · Bozorg Alavi',
      categoryName: 'Literature',
      activityText: 'Recorded · 70 min',
      friendsText: 'With Negar Sabouri & 22 attendees',
    },
    'room-9-symphony-of-the-dead': {
      title: 'Aydin Orkhani & the Silencing of Genius in Winter Ardabil',
      subtitle: 'Stream of Consciousness · Abbas Maroufi',
      categoryName: 'Novels & Fiction',
      activityText: 'Live now · 31 listeners',
      friendsText: 'With Sara Ahmadi & 31 attendees',
    },
    'room-10-unbearable-lightness': {
      title: 'Unbearable Lightness or Meaningful Weight?',
      subtitle: 'Tomas, Tereza, Sabina & Eternal Return · Milan Kundera',
      categoryName: 'Philosophy',
      activityText: 'Scheduled · Saturday 8:30 PM',
      friendsText: '37 interested readers',
    },
    'room-11-fraction-of-the-whole': {
      title: 'A Dark Comedy of Eccentricity, Fear & Paternal Legacy',
      subtitle: 'Martin & Jasper Dean · Steve Toltz',
      categoryName: 'Novels & Fiction',
      activityText: 'Recorded · 80 min',
      friendsText: 'With Farhad Rostami & 19 attendees',
    },
    'room-12-hafez': {
      title: 'Satire, Rendi & Layered Metaphor in the Ghazals of Hafez',
      subtitle: 'Close Reading of Hafez of Shiraz',
      categoryName: 'Poetry & Verse',
      activityText: 'Live now · 48 listeners',
      friendsText: 'With Babak Nouri & 48 attendees',
    },
    'room-13-the-alchemist': {
      title: "Personal Legend & the Hero's Journey in The Alchemist",
      subtitle: 'From Andalusia to the Pyramids · Paulo Coelho',
      categoryName: 'Personal Growth',
      activityText: 'Recorded · 65 min',
      friendsText: 'With Niloufar Ebadi & 27 attendees',
    },
    'room-14-the-clown': {
      title: 'Hans Schnier: The Honest Clown Facing Postwar Society',
      subtitle: 'A Phone Monologue in Bonn · Heinrich Böll',
      categoryName: 'Literature',
      activityText: 'Scheduled · Tuesday 8:00 PM',
      friendsText: '16 interested readers',
    },
    'room-15-ways-of-seeing': {
      title: 'Image Reproduction & Shifting Meaning in the Media Age',
      subtitle: 'Critique of Visual Culture · John Berger',
      categoryName: 'Art & Aesthetics',
      activityText: 'Recorded · 75 min',
      friendsText: 'With Parisa Danesh & 21 attendees',
    },
    'room-16-mashrooteh': {
      title: 'Revisiting the Constitutional Movement & the Birth of Law',
      subtitle: 'Qajar Intellectual Shifts · Ahmad Kasravi',
      categoryName: 'History',
      activityText: 'Scheduled · Wednesday 7:00 PM',
      friendsText: '28 interested readers',
    },
    'room-17-thus-spoke-zarathustra': {
      title: 'Three Metamorphoses: From Camel and Lion to the Creative Child',
      subtitle: 'A Book for All and None · Friedrich Nietzsche',
      categoryName: 'Philosophy',
      activityText: 'Recorded · 110 min',
      friendsText: 'With Ali Rezaei & 44 attendees',
    },
    'room-18-hundred-years-of-solitude': {
      title: 'Macondo, the Insomnia Plague & the Solitude of the Buendías',
      subtitle: 'Magical Realism Masterpiece · Gabriel García Márquez',
      categoryName: 'Novels & Fiction',
      activityText: 'Scheduled · Thursday 9:00 PM',
      friendsText: '56 interested readers',
    },
    'room-19-blindness': {
      title: 'Fragility of Civic Conventions Under the White Blindness',
      subtitle: 'Moral & Social Allegory · José Saramago',
      categoryName: 'Sociology',
      activityText: 'Recorded · 90 min',
      friendsText: 'With Arash Shams & 33 attendees',
    },
    'room-20-the-metamorphosis': {
      title: 'Gregor Samsa & Human Alienation Within the Gears of Duty',
      subtitle: 'Alienation & Family Rejection · Franz Kafka',
      categoryName: 'Literature',
      activityText: 'Scheduled · Monday 8:30 PM',
      friendsText: '41 interested readers',
    },
    'room-21-pride-and-prejudice': {
      title: 'Elizabeth Bennet’s Wit, Darcy’s Pride & Regency Class Satire',
      subtitle: 'Subtle Irony & Recognition · Jane Austen',
      categoryName: 'Novels & Fiction',
      activityText: 'Recorded · 78 min',
      friendsText: 'With Mina Karimi & 26 attendees',
    },
  },
  ar: {
    'room-1-white-nights': {
      title: 'الليالي البيضاء: أحلام اليقظة والعزلة في سانت بطرسبرغ',
      subtitle: 'رواية قصيرة شاعرية · فيودور دوستويفسكي',
      description: 'حوار دافئ حول أربع ليالٍ بين شاب حالم وناستينكا على ضفاف القنوات وحدود الحب والخيال.',
      sessionSummary: 'ناقشنا في هذه الجلسة التي امتدت ٨٥ دقيقة آلية الهروب إلى الخيال ودور ناستينكا في اليقظة العاطفية.',
      categoryName: 'علم النفس',
      activityText: 'مسجّل · ٨٥ دقيقة',
      friendsText: 'بمشاركة سارة أحمدي ومينا كريمي و٣٤ مستمعاً',
    },
    'room-2-the-stranger': {
      title: 'ميرسو وأزمة الاغتراب عن الأعراف الاجتماعية',
      subtitle: 'الوجودية والعبث · ألبير كامو',
      categoryName: 'الفلسفة',
      activityText: 'مباشر الآن · ١٨ مستمعاً',
      friendsText: 'باستضافة مريم طهراني و١٨ مشاركاً',
    },
    'room-3-the-blind-owl': {
      title: 'الجراح التي تنهش الروح في العزلة',
      subtitle: 'الرمزية النفسية · صادق هدايت',
      categoryName: 'الأدب',
      activityText: 'مجدول · غداً ٨:٠٠ مساءً',
      friendsText: '٢٤ قارئاً مهتماً',
    },
    'room-4-1984': {
      title: 'الهيمنة على اللغة والفكر والذاكرة التاريخية',
      subtitle: 'ديستوبيا المراقبة والأخ الأكبر · جورج أورويل',
      categoryName: 'علم الاجتماع',
      activityText: 'مباشر الآن · ٤٢ مستمعاً',
      friendsText: 'مع آرش شمس و٤٢ مشاركاً',
    },
    'room-5-crime-and-punishment': {
      title: 'ضمير راسكولنيكوف المعذب ووهم الإنسان الأعلى',
      subtitle: 'تشريح الذنب والندم · دوستويفسكي',
      categoryName: 'علم النفس',
      activityText: 'مجدول · الجمعة ٧:٣٠ مساءً',
      friendsText: '٥١ قارئاً مهتماً',
    },
    'room-6-when-nietzsche-wept': {
      title: 'تلاقي العلاج النفسي والفلسفة الوجودية في فيينا ١٨٨٢',
      subtitle: 'لقاء بروير ونيتشه · إرفين يالوم',
      categoryName: 'علم النفس',
      activityText: 'مسجّل · ٩٥ دقيقة',
      friendsText: 'مع علي رضائي و٢٩ مشاركاً',
    },
    'room-7-mans-search-for-meaning': {
      title: 'البحث عن المعنى في قلب أقسى التجارب الإنسانية',
      subtitle: 'العلاج بالمعنى وحرية الإرادة · فيكتور فرانكل',
      categoryName: 'تطوير الذات',
      activityText: 'مجدول · الأحد ٩:٠٠ مساءً',
      friendsText: '٦٣ قارئاً مهتماً',
    },
    'room-8-her-eyes': {
      title: 'سر لوحة الأستاذ ماكان وحكاية فرنغيس',
      subtitle: 'الحب والفن والنضال · بزرك علوي',
      categoryName: 'الأدب',
      activityText: 'مسجّل · ٧٠ دقيقة',
      friendsText: 'مع نغار صبوري و٢٢ مشاركاً',
    },
    'room-9-symphony-of-the-dead': {
      title: 'آيدين أورخاني ومأساة خمود العبقرية في شتاء أردبيل',
      subtitle: 'تيار الوعي وأربع حركات روائية · عباس معروفي',
      categoryName: 'الرواية والقصة',
      activityText: 'مباشر الآن · ٣١ مستمعاً',
      friendsText: 'مع سارة أحمدي و٣١ مشاركاً',
    },
    'room-10-unbearable-lightness': {
      title: 'خفة لا تُحتمل أم ثقل ذو معنى؟',
      subtitle: 'توما وتيريزا وسابينا والعود الأبدي · ميلان كونديرا',
      categoryName: 'الفلسفة',
      activityText: 'مجدول · السبت ٨:٣٠ مساءً',
      friendsText: '٣٧ قارئاً مهتماً',
    },
    'room-11-fraction-of-the-whole': {
      title: 'كوميديا سوداء عن الخوف من العادية وإرث الأب',
      subtitle: 'قصة مارتن وجاسبر دين · ستيف تولتز',
      categoryName: 'الرواية والقصة',
      activityText: 'مسجّل · ٨٠ دقيقة',
      friendsText: 'مع فرهاد رستمي و١٩ مشاركاً',
    },
    'room-12-hafez': {
      title: 'الظرافة والتورية متعددة الطبقات في غزليات حافظ',
      subtitle: 'قراءة نقدية في ديوان حافظ الشيرازي',
      categoryName: 'الشعر والغزل',
      activityText: 'مباشر الآن · ٤٨ مستمعاً',
      friendsText: 'مع بابك نوري و٤٨ مشاركاً',
    },
    'room-13-the-alchemist': {
      title: 'الأسطورة الشخصية ورحلة البطل في الخيميائي',
      subtitle: 'رحلة سانتياغو من الأندلس إلى الأهرام · باولو كويلو',
      categoryName: 'تطوير الذات',
      activityText: 'مسجّل · ٦٥ دقيقة',
      friendsText: 'مع نيلوفر عبادي و٢٧ مشاركاً',
    },
    'room-14-the-clown': {
      title: 'هانس شنير: المهرج الصادق أمام مجتمع ما بعد الحرب',
      subtitle: 'مونولوج هاتفي في بون · هاينريش بول',
      categoryName: 'الأدب',
      activityText: 'مجدول · الثلاثاء ٨:٠٠ مساءً',
      friendsText: '١٦ قارئاً مهتماً',
    },
    'room-15-ways-of-seeing': {
      title: 'إعادة إنتاج الصورة وتحول المعنى في عصر الإعلام',
      subtitle: 'نقد الرؤية البصرية والإعلان · جون بيرجر',
      categoryName: 'الفن والجمال',
      activityText: 'مسجّل · ٧٥ دقيقة',
      friendsText: 'مع بريسا دانش و٢١ مشاركاً',
    },
    'room-16-mashrooteh': {
      title: 'إعادة قراءة محطات الحركة الدستورية ونشأة القانون',
      subtitle: 'التحولات الفكرية والسياسية · أحمد كسروي',
      categoryName: 'التاريخ',
      activityText: 'مجدول · الأربعاء ٧:٠٠ مساءً',
      friendsText: '٢٨ قارئاً مهتماً',
    },
    'room-17-thus-spoke-zarathustra': {
      title: 'تحولات الروح الثلاثة: من الجمل والأسد إلى الطفل المبدع',
      subtitle: 'كتاب للجميع ولا لأحد · فريدريك نيتشه',
      categoryName: 'الفلسفة',
      activityText: 'مسجّل · ١١٠ دقيقة',
      friendsText: 'مع علي رضائي و٤٤ مشاركاً',
    },
    'room-18-hundred-years-of-solitude': {
      title: 'ماكوندو ووباء الأرق وعزلة عائلة بوينديا',
      subtitle: 'تحفة الواقعية السحرية · غابرييل غارثيا ماركيز',
      categoryName: 'الرواية والقصة',
      activityText: 'مجدول · الخميس ٩:٠٠ مساءً',
      friendsText: '٥٦ قارئاً مهتماً',
    },
    'room-19-blindness': {
      title: 'هشاشة الأعراف المدنية في اجتياح العمى الأبيض',
      subtitle: 'تمثيل أخلاقي واجتماعي · جوزيه ساراماغو',
      categoryName: 'علم الاجتماع',
      activityText: 'مسجّل · ٩٠ دقيقة',
      friendsText: 'مع آرش شمس و٣٣ مشاركاً',
    },
    'room-20-the-metamorphosis': {
      title: 'غريغور سامسا واغتراب الإنسان في تروس الواجب',
      subtitle: 'النبذ الأسري والاغتراب · فرانتس كافكا',
      categoryName: 'الأدب',
      activityText: 'مجدول · الإثنين ٨:٣٠ مساءً',
      friendsText: '٤١ قارئاً مهتماً',
    },
    'room-21-pride-and-prejudice': {
      title: 'ذكاء إليزابيث بينيت وكبرياء دارسي في عصر ريجنسي',
      subtitle: 'السخرية اللطيفة والمعرفة المتبادلة · جين أوستن',
      categoryName: 'الرواية والقصة',
      activityText: 'مسجّل · ٧٨ دقيقة',
      friendsText: 'مع مينا كريمي و٢٦ مشاركاً',
    },
  },
};

export function localizeBook<T extends Book & { categoryName?: string; translator?: string }>(
  book: T,
  locale: SupportedLocale
): T {
  if (locale === 'fa') return book;
  const overlay = BOOK_OVERLAYS[locale]?.[book.id];
  if (!overlay) return book;
  return {
    ...book,
    title: overlay.title,
    authors: overlay.authors,
    categoryName: overlay.categoryName,
    description: overlay.description,
    translator: locale === 'en' ? undefined : book.translator,
  };
}

export function localizeTopic<T extends Topic>(topic: T, locale: SupportedLocale): T {
  if (locale === 'fa') return topic;
  const overlay = TOPIC_OVERLAYS[locale]?.[topic.id] || TOPIC_OVERLAYS[locale]?.[topic.slug];
  if (!overlay) return topic;
  return {
    ...topic,
    name: overlay.name,
    description: overlay.description,
  };
}

export function localizeHostName(userId: string | undefined, fallbackName: string, locale: SupportedLocale): string {
  if (locale === 'fa' || !userId) return fallbackName;
  return HOST_NAME_OVERLAYS[locale]?.[userId] || fallbackName;
}

export function localizeRoom(room: FeedRoomData, locale: SupportedLocale): FeedRoomData {
  if (locale === 'fa') return room;
  const roomOverlay = ROOM_OVERLAYS[locale]?.[room.id];
  const bookOverlay = BOOK_OVERLAYS[locale]?.[room.bookId];
  const localizedHostName = localizeHostName(
    room.hostUser?.id || room.creatorId,
    room.hostUser?.displayName || '',
    locale
  );

  return {
    ...room,
    title: roomOverlay?.title || room.title,
    subtitle: roomOverlay?.subtitle || room.subtitle,
    description: roomOverlay?.description || room.description,
    sessionSummary: roomOverlay?.sessionSummary || room.sessionSummary,
    categoryName: roomOverlay?.categoryName || room.categoryName,
    activityText: roomOverlay?.activityText || room.activityText,
    friendsText: roomOverlay?.friendsText || room.friendsText,
    bookSnapshot: room.bookSnapshot
      ? {
          ...room.bookSnapshot,
          title: bookOverlay?.title || room.bookSnapshot.title,
          authors: bookOverlay?.authors || room.bookSnapshot.authors,
        }
      : room.bookSnapshot,
    hostUser: room.hostUser
      ? {
          ...room.hostUser,
          displayName: localizedHostName || room.hostUser.displayName,
        }
      : room.hostUser,
  };
}

export function localizeSessionInfo(
  roomId: string | undefined,
  bookId: string | undefined,
  fallback: {
    title?: string;
    subtitle?: string;
    description?: string;
    categoryName?: string;
    bookTitle?: string;
    bookAuthor?: string;
  },
  locale: SupportedLocale
) {
  if (locale === 'fa') return fallback;
  const roomOverlay = roomId ? ROOM_OVERLAYS[locale]?.[roomId] : undefined;
  const bookOverlay = bookId ? BOOK_OVERLAYS[locale]?.[bookId] : undefined;
  return {
    title: roomOverlay?.title || fallback.title,
    subtitle: roomOverlay?.subtitle || fallback.subtitle,
    description: roomOverlay?.description || fallback.description,
    categoryName: roomOverlay?.categoryName || fallback.categoryName,
    bookTitle: bookOverlay?.title || fallback.bookTitle,
    bookAuthor: bookOverlay?.authors?.[0] || fallback.bookAuthor,
  };
}

/**
 * KetabGap - Authoritative Design System Tokens
 * Source of Truth: The Refined Literary Visual Identity (Ink Navy, Matte Gold, Warm Bone)
 *
 * Core Palette:
 * - سرمه‌ای جوهری (Ink Navy): #26364A
 * - طلایی مات (Matte Gold): #C1A46B
 * - استخوانی (Warm Bone): #F2EEE5
 */

export const ketabGapTokens = {
  colors: {
    // Brand Core
    inkNavy: '#26364A', // سرمه‌ای جوهری (Primary headings, dark cards, brand authority)
    inkNavyDark: '#1B2735', // Midnight Ink (Dark surface background & elevated sheets)
    inkNavyLight: '#3A4E66', // Softer ink navy for borders & subtle fills
    inkNavySubtle: '#4B627F',

    matteGold: '#C1A46B', // طلایی مات (Primary accents, active highlights, key CTAs, crown rings)
    matteGoldHover: '#B0935A',
    matteGoldLight: '#D4BC84',
    matteGoldSoft: '#FAF6EE', // Warm golden parchment tint for active pills
    matteGoldMuted: '#DFCBB0',

    warmBone: '#E6D7C5', // رنگ استخوانی-بژ زمینه اصلی اپلیکیشن (Warm Bone/Beige Canvas)
    warmBoneLight: '#F2EEE5', // استخوانی روشن‌تر (Secondary Warm Fill)
    darkCanvas: '#141B24', // پس‌زمینه دارک مود (Deep Slate Navy Dark Mode Canvas)
    boneSurface: '#FAF8F5', // Light card & sheet surface
    boneLight: '#FFFFFF', // Pristine highlighted card surface
    boneMuted: '#EAE4D8', // Subtle dividers and tertiary surfaces
    boneBorder: '#E5DFD3', // Crisp tactile border tone

    // Semantic / Status Accents
    liveBadgeText: '#87672B',
    liveBadgeBg: '#FAF6EE',
    liveBadgeBorder: '#C1A46B',
    liveDot: '#10B981', // Natural emerald live indicator

    upcomingBadgeText: '#26364A',
    upcomingBadgeBg: '#F2EEE5',
    upcomingBadgeBorder: '#DDD3C3',

    // Typography
    textHeading: '#26364A', // Ink Navy
    textBody: '#3A4B5F', // Slate Navy
    textMuted: '#758496',
    textSubtle: '#9EAAB8',

    // Category / Domain Accents (harmonized with warm gold & ink navy)
    topicLit: { border: '#C1A46B', bg: '#FAF6EE', icon: '#26364A' },
    topicPhil: { border: '#D4BC84', bg: '#F8F5EE', icon: '#3A4E66' },
    topicPsych: { border: '#C1A46B', bg: '#FAF6EE', icon: '#26364A' },
    topicHist: { border: '#D4BC84', bg: '#FBF9F4', icon: '#8C7443' },
    topicArt: { border: '#C1A46B', bg: '#FAF6EE', icon: '#A68B52' },

    // Borders & Dividers
    borderSubtle: '#E5DFD3',
    borderCard: '#E5DFD3',
    borderCardDark: '#2F435C',
  },

  radii: {
    card: '28px', // Luxurious rounded corners for room & book cards
    button: '18px', // Editorial button rounding
    pill: '9999px', // Chips & status badges
    dock: '32px', // Floating bottom navigation dock
    bookCover: '14px', // Hardcover book radius
    avatar: '9999px',
  },

  shadows: {
    card: '0 4px 20px -2px rgba(38, 54, 74, 0.05), 0 2px 6px -1px rgba(38, 54, 74, 0.03)',
    cardHover: '0 12px 30px -4px rgba(38, 54, 74, 0.10), 0 4px 10px -2px rgba(193, 164, 107, 0.12)',
    floatingDock: '0 12px 40px -6px rgba(27, 39, 53, 0.28), 0 4px 16px -2px rgba(193, 164, 107, 0.15)',
    buttonGold: '0 4px 16px 0 rgba(193, 164, 107, 0.35)',
    buttonNavy: '0 4px 16px 0 rgba(38, 54, 74, 0.25)',
    bookCover: '0 8px 24px -4px rgba(38, 54, 74, 0.22)',
  },

  typography: {
    fontFamily: "'Digi Hamishe', system-ui, -apple-system, sans-serif",
  },
} as const;

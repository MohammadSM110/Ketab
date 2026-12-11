/**
 * KetabGap - Unified Search Service
 * Searches across Books, Authors, Topics, and Book Gathering Rooms.
 * Manages search history, suggestions, and relevance scoring.
 */

import { BookService, VERIFIED_BOOK_CATALOG } from './book.service';
import { TopicService } from './topic.service';
import { RoomService } from './room.service';
import { PublicProfileService } from './publicProfile.service';
import { FeedRoomData } from './mock/mockFeedData';
import { Book, Topic } from '../types';
import { PublicUserSummary } from '../types/user';

import type { SupportedLocale } from '../core/i18n/I18nContext';
import { localizeBook, localizeTopic, localizeRoom, localizeHostName } from '../core/i18n/localizedCatalog';

export interface SearchResultAuthor {
  name: string;
  bookCount: number;
  books: (Book & { coverImageUrl: string; categoryName: string })[];
}

export interface UnifiedSearchResults {
  query: string;
  totalCount: number;
  books: (Book & { coverImageUrl: string; categoryName: string })[];
  authors: SearchResultAuthor[];
  topics: (Topic & { iconKey: string; isFollowed: boolean })[];
  rooms: FeedRoomData[];
  users: PublicUserSummary[];
}

const RECENT_SEARCHES_STORAGE_KEY = 'ketabgap_recent_searches';
const MAX_RECENT_SEARCHES = 8;

export const DEFAULT_SUGGESTIONS = [
  'داستایفسکی',
  'بیگانه',
  'صادق هدایت',
  'روان‌شناسی',
  'نیچه',
  '۱۹۸۴',
  'کافکا',
  'شعر و غزل',
  'سمفونی مردگان',
  'اگزیستانسیالیسم',
];

const LOCALIZED_SUGGESTIONS: Record<SupportedLocale, string[]> = {
  fa: DEFAULT_SUGGESTIONS,
  en: [
    'Dostoevsky',
    'The Stranger',
    'White Nights',
    'Psychology',
    'Nietzsche',
    '1984',
    'Kafka',
    'Poetry',
    'Philosophy',
    'Sadegh Hedayat',
  ],
  ar: [
    'دوستويفسكي',
    'الغريب',
    'الليالي البيضاء',
    'علم النفس',
    'نيتشه',
    '١٩٨٤',
    'كافكا',
    'الشعر والغزل',
    'الفلسفة',
    'صادق هدايت',
  ],
};

export function getLocalizedSearchSuggestions(locale: SupportedLocale = 'fa'): string[] {
  return LOCALIZED_SUGGESTIONS[locale] || DEFAULT_SUGGESTIONS;
}

export class SearchService {
  /**
   * Execute unified search across all entities
   */
  public static async search(
    rawQuery: string,
    _filter?: string,
    locale: SupportedLocale = 'fa'
  ): Promise<UnifiedSearchResults> {
    return this.searchAll(rawQuery, locale);
  }

  public static async searchAll(
    rawQuery: string,
    locale: SupportedLocale = 'fa'
  ): Promise<UnifiedSearchResults> {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      return {
        query: '',
        totalCount: 0,
        books: [],
        authors: [],
        topics: [],
        rooms: [],
        users: [],
      };
    }

    const q = trimmed.toLowerCase();

    // 1. Search Books across source + localized overlays
    const allBooks = await BookService.getBooks();
    const matchedBooks = allBooks.filter((b) => {
      const variants = [b, localizeBook(b, 'en'), localizeBook(b, 'ar')];
      return variants.some(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          (v.originalTitle && v.originalTitle.toLowerCase().includes(q)) ||
          (v.description && v.description.toLowerCase().includes(q)) ||
          (v.publisher && v.publisher.toLowerCase().includes(q)) ||
          (v.translator && v.translator.toLowerCase().includes(q)) ||
          (v.categoryName && v.categoryName.toLowerCase().includes(q)) ||
          v.authors.some((a) => a.toLowerCase().includes(q))
      );
    });

    // 2. Search Authors (returned with active-locale display names)
    const authorMap = new Map<string, typeof allBooks>();
    allBooks.forEach((book) => {
      const locBook = localizeBook(book, locale);
      const enBook = localizeBook(book, 'en');
      const arBook = localizeBook(book, 'ar');
      const anyAuthorMatches =
        book.authors.some((a) => a.toLowerCase().includes(q)) ||
        enBook.authors.some((a) => a.toLowerCase().includes(q)) ||
        arBook.authors.some((a) => a.toLowerCase().includes(q));
      if (anyAuthorMatches) {
        locBook.authors.forEach((authorName) => {
          if (!authorMap.has(authorName)) {
            authorMap.set(authorName, []);
          }
          authorMap.get(authorName)!.push(book);
        });
      }
    });
    const matchedAuthors: SearchResultAuthor[] = Array.from(authorMap.entries()).map(
      ([name, books]) => ({
        name,
        bookCount: books.length,
        books,
      })
    );

    // 3. Search Topics across source + localized overlays
    const allTopics = await TopicService.getTopics();
    const matchedTopics = allTopics.filter((t) => {
      const variants = [t, localizeTopic(t, 'en'), localizeTopic(t, 'ar')];
      return variants.some(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          (v.description && v.description.toLowerCase().includes(q)) ||
          v.slug.toLowerCase().includes(q)
      );
    });

    // 4. Search Rooms across source + localized overlays
    const allRooms = await RoomService.getFeedRooms();
    const matchedRooms = allRooms.filter((r) => {
      if (r.status === 'cancelled') return false;
      const variants = [r, localizeRoom(r, 'en'), localizeRoom(r, 'ar')];
      return variants.some(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          (v.subtitle && v.subtitle.toLowerCase().includes(q)) ||
          (v.description && v.description.toLowerCase().includes(q)) ||
          (v.bookSnapshot?.title && v.bookSnapshot.title.toLowerCase().includes(q)) ||
          (v.bookSnapshot?.authors &&
            v.bookSnapshot.authors.some((a) => a.toLowerCase().includes(q))) ||
          (v.categoryName && v.categoryName.toLowerCase().includes(q)) ||
          (v.hostUser?.displayName && v.hostUser.displayName.toLowerCase().includes(q))
      );
    });

    // 5. Search Public Users (including localized seed host names)
    const allUsers = await PublicProfileService.getPublicUsers('', 60);
    const matchedUsers = allUsers.filter((u) => {
      const enName = localizeHostName(u.id, u.displayName, 'en').toLowerCase();
      const arName = localizeHostName(u.id, u.displayName, 'ar').toLowerCase();
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        enName.includes(q) ||
        arName.includes(q) ||
        (u.bio && u.bio.toLowerCase().includes(q))
      );
    });

    const totalCount =
      matchedBooks.length +
      matchedAuthors.length +
      matchedTopics.length +
      matchedRooms.length +
      matchedUsers.length;

    return {
      query: trimmed,
      totalCount,
      books: matchedBooks,
      authors: matchedAuthors,
      topics: matchedTopics,
      rooms: matchedRooms,
      users: matchedUsers,
    };
  }

  /**
   * Get list of recent searches from LocalStorage
   */
  public static getRecentSearches(): string[] {
    if (typeof window === 'undefined') return [];
    try {
      const data = localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
      if (!data) return [];
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * Add query to recent searches
   */
  public static saveRecentSearch(searchQuery: string): string[] {
    const trimmed = searchQuery.trim();
    if (!trimmed) return this.getRecentSearches();

    const current = this.getRecentSearches();
    const filtered = current.filter((item) => item.toLowerCase() !== trimmed.toLowerCase());
    const updated = [trimmed, ...filtered].slice(0, MAX_RECENT_SEARCHES);

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // storage quota or disabled
      }
    }
    return updated;
  }

  /**
   * Remove single query from recent searches
   */
  public static removeRecentSearch(searchQuery: string): string[] {
    const current = this.getRecentSearches();
    const updated = current.filter((item) => item !== searchQuery);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
    }
    return updated;
  }

  /**
   * Clear all recent searches
   */
  public static clearRecentSearches(): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
      } catch {}
    }
  }
}

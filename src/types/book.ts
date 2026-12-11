import { EntityId } from './common';

export type ExternalBookProvider = 'google_books' | 'open_library' | 'ketab_ir' | 'manual';

export interface ExternalBookReference {
  provider: ExternalBookProvider;
  externalId: string;
}

/**
 * Global Book Catalog Entry
 * Path: /books/{bookId}
 */
export interface Book {
  id: EntityId;
  title: string;
  authors: string[];
  publisher?: string;
  coverImage?: string | null;
  isbn10?: string | null;
  isbn13?: string | null;
  description?: string;
  publicationYear?: number | null;
  pageCount?: number | null;
  language?: string; // 'fa', 'en', etc.
  externalSource?: ExternalBookReference | null;
  topicIds?: EntityId[];
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  isVisible?: boolean;
  isFeatured?: boolean;
  submittedByUserId?: EntityId;
  submittedByName?: string;
  reviewedByAdminId?: EntityId;
  reviewedAt?: string;
  reviewNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface BookSnapshot {
  title: string;
  authors: string[];
  coverImage?: string | null;
}

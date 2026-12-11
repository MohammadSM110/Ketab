/**
 * KetabGap - Common Core Types
 */

import type React from 'react';

export type EntityId = string;

export type ISODateString = string;

export interface Timestamps {
  createdAt: string;
  updatedAt?: string;
}

export type AccountStatus = 'active' | 'suspended' | 'deactivated';

export type UserRole = 'user' | 'moderator' | 'admin';

export interface UserPreferences {
  language: 'fa' | 'en';
  rtl: boolean;
  theme: 'light' | 'dark' | 'system';
}

export interface UserSnapshot {
  id: string;
  displayName: string;
  username: string;
  photoURL: string | null;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export const FALLBACK_SVG_AVATAR =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' rx='60' fill='%2326364A'/%3E%3Ccircle cx='60' cy='46' r='20' fill='%23D4BC84'/%3E%3Cpath d='M24 106c4-22 18-32 36-32s32 10 36 32' fill='%23D4BC84'/%3E%3C/svg%3E";
export const DEFAULT_AVATAR = '/avatars/avatar-01.png';
export const DEFAULT_BOOK_COVER = '/covers/white-nights.jpg';

export function handleAvatarImgError(e: React.SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  if (img.dataset.avatarFallbackApplied === 'svg') {
    img.onerror = null;
    return;
  }
  if (!img.src.endsWith(DEFAULT_AVATAR) && img.dataset.avatarFallbackApplied !== 'preset') {
    img.dataset.avatarFallbackApplied = 'preset';
    img.src = DEFAULT_AVATAR;
    return;
  }
  img.dataset.avatarFallbackApplied = 'svg';
  img.onerror = null;
  img.src = FALLBACK_SVG_AVATAR;
}

export function handleCoverImgError(e: React.SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  img.onerror = null;
  if (!img.src.endsWith(DEFAULT_BOOK_COVER)) {
    img.src = DEFAULT_BOOK_COVER;
  }
}


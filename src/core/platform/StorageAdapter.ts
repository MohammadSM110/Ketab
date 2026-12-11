/**
 * Unified Storage Adapter
 * Abstracts persistent key-value storage across Web (localStorage) and Android (Capacitor Preferences).
 */

import { Preferences } from '@capacitor/preferences';
import { PlatformDetector } from './PlatformDetector';

export interface IStorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  clear(): Promise<void>;
}

export class CrossPlatformStorageAdapter implements IStorageAdapter {
  private isNative(): boolean {
    return PlatformDetector.isCapacitor();
  }

  async getItem(key: string): Promise<string | null> {
    if (this.isNative()) {
      try {
        const { value } = await Preferences.get({ key });
        if (value !== null) return value;
      } catch {
        // Fallback to localStorage below
      }
    }
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    if (this.isNative()) {
      try {
        await Preferences.set({ key, value });
      } catch {
        // Fallback to localStorage below
      }
    }
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage quota or private browsing fallback
    }
  }

  async removeItem(key: string): Promise<void> {
    if (this.isNative()) {
      try {
        await Preferences.remove({ key });
      } catch {
        // Ignore
      }
    }
    try {
      localStorage.removeItem(key);
    } catch {
      // No-op
    }
  }

  async clear(): Promise<void> {
    if (this.isNative()) {
      try {
        await Preferences.clear();
      } catch {
        // Ignore
      }
    }
    try {
      localStorage.clear();
    } catch {
      // No-op
    }
  }
}

export const WebStorageAdapter = CrossPlatformStorageAdapter;
export const storageAdapter: IStorageAdapter = new CrossPlatformStorageAdapter();

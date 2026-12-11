/**
 * KetabGap - Theme Context & Sunset Engine
 * Provides dark mode, light mode, system follow, and sunset-based automatic switching.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { calculateSunTimes, SunTimesResult, DEFAULT_COORDS } from '../../utils/sunTime';
import { logger } from '../logger/logger';
import { syncAndroidStatusBar } from '../platform/AndroidLifecycleBridge';

export type ThemeMode = 'sunset' | 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

interface Coordinates {
  latitude: number;
  longitude: number;
  name: string;
}

interface ThemeContextType {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  sunTimes: SunTimesResult;
  setThemeMode: (mode: ThemeMode) => void;
  coords: Coordinates;
  isLocating: boolean;
  locationError: string | null;
  requestCurrentLocation: () => Promise<void>;
  simulatedNight: boolean | null;
  setSimulatedNight: (val: boolean | null) => void;
}

const STORAGE_KEY_MODE = 'ketabgap_theme_mode';
const STORAGE_KEY_COORDS = 'ketabgap_theme_coords';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. Initial theme mode from localStorage (Default is 'sunset' as requested: "با غروب آفتاب دارک مود بشه")
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_MODE);
      if (saved === 'sunset' || saved === 'system' || saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch {
      // Ignore
    }
    return 'sunset'; // Default mode
  });

  // 2. Saved coordinates or default
  const [coords, setCoords] = useState<Coordinates>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_COORDS);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // Ignore
    }
    return {
      latitude: DEFAULT_COORDS.latitude,
      longitude: DEFAULT_COORDS.longitude,
      name: DEFAULT_COORDS.name,
    };
  });

  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Manual simulation state (for instant testing in Profile UI)
  const [simulatedNight, setSimulatedNight] = useState<boolean | null>(null);

  // Clock tick state to re-evaluate sunset status (every 30 seconds)
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // System OS preference tracker
  const [systemIsDark, setSystemIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // Calculate Sun Times based on current time and coordinates
  const sunTimes = useMemo(() => {
    const base = calculateSunTimes(currentTime, coords.latitude, coords.longitude, coords.name);
    if (simulatedNight !== null) {
      return {
        ...base,
        isNight: simulatedNight,
      };
    }
    return base;
  }, [currentTime, coords, simulatedNight]);

  // Determine the effective theme ('light' or 'dark')
  const resolvedTheme: ResolvedTheme = useMemo(() => {
    switch (themeMode) {
      case 'light':
        return 'light';
      case 'dark':
        return 'dark';
      case 'system':
        return systemIsDark ? 'dark' : 'light';
      case 'sunset':
        return sunTimes.isNight ? 'dark' : 'light';
      default:
        return 'light';
    }
  }, [themeMode, systemIsDark, sunTimes.isNight]);

  // Apply theme to DOM (HTML root and document body)
  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;

    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
      body.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      body.classList.remove('dark');
      root.style.colorScheme = 'light';
    }

    // Update meta theme-color for mobile browser status bar
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', resolvedTheme === 'dark' ? '#141B24' : '#F2EEE5');
    }

    // Sync native Android StatusBar when running inside Capacitor
    syncAndroidStatusBar(resolvedTheme).catch(() => {});
  }, [resolvedTheme]);

  // Save mode changes
  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEY_MODE, mode);
    } catch {
      // Ignore
    }
  }, []);

  // Request actual GPS coordinates to compute hyper-accurate sunset
  const requestCurrentLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      setLocationError('مرورگر شما از موقعیت مکانی پشتیبانی نمی‌کند.');
      return;
    }

    setIsLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const newCoords: Coordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          name: 'موقعیت مکانی شما (GPS)',
        };
        setCoords(newCoords);
        try {
          localStorage.setItem(STORAGE_KEY_COORDS, JSON.stringify(newCoords));
        } catch {
          // Ignore
        }
        setIsLocating(false);
      },
      (err) => {
        logger.warn('ThemeContext', 'Geolocation error', err);
        setLocationError('امکان دریافت موقعیت مکانی فراهم نشد؛ از زمان استاندارد استفاده می‌شود.');
        setIsLocating(false);
      },
      { timeout: 10000, enableHighAccuracy: false }
    );
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        resolvedTheme,
        sunTimes,
        setThemeMode,
        coords,
        isLocating,
        locationError,
        requestCurrentLocation,
        simulatedNight,
        setSimulatedNight,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

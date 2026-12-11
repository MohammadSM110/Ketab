/**
 * KetabGap - Authoritative Authentication & Identity Context
 * Manages reactive user sessions, onboarding state, profile updates,
 * and unified cross-platform authentication (Web, PWA, Android).
 */

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { User } from '../../types/user';
import { AuthService, LoginParams, RegisterParams, UpdateProfileParams } from '../../services/auth.service';
import { logger } from '../logger/logger';

export interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isOnboardingRequired: boolean;
  loginWithEmail: (params: LoginParams) => Promise<User>;
  registerWithEmail: (params: RegisterParams) => Promise<User>;
  loginWithGoogle: () => Promise<User>;
  loginAsTestUser: () => Promise<User>;
  requestPhoneOtp: (phoneNumber: string) => Promise<{
    normalizedPhone: string;
    displayPhone: string;
    ttlSeconds: number;
    cooldownSeconds: number;
    mode: 'live' | 'sandbox';
    providerLabel: string;
    previewCode?: string;
  }>;
  verifyPhoneOtp: (phoneNumber: string, code: string) => Promise<User>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (params: UpdateProfileParams) => Promise<User>;
  completeOnboarding: (data: {
    displayName: string;
    username: string;
    photoURL?: string | null;
    city?: string;
    bio?: string;
    readingInterests: string[];
  }) => Promise<User>;
  deleteAccount: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize Auth state from stored session or Firebase listener
  useEffect(() => {
    let isMounted = true;

    // Check immediate local session for zero-flash initial render
    const initialSession = AuthService.getLocalSession();
    if (initialSession?.user) {
      setUser(initialSession.user);
      setIsLoading(false);
    }

    // Subscribe to Firebase / auth state changes
    const unsubscribe = AuthService.onAuthStateChanged((detectedUser) => {
      if (!isMounted) return;
      if (detectedUser) {
        setUser(detectedUser);
      } else {
        // If not authenticated, provide default guest reader or null
        const session = AuthService.getLocalSession();
        setUser(session?.user || null);
      }
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const loginWithEmail = useCallback(async (params: LoginParams): Promise<User> => {
    setIsLoading(true);
    try {
      const loggedInUser = await AuthService.loginWithEmail(params);
      setUser(loggedInUser);
      return loggedInUser;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const registerWithEmail = useCallback(async (params: RegisterParams): Promise<User> => {
    setIsLoading(true);
    try {
      const registeredUser = await AuthService.registerWithEmail(params);
      setUser(registeredUser);
      return registeredUser;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loginWithGoogle = useCallback(async (): Promise<User> => {
    setIsLoading(true);
    try {
      const googleUser = await AuthService.signInWithGoogle();
      setUser(googleUser);
      return googleUser;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loginAsTestUser = useCallback(async (): Promise<User> => {
    setIsLoading(true);
    try {
      const testUser = await AuthService.signInAsTestUser();
      setUser(testUser);
      return testUser;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const requestPhoneOtp = useCallback(async (phoneNumber: string) => {
    return AuthService.requestPhoneOtp(phoneNumber);
  }, []);

  const verifyPhoneOtp = useCallback(async (phoneNumber: string, code: string): Promise<User> => {
    setIsLoading(true);
    try {
      const phoneUser = await AuthService.verifyPhoneOtp(phoneNumber, code);
      setUser(phoneUser);
      return phoneUser;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const resetPassword = useCallback(async (email: string): Promise<void> => {
    await AuthService.resetPassword(email);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    try {
      await AuthService.signOutUser();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateProfile = useCallback(async (params: UpdateProfileParams): Promise<User> => {
    if (!user) throw new Error('کاربر وارد حساب نشده است.');
    const updated = await AuthService.updateProfile(user.id, params);
    setUser(updated);
    return updated;
  }, [user]);

  const completeOnboarding = useCallback(async (data: {
    displayName: string;
    username: string;
    photoURL?: string | null;
    city?: string;
    bio?: string;
    readingInterests: string[];
  }): Promise<User> => {
    if (!user) throw new Error('کاربر وارد حساب نشده است.');
    const updated = await AuthService.completeOnboarding(user.id, data);
    setUser(updated);
    return updated;
  }, [user]);

  const deleteAccount = useCallback(async (): Promise<void> => {
    if (!user) throw new Error('کاربر وارد حساب نشده است.');
    await AuthService.deleteAccount();
    setUser(null);
  }, [user]);

  const refreshProfile = useCallback(async (): Promise<void> => {
    if (!user) return;
    const refreshed = await AuthService.fetchUserProfile(user.id);
    if (refreshed) {
      setUser(refreshed);
    }
  }, [user]);

  const isOnboardingRequired = Boolean(user && user.hasCompletedOnboarding === false);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        isOnboardingRequired,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        loginAsTestUser,
        requestPhoneOtp,
        verifyPhoneOtp,
        resetPassword,
        logout,
        updateProfile,
        completeOnboarding,
        deleteAccount,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

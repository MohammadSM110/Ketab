/**
 * KetabGap - Multi-User Identity Context
 * Synchronized with AuthService: switches between authenticated user and guest state.
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { UserSnapshot } from '../../types';
import { MOCK_USERS } from '../../services/mock/mockFeedData';
import { AuthService } from '../../services/auth.service';
import { resolvePredefinedAvatar } from '../config/avatars';
import { appConfig } from '../config/app.config';

const ALLOW_DEV_PERSONA_SWITCHING =
  !import.meta.env.PROD || appConfig.features.enableTestParticipantSwitcher;

export interface UserContextType {
  currentUser: UserSnapshot;
  switchUser: (userId: string) => void;
  setCustomUser: (name: string) => void;
  availableUsers: UserSnapshot[];
}

export const GUEST_USER: UserSnapshot = {
  id: 'guest',
  displayName: 'کاربر مهمان',
  username: 'guest',
  photoURL: null,
};

const UserContext = createContext<UserContextType>({
  currentUser: GUEST_USER,
  switchUser: () => {},
  setCustomUser: () => {},
  availableUsers: Object.values(MOCK_USERS),
});

export const UserProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUserState] = useState<UserSnapshot>(() => {
    if (typeof window !== 'undefined') {
      // 1. Check if an active auth session exists
      const session = AuthService.getLocalSession();
      if (session?.user) {
        return {
          id: session.user.id,
          displayName: session.user.displayName,
          username: session.user.username,
          photoURL: session.user.photoURL,
        };
      }

      if (ALLOW_DEV_PERSONA_SWITCHING) {
        // 2. Check URL params for manual dev testing: ?user=user_ali_rezaei
        const params = new URLSearchParams(window.location.search);
        const userParam = params.get('user');
        if (userParam) {
          const found = Object.values(MOCK_USERS).find(
            (u) => u.id === userParam || u.username === userParam || u.displayName.includes(userParam)
          );
          if (found) return found;
        }

        // 3. Check sessionStorage
        const stored = sessionStorage.getItem('ketabgap_user');
        if (stored) {
          try {
            const parsed = JSON.parse(stored) as UserSnapshot;
            if (parsed?.id) {
              return {
                ...parsed,
                photoURL: resolvePredefinedAvatar(parsed.photoURL, parsed.id),
              };
            }
          } catch {}
        }
      }
    }
    return GUEST_USER;
  });

  // Listen to auth changes to automatically propagate the authenticated user or reset to guest
  useEffect(() => {
    const unsubscribe = AuthService.onAuthStateChanged((user) => {
      if (user) {
        const snap: UserSnapshot = {
          id: user.id,
          displayName: user.displayName,
          username: user.username,
          photoURL: resolvePredefinedAvatar(user.photoURL, user.id),
        };
        setCurrentUserState(snap);
      } else {
        // When logged out, reset to guest
        setCurrentUserState(GUEST_USER);
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('ketabgap_user');
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const switchUser = (userId: string) => {
    if (!ALLOW_DEV_PERSONA_SWITCHING) return;
    const user = Object.values(MOCK_USERS).find((u) => u.id === userId);
    if (user) {
      setCurrentUserState(user);
      sessionStorage.setItem('ketabgap_user', JSON.stringify(user));
    }
  };

  const setCustomUser = (name: string) => {
    if (!ALLOW_DEV_PERSONA_SWITCHING) return;
    const id = `user_${Date.now()}`;
    const custom: UserSnapshot = {
      id,
      displayName: name.trim() || 'کاربر مهمان',
      username: `guest_${Math.random().toString(36).substring(2, 6)}`,
      photoURL: resolvePredefinedAvatar(null, id),
    };
    setCurrentUserState(custom);
    sessionStorage.setItem('ketabgap_user', JSON.stringify(custom));
  };

  return (
    <UserContext.Provider
      value={{
        currentUser,
        switchUser,
        setCustomUser,
        availableUsers: Object.values(MOCK_USERS),
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useCurrentUser = () => useContext(UserContext);

export const useUser = () => {
  const ctx = useContext(UserContext);
  return {
    ...ctx,
    user: ctx.currentUser,
  };
};

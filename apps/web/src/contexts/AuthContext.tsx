import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, apiRequest } from '../lib/api';
import { disconnectSocket } from '../lib/socket';

export interface AuthUser {
  id: string;
  email: string;
  role: 'USER' | 'MODERATOR' | 'ADMIN';
  emailVerified: boolean;
  onboardingCompleted: boolean;
  subscriptionTier: 'FREE' | 'CLUBBIN_PLUS';
  activeSubscription: {
    id: string;
    planCode: string;
    currentPeriodEnd: string;
  } | null;
  profile: {
    id: string;
    nickname: string;
    gender: string;
    showGenderOnProfile: boolean;
    showAgeOnProfile: boolean;
    bio: string;
    avatarId: string;
    socialEnergy: string | null;
    personalityAnswers: { questionId: string; prompt: string; answer: string }[];
    cityId: string;
    isDiscoverable: boolean;
    isIdentityVerified: boolean;
    allowLocationProximity: boolean;
    trustedContactName: string | null;
    trustedContactPhone: string | null;
    city: { id: string; name: string; slug: string; timezone: string };
  } | null;
  preferences: {
    nightlifeStyles: string[];
    lookingFor: string[];
    preferredAgeMin: number;
    preferredAgeMax: number;
    preferredPartnerGenders: string[];
    preferredSocialEnergies: string[];
    notifyOnMatch: boolean;
    notifyOnLike: boolean;
    notifyOnMessage: boolean;
    notifyOnGroup: boolean;
    notifyOnPlan: boolean;
    emailNotifications: boolean;
  } | null;
  preferredAreas: { id: string; name: string; slug: string }[];
  musicPreferences: string[];
  interests: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  selectedCityId: string;
  setSelectedCityId: (cityId: string) => void;
  refreshMe: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCityId, setSelectedCityId] = useState<string>('');

  const refreshMe = useCallback(async () => {
    try {
      const me = await apiRequest<AuthUser | null>('/auth/session', {
        method: 'GET',
        skipAuthRefresh: true,
      });
      setUser(me);
      if (me?.profile?.cityId) {
        setSelectedCityId((prev) => prev || me.profile!.cityId);
      }
      return me;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      disconnectSocket();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, selectedCityId, setSelectedCityId, refreshMe, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Profile } from '../types/database';

interface ProfileUpdates {
  full_name?: string | null;
  dietary_preference?: string | null;
  daily_calorie_goal?: number | null;
  allergies?: string[];
}

interface AuthResult {
  error: string | null;
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  isConfigured: boolean;
  signUp: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<AuthResult>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<{ error: string | null }>;
  updateProfile: (updates: ProfileUpdates) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const syncVersionRef = useRef(0);
  const inFlightProfileRef = useRef<{
    userId: string;
    promise: Promise<Profile | null>;
  } | null>(null);

  const loadOrCreateProfile = async (
    authUser: User
  ): Promise<Profile | null> => {
    if (!supabase) return null;

    if (inFlightProfileRef.current?.userId === authUser.id) {
      return inFlightProfileRef.current.promise;
    }

    const client = supabase;
    const task = (async (): Promise<Profile | null> => {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (error) {
        return null;
      }

      if (data) {
        return data as Profile;
      }

      const fallbackName =
        typeof authUser.user_metadata?.full_name === 'string'
          ? authUser.user_metadata.full_name
          : '';

      const { data: inserted } = await client
        .from('profiles')
        .insert({
          id: authUser.id,
          email: authUser.email ?? null,
          full_name: fallbackName || null,
        })
        .select('*')
        .maybeSingle();

      return inserted ? (inserted as Profile) : null;
    })();

    inFlightProfileRef.current = { userId: authUser.id, promise: task };
    try {
      return await task;
    } finally {
      if (inFlightProfileRef.current?.promise === task) {
        inFlightProfileRef.current = null;
      }
    }
  };

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    const syncSession = async (nextSession: Session | null) => {
      const currentVersion = ++syncVersionRef.current;
      if (!isMounted) return;

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        const loadedProfile = await loadOrCreateProfile(nextSession.user);
        if (isMounted && currentVersion === syncVersionRef.current) {
          setProfile(loadedProfile);
        }
      } else {
        setProfile(null);
      }

      if (isMounted && currentVersion === syncVersionRef.current) {
        setLoading(false);
      }
    };

    const initSession = async () => {
      const { data } = await client.auth.getSession();
      await syncSession(data.session);
    };

    void initSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      void syncSession(nextSession);
    });

    return () => {
      isMounted = false;
      syncVersionRef.current += 1;
      subscription.unsubscribe();
    };
  }, []);

  const signUp = async (
    email: string,
    password: string,
    fullName: string
  ): Promise<AuthResult> => {
    if (!supabase) {
      return {
        error:
          'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.',
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
      },
    });

    if (error) {
      return { error: error.message };
    }

    return {
      error: null,
      needsEmailConfirmation: !data.session,
    };
  };

  const signIn = async (
    email: string,
    password: string
  ): Promise<AuthResult> => {
    if (!supabase) {
      return {
        error:
          'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.',
      };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { error: error.message };
    }

    return { error: null };
  };

  const signOut = async (): Promise<{ error: string | null }> => {
    syncVersionRef.current += 1;
    if (!supabase) {
      inFlightProfileRef.current = null;
      setSession(null);
      setUser(null);
      setProfile(null);
      return { error: null };
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        await supabase.auth.signOut({ scope: 'local' });
        return { error: error.message };
      }
      return { error: null };
    } finally {
      inFlightProfileRef.current = null;
      setSession(null);
      setUser(null);
      setProfile(null);
    }
  };

  const updateProfile = async (
    updates: ProfileUpdates
  ): Promise<{ error: string | null }> => {
    if (!supabase || !user) {
      return { error: 'You must be signed in to update your profile.' };
    }

    const { data, error } = await supabase
      .from('profiles')
      .upsert(
        {
          id: user.id,
          email: user.email ?? null,
          ...updates,
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (error) {
      return { error: error.message };
    }

    setProfile(data as Profile);
    return { error: null };
  };

  const refreshProfile = async () => {
    const currentVersion = syncVersionRef.current;
    if (user) {
      const loadedProfile = await loadOrCreateProfile(user);
      if (currentVersion === syncVersionRef.current) {
        setProfile(loadedProfile);
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isConfigured: isSupabaseConfigured,
        signUp,
        signIn,
        signOut,
        updateProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

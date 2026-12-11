import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';

interface Profile {
  id: string;
  name: string;
  avatar_color: string;
  personality_type: string | null;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signUp: (email: string, password: string, name: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  updateName: (name: string) => Promise<{ error: string | null }>;
  updatePersonality: (personalityType: string, answers: number[]) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) {
        loadProfile(data.session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession) {
        (async () => {
          await loadProfile(newSession.user.id);
        })();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function loadProfile(userId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, name, avatar_color, personality_type')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Failed to load profile:', error.message);
    }
    setProfile(data);
    setLoading(false);
  }

  async function signUp(email: string, password: string, name: string): Promise<{ error: string | null }> {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } },
    });
    if (error) return { error: error.message };
    if (data.user) {
      await new Promise((r) => setTimeout(r, 500));
      await loadProfile(data.user.id);
    }
    return { error: null };
  }

  async function signIn(email: string, password: string): Promise<{ error: string | null }> {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  async function updateName(name: string): Promise<{ error: string | null }> {
    if (!session?.user) return { error: 'セッションがありません' };
    const { error } = await supabase
      .from('profiles')
      .update({ name })
      .eq('id', session.user.id);
    if (error) return { error: error.message };
    setProfile((prev) => (prev ? { ...prev, name } : prev));
    return { error: null };
  }

  async function updatePersonality(personalityType: string, answers: number[]): Promise<{ error: string | null }> {
    if (!session?.user) return { error: 'セッションがありません' };
    const { error } = await supabase
      .from('profiles')
      .update({ personality_type: personalityType, personality_answers: answers })
      .eq('id', session.user.id);
    if (error) return { error: error.message };
    setProfile((prev) => (prev ? { ...prev, personality_type: personalityType } : prev));
    return { error: null };
  }

  return (
    <AuthContext.Provider
      value={{ session, user: session?.user ?? null, profile, loading, signUp, signIn, signOut, updateName, updatePersonality }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { cloudClient } from './client';
import { clearSessionKeys } from './session-key-vault';
import { canReuseAllowedSession } from './auth-session-policy';

type CloudAuthStatus = 'loading' | 'signed-out' | 'allowed' | 'denied' | 'error';

interface CloudAuthValue {
  status: CloudAuthStatus;
  user: User | null;
  error: string | null;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
}

const CloudAuthContext = createContext<CloudAuthValue | null>(null);

async function isAllowed(): Promise<boolean> {
  if (!cloudClient) return true;
  const { data, error } = await cloudClient.rpc('is_current_user_allowed');
  if (error) throw new Error(error.message);
  return data === true;
}

export function CloudAuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<CloudAuthStatus>(cloudClient ? 'loading' : 'allowed');
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = cloudClient;
    if (!client) return;
    let current = true;
    let sessionRevision = 0;
    let allowedUserId: string | null = null;

    const applySession = async (nextUser: User | null) => {
      const revision = ++sessionRevision;
      if (!current) return;
      setUser(nextUser);
      setError(null);
      if (!nextUser) {
        allowedUserId = null;
        clearSessionKeys();
        setStatus('signed-out');
        return;
      }
      if (canReuseAllowedSession(allowedUserId, nextUser.id)) {
        setStatus('allowed');
        return;
      }
      setStatus('loading');
      try {
        const allowed = await isAllowed();
        if (!current || revision !== sessionRevision) return;
        allowedUserId = allowed ? nextUser.id : null;
        setStatus(allowed ? 'allowed' : 'denied');
        if (!allowed) {
          clearSessionKeys();
        }
      } catch (reason) {
        if (!current || revision !== sessionRevision) return;
        setError(reason instanceof Error ? reason.message : String(reason));
        setStatus('error');
      }
    };

    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) {
        setError(sessionError.message);
        setStatus('error');
        return;
      }
      void applySession(data.session?.user ?? null);
    });

    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      void applySession(session?.user ?? null);
    });
    return () => {
      current = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<CloudAuthValue>(() => ({
    status,
    user,
    error,
    signInWithGoogle: async () => {
      if (!cloudClient) return;
      const { error: signInError } = await cloudClient.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (signInError) throw new Error(signInError.message);
    },
    signOut: async () => {
      if (!cloudClient) return;
      const { error: signOutError } = await cloudClient.auth.signOut();
      if (signOutError) throw new Error(signOutError.message);
    },
  }), [error, status, user]);

  return <CloudAuthContext.Provider value={value}>{children}</CloudAuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCloudAuth(): CloudAuthValue {
  const value = useContext(CloudAuthContext);
  if (!value) throw new Error('useCloudAuth must be used within CloudAuthProvider');
  return value;
}

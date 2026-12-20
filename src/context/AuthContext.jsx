import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [companyLoading, setCompanyLoading] = useState(false);
  const [dbMissingError, setDbMissingError] = useState(false);

  const currentUidRef = useRef(null);

  // silent=true refreshes data in the background without triggering the full-screen loader
  const fetchCompany = useCallback(async (uid, silent = false) => {
    if (!uid) {
      setCompany(null);
      return null;
    }
    if (!silent) setCompanyLoading(true);
    try {
      const { data, error } = await supabase
        .from('companies')
        .select('*')
        .eq('user_id', uid)
        .maybeSingle();

      if (error) {
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          (error.message && error.message.toLowerCase().includes('companies'))
        ) {
          setDbMissingError(true);
        }
        console.error('Error loading company profile:', error);
        setCompany(null);
        return null;
      }
      setDbMissingError(false);
      setCompany(data || null);
      return data || null;
    } finally {
      if (!silent) setCompanyLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function init() {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      const currentSession = data?.session || null;
      setSession(currentSession);
      setUser(currentSession?.user || null);
      currentUidRef.current = currentSession?.user?.id || null;
      if (currentSession?.user) {
        await fetchCompany(currentSession.user.id);
      }
      if (mounted) setLoading(false);
    }

    init();

    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      const newUid = newSession?.user?.id || null;

      // Token refresh / tab re-focus events: update session quietly, never reload data or UI
      if (newUid && newUid === currentUidRef.current) {
        setSession(newSession);
        return;
      }

      currentUidRef.current = newUid;
      setSession(newSession);
      setUser(newSession?.user || null);
      if (newUid) {
        // Defer to avoid deadlocks inside the auth callback
        setTimeout(() => fetchCompany(newUid), 0);
      } else {
        setCompany(null);
      }
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, [fetchCompany]);

  const signOut = async () => {
    await supabase.auth.signOut();
    currentUidRef.current = null;
    setCompany(null);
    setSession(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        company,
        setCompany,
        refreshCompany: () => fetchCompany(user?.id, true),
        loading,
        companyLoading,
        dbMissingError,
        signOut,
      }}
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

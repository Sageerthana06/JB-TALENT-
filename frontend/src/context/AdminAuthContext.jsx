import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { adminLogin as apiAdminLogin, adminLogout, fetchAdminSession } from '../services/api';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [logoutError, setLogoutError] = useState('');
  const [loading, setLoading] = useState(true);
  const initialCheck = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    initialCheck.current = controller;
    async function verifySession() {
      try {
        const res = await fetchAdminSession(controller.signal);
        if (!controller.signal.aborted) setSession(res.admin ? res : null);
      } catch {
        if (!controller.signal.aborted) setSession(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    verifySession();
    const expire = () => {
      controller.abort();
      setSession(null);
      setLoading(false);
    };
    window.addEventListener('admin-session-expired', expire);
    return () => {
      controller.abort();
      window.removeEventListener('admin-session-expired', expire);
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    async function recheck() {
      if (document.hidden) return;
      try {
        const current = await fetchAdminSession(controller.signal);
        if (!controller.signal.aborted && current.csrfToken !== session.csrfToken) {
          setSession(null);
        }
      } catch {
        if (!controller.signal.aborted) setSession(null);
      }
    }
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('pageshow', recheck);
    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', recheck);
      window.removeEventListener('pageshow', recheck);
    };
  }, [session]);

  const login = useCallback(async (email, password) => {
    const res = await apiAdminLogin(email, password);
    if (!res?.admin || !res.csrfToken) throw new Error('Sign-in failed. Please try again.');
    // A slow initial session check must not undo a successful login.
    initialCheck.current?.abort();
    setSession(res);
    setLogoutError('');
    setLoading(false);
    return res;
  }, []);

  const logout = useCallback(async () => {
    try {
      await adminLogout(session.csrfToken);
      setSession(null);
      setLogoutError('');
    } catch {
      setLogoutError('Sign-out failed. Refresh the page and try again.');
    }
  }, [session]);

  return (
    <AdminAuthContext.Provider
      value={{
        admin: session?.admin,
        csrfToken: session?.csrfToken,
        logoutError,
        loading,
        isAuthenticated: session?.admin?.role === 'superadmin' && Boolean(session.csrfToken),
        login,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}

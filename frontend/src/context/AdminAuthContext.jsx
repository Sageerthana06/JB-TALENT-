import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { adminLogin as apiAdminLogin, fetchAdminSession } from '../services/api';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const initialCheck = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    initialCheck.current = controller;
    async function verifySession() {
      try {
        const res = await fetchAdminSession(controller.signal);
        if (!controller.signal.aborted) setAdmin(res.admin);
      } catch {
        if (!controller.signal.aborted) setAdmin(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    verifySession();
    return () => controller.abort();
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await apiAdminLogin(email, password);
    if (!res?.admin) throw new Error('Sign-in failed. Please try again.');
    // A slow initial session check must not undo a successful login.
    initialCheck.current?.abort();
    setAdmin(res.admin);
    setLoading(false);
    return res;
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' });
    setAdmin(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        loading,
        isAuthenticated: Boolean(admin),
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

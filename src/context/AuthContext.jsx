import { createContext, useState, useEffect, useCallback } from "react";
import { loginRequest, getMeRequest } from "../services/authService";
import { isAbortError } from "../api/apiClient";

const TOKEN_STORAGE_KEY = "edulearn_token";

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  // If we have a saved token, we start in loading state until GET /api/auth/me finishes
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setLoading(false);
  }, []);

  // Verify the saved session on page reload (F5) via GET /api/auth/me
  useEffect(() => {
    if (!token) {
      return;
    }

    // If user is already loaded in memory (e.g. right after login), no need to refetch
    if (user) {
      return;
    }

    const controller = new AbortController();

    async function verifySession() {
      try {
        const profile = await getMeRequest(token, controller.signal);
        setUser(profile);
      } catch (err) {
        if (isAbortError(err)) return;
        // Token is invalid or expired -> clear session cleanly
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken(null);
        setUser(null);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    verifySession();

    // Cleanup: cancel the request if component unmounts before it finishes
    return () => controller.abort();
  }, [token, user]);

  const login = useCallback(async (email, password) => {
    const { token: newToken, user: loggedUser } = await loginRequest(email, password);

    if (!newToken) {
      throw new Error("Token manquant dans la réponse du serveur.");
    }

    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);

    // If login response already contains user, use it; otherwise fetch /api/auth/me
    let finalUser = loggedUser;
    if (!finalUser) {
      finalUser = await getMeRequest(newToken);
    }

    setUser(finalUser);
    setLoading(false);

    return finalUser;
  }, []);

  const isAuthenticated = Boolean(token && user);

  const value = {
    user,
    token,
    login,
    logout,
    isAuthenticated,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

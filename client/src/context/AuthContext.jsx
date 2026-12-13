import { createContext, useContext, useEffect, useState } from "react";
import backendApi from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const token = sessionStorage.getItem("carecost_token");
    if (!token) { setInitializing(false); return; }
    backendApi.get("/auth/me")
      .then(({ data }) => setUser(data.user || data))
      .catch(() => { sessionStorage.removeItem("carecost_token"); setUser(null); })
      .finally(() => setInitializing(false));
  }, []);

  const authenticate = async (endpoint, credentials) => {
    const { data } = await backendApi.post(`/auth/${endpoint}`, credentials);
    sessionStorage.setItem("carecost_token", data.token);
    setUser(data.user);
    return data.user;
  };

  const login = (credentials) => authenticate("login", credentials);
  const register = (details) => authenticate("register", details);
  const logout = () => {
    sessionStorage.removeItem("carecost_token");
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, initializing, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [rolActivo, setRolActivo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const access = localStorage.getItem("amcsl_access");
    if (!access) {
      setLoading(false);
      return;
    }
    api
      .get("/auth/me/")
      .then((r) => {
        setUser(r.data.user);
        setRolActivo(r.data.rol_activo);
      })
      .catch(() => localStorage.clear())
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const r = await api.post("/auth/login/", { email, password });
    return r.data; // { user, roles }
  }

  async function selectRole(email, password, rol) {
    const r = await api.post("/auth/select-role/", { email, password, rol });
    localStorage.setItem("amcsl_access", r.data.access);
    localStorage.setItem("amcsl_refresh", r.data.refresh);
    setUser(r.data.user);
    setRolActivo(r.data.rol_activo);
    return r.data;
  }

  async function switchRole(rol) {
    const r = await api.post("/auth/switch-role/", { rol });
    localStorage.setItem("amcsl_access", r.data.access);
    localStorage.setItem("amcsl_refresh", r.data.refresh);
    setRolActivo(r.data.rol_activo);
  }

  function logout() {
    localStorage.clear();
    setUser(null);
    setRolActivo(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, rolActivo, loading, login, selectRole, switchRole, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

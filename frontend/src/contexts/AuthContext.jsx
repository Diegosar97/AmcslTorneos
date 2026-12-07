import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [rolActivo, setRolActivo] = useState(null);
  const [tiempoInactividad, setTiempoInactividad] = useState(30);
  const [segundosAvisoInactividad, setSegundosAvisoInactividad] = useState(30);
  const [loading, setLoading] = useState(true);

  async function cargarConfiguracion() {
    try {
      const r = await api.get("/auth/configuracion/");
      setTiempoInactividad(r.data.tiempo_inactividad_minutos ?? 30);
      setSegundosAvisoInactividad(r.data.segundos_aviso_inactividad ?? 30);
    } catch {
      // Si falla, se mantienen los valores por defecto.
    }
  }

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
        cargarConfiguracion();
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
    cargarConfiguracion();
    return r.data;
  }

  async function switchRole(rol) {
    const r = await api.post("/auth/switch-role/", { rol });
    localStorage.setItem("amcsl_access", r.data.access);
    localStorage.setItem("amcsl_refresh", r.data.refresh);
    setRolActivo(r.data.rol_activo);
    cargarConfiguracion();
  }

  function logout() {
    localStorage.clear();
    setUser(null);
    setRolActivo(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        rolActivo,
        tiempoInactividad,
        segundosAvisoInactividad,
        loading,
        login,
        selectRole,
        switchRole,
        logout,
        recargarConfiguracion: cargarConfiguracion,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

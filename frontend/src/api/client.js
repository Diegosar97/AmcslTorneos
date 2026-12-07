import axios from "axios";

export const API_URL = "http://localhost:8000/api";

export const api = axios.create({ baseURL: API_URL });

function marcarActividad() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("amcsl:activity"));
  }
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("amcsl_access");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  marcarActividad();
  return config;
});

api.interceptors.response.use(
  (r) => {
    marcarActividad();
    return r;
  },
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      if (error.response?.data?.code === "inactividad") {
        localStorage.clear();
        window.location.href = "/login?motivo=inactividad";
        return Promise.reject(error);
      }
      original._retry = true;
      const refresh = localStorage.getItem("amcsl_refresh");
      if (refresh) {
        try {
          const r = await axios.post(`${API_URL}/auth/token/refresh/`, { refresh });
          localStorage.setItem("amcsl_access", r.data.access);
          original.headers.Authorization = `Bearer ${r.data.access}`;
          marcarActividad();
          return api(original);
        } catch (refreshError) {
          const inactividad =
            refreshError.response?.data?.code === "inactividad";
          localStorage.clear();
          window.location.href = inactividad
            ? "/login?motivo=inactividad"
            : "/login";
        }
      }
    }
    return Promise.reject(error);
  }
);

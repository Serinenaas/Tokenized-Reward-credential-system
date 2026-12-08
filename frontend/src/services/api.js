import axios from "axios";

const TOKEN_KEY = "trs_token";

export const tokenStore = {
  get: () => {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set: (t) => {
    try { localStorage.setItem(TOKEN_KEY, t); } catch { /* storage unavailable */ }
  },
  clear: () => {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ }
  },
};

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "/api", timeout: 90000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res.data?.data ?? res.data,
  (error) => {
    const status = error.response?.status;
    const message =
      error.response?.data?.message ||
      (error.code === "ECONNABORTED" ? "The request timed out" : !error.response ? "Cannot reach the server. Is the backend running on port 5000?" : error.message);
    if (status === 401 && tokenStore.get()) {
      tokenStore.clear();
      window.dispatchEvent(new Event("trs:logout"));
    }
    const err = new Error(message);
    err.status = status;
    err.details = error.response?.data?.details;
    err.pending = error.response?.data?.pending;
    return Promise.reject(err);
  }
);

export const assetUrl = (url) => {
  if (!url) return null;
  if (/^https?:\/\//.test(url)) return url;
  const base = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, "") : "";
  return `${base}${url}`;
};

export default api;

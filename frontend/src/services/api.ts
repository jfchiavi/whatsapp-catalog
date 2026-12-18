import axios from 'axios';
import { useAuthStore } from '@/store/auth.store';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true, // IMPORTANTE para refresh token por cookie
});
/*
 El interceptor:
    - lee el token
    - lo manda en cada request
¿Y el refresh token?
    Más adelante:
    - el refresh token NO va en Zustand
    - va en httpOnly cookie
    - o en storage separado
*/
let isRefreshing = false;

type QueuedRequest = {
  resolve: (token: string | null) => void;
  reject: (error?: unknown) => void;
};

let failedQueue: QueuedRequest[] = [];

const processQueue = (error?: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });

  failedQueue = [];
};

// ⚠️ IMPORTANTE: usar getState(), no el hook
api.interceptors.request.use((config) => {
//   const token = localStorage.getItem('accessToken');
    const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

//Response interceptor (refresh automático)
api.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (body && typeof body === 'object' && body.success === true && 'data' in body) {
      // Conserva `meta` (paginación) del envelope sin romper el unwrap.
      if (body.meta !== undefined) {
        (response as unknown as { meta?: unknown }).meta = body.meta;
      }
      response.data = body.data;
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    const isAuthEndpoint = [
      '/auth/login',
      '/auth/refresh',
      '/auth/logout',
    ].some((path) => originalRequest.url?.includes(path));

    // Si no es 401 o es la propia ruta de auth → error normal
    if (error.response?.status !== 401 || originalRequest._retry || isAuthEndpoint) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return api(originalRequest);
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const refreshToken = localStorage.getItem('refreshToken');

      if (!refreshToken) {
        throw new Error('No refresh token');
      }

      const { data } = await axios.post(
        `${import.meta.env.VITE_API_URL}/auth/refresh`,
        { refreshToken }
      );

      const newAccessToken = data?.data?.accessToken ?? data?.accessToken;

      if (!newAccessToken) {
        throw new Error('No access token in refresh response');
      }

      // 🔑 Actualizar store
      useAuthStore.getState().login(
        useAuthStore.getState().user!,
        newAccessToken
      );

      api.defaults.headers.Authorization = `Bearer ${newAccessToken}`;
      processQueue(null, newAccessToken);

      return api(originalRequest);
    } catch (err) {
      processQueue(err, null);
      useAuthStore.getState().logout();
      return Promise.reject(err);
    } finally {
      isRefreshing = false;
    }
  }
);
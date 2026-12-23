import axios from 'axios';

/**
 * Cliente para endpoints públicos del storefront.
 * No adjunta el JWT del dashboard: si un administrador de otro tenant inicia
 * sesión en el backoffice y navega a la tienda pública, las operaciones del
 * carrito deben usar el tenant del catálogo (X-Tenant-ID), no el de su sesión.
 */
export const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

publicApi.interceptors.response.use((response) => {
  const body = response.data;
  if (body && typeof body === 'object' && body.success === true && 'data' in body) {
    if (body.meta !== undefined) {
      (response as unknown as { meta?: unknown }).meta = body.meta;
    }
    response.data = body.data;
  }
  return response;
});

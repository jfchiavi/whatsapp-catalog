import { api } from './api';
import type { AuthUser } from '@/types/auth';

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  userResponse: AuthUser;
}

export const loginRequest = async (payload: {
  email: string;
  password: string;
}): Promise<LoginResponse> => {
  const { data } = await api.post('/auth/login', payload);
  const result = data?.data ?? data;
  return {
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    userResponse: result.user ?? result.userResponse,
  };
};

export const logoutRequest = async (refreshToken: string): Promise<void> => {
  await api.post('/auth/logout', { refreshToken });
};

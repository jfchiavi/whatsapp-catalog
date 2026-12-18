import { api } from './api';
import type { UserRole } from '@/types/auth';

export interface UserData {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchId?: string | null;
  tenantId?: string | null;
  active: boolean;
  createdAt: string;
  branch?: { id: string; name: string } | null;
}

export interface UserFilters {
  search?: string;
  role?: UserRole;
  branchId?: string;
  active?: boolean;
}

export const fetchUsers = async (filters: UserFilters = {}): Promise<UserData[]> => {
  const params = new URLSearchParams();
  if (filters.search) params.append('search', filters.search);
  if (filters.role) params.append('role', filters.role);
  if (filters.branchId) params.append('branchId', filters.branchId);
  if (filters.active !== undefined) params.append('active', String(filters.active));
  const query = params.toString();
  const { data } = await api.get(`/users${query ? `?${query}` : ''}`);
  return data;
};

export const fetchUserById = async (id: string): Promise<UserData> => {
  const { data } = await api.get(`/users/${id}`);
  return data;
};

export const createUser = async (payload: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  branchId?: string;
  active?: boolean;
}): Promise<UserData> => {
  const { data } = await api.post('/users', payload);
  return data;
};

export const updateUser = async (
  id: string,
  payload: Partial<{
    name: string;
    email: string;
    password: string;
    role: UserRole;
    branchId: string | null;
    active: boolean;
  }>
): Promise<UserData> => {
  const { data } = await api.put(`/users/${id}`, payload);
  return data;
};

export const deleteUser = async (id: string): Promise<UserData> => {
  const { data } = await api.delete(`/users/${id}`);
  return data;
};

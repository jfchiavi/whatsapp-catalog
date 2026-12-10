import type { CountryData } from './country';

export const UserRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  BRANCH_MANAGER: 'BRANCH_MANAGER',
  SELLER: 'SELLER',
} as const;

export type UserRole = typeof UserRole[keyof typeof UserRole];

export interface AuthTenant {
  id: string;
  name: string;
  slug: string;
  countryCode: string;
  currencyCode: string;
  locale: string;
  timezone: string;
  country: CountryData;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchId: string | null;
  tenantId: string | null;
  tenant?: AuthTenant | null;
  countryCode?: string | null;
  currencyCode?: string | null;
  locale?: string | null;
  timezone?: string | null;
}

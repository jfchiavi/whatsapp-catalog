import { SIDEBAR_ITEMS, type SidebarItem } from '@/config/sidebar.config';
import { rolePermissions } from '@/config/rolePermissions';
import type { UserRole } from '@/types/auth';

export function canAccessSidebarItem(
  item: SidebarItem,
  role: UserRole | null | undefined,
  tenantId?: string | null
) {
  if (!role) return false;
  if (item.excludeRoles?.includes(role)) return false;
  if (item.path.startsWith('/platform') && tenantId) return false;
  return (rolePermissions[role] ?? []).includes(item.permission);
}

export function getAllowedSidebarItems(
  role: UserRole | null | undefined,
  tenantId?: string | null
) {
  return SIDEBAR_ITEMS.filter((item) => canAccessSidebarItem(item, role, tenantId));
}

export function getSidebarItemForPath(pathname: string) {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return [...SIDEBAR_ITEMS]
    .sort((a, b) => b.path.length - a.path.length)
    .find((item) => normalized === item.path || normalized.startsWith(`${item.path}/`));
}

export function canAccessPath(
  pathname: string,
  role: UserRole | null | undefined,
  tenantId?: string | null
) {
  const item = getSidebarItemForPath(pathname);
  if (!item) return true;
  return canAccessSidebarItem(item, role, tenantId);
}

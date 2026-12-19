import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  BarChart,
  CirclePile,
  Users,
  Settings,
  PanelsTopLeft,
  MessageSquare,
  ClipboardList,
  Building2,
  Bell,
  Percent,
  UserRound,
  FileSpreadsheet,
  CreditCard,
  Store,
  ScrollText,
} from 'lucide-react';
import type { Permission } from '@/types/permissions';
import type { UserRole } from '@/types/auth';

export interface SidebarItem {
  label: string;
  path: string;
  icon: React.ElementType;
  permission: Permission;
  excludeRoles?: UserRole[];
}

export const SIDEBAR_ITEMS: SidebarItem[] = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    permission: 'dashboard',
  },
  {
    label: 'Plataforma',
    path: '/platform',
    icon: Building2,
    permission: 'tenants',
  },
  {
    label: 'Tenants',
    path: '/platform/tenants',
    icon: Building2,
    permission: 'tenants',
  },
  {
    label: 'Productos',
    path: '/products',
    icon: Package,
    permission: 'products',
  },
  {
    label: 'Stock',
    path: '/stock',
    icon: CirclePile,
    permission: 'stock',
  },
  {
    label: 'Ventas',
    path: '/sales',
    icon: ShoppingCart,
    permission: 'sales',
  },
  {
    label: 'Pedidos WhatsApp',
    path: '/whatsapp-orders',
    icon: MessageSquare,
    permission: 'whatsapp_orders',
  },
  {
    label: 'Pedidos',
    path: '/orders',
    icon: ClipboardList,
    permission: 'sales',
    excludeRoles: ['SUPER_ADMIN'],
  },
  {
    label: 'Reportes',
    path: '/reports',
    icon: BarChart,
    permission: 'reports',
  },
  {
    label: 'Conciliación',
    path: '/payments',
    icon: CreditCard,
    permission: 'reports',
  },
  {
    label: 'Usuarios',
    path: '/users',
    icon: Users,
    permission: 'users',
  },
  {
    label: 'Sucursales',
    path: '/branches',
    icon: Store,
    permission: 'branches',
  },
  {
    label: 'Descuentos',
    path: '/discounts',
    icon: Percent,
    permission: 'discounts',
  },
  {
    label: 'Clientes',
    path: '/customers',
    icon: UserRound,
    permission: 'customers',
  },
  {
    label: 'Notificaciones',
    path: '/notifications',
    icon: Bell,
    permission: 'notifications',
  },
  {
    label: 'Auditoría',
    path: '/audit',
    icon: ScrollText,
    permission: 'audit',
  },
  {
    label: 'Importar/Exportar',
    path: '/import',
    icon: FileSpreadsheet,
    permission: 'import_export',
  },
  {
    label: 'Configuración',
    path: '/dashboard/settings',
    icon: Settings,
    permission: 'settings',
  },
  {
    label: 'Portada de tienda',
    path: '/dashboard/storefront',
    icon: PanelsTopLeft,
    permission: 'storefront',
  },
];

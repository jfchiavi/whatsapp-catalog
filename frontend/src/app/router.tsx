import { createBrowserRouter, type RouteObject } from "react-router-dom";
import Home from "./routes/web/Home";
import ProductDetail from "./routes/web/ProductDetail";
import SearchResults from "./routes/web/SearchResults";
import TenantHome, { TenantHomeContent } from "./routes/web/TenantHome";
import LegacyTenantRedirect from "./routes/web/LegacyTenantRedirect";
import TenantDomainHome from "./routes/web/TenantDomainHome";
import Marketplace from "./routes/web/Marketplace";
import TenantCatalog, { TenantCatalogContent } from "./routes/web/TenantCatalog";
import TenantProductDetail, { TenantProductDetailContent } from "./routes/web/TenantProductDetail";
import { DashboardLayout } from '@/components/dashboard/layout/DashboardLayout';
import { ProtectedRoute } from '@/components/dashboard/auth/ProtectedRoute';
import LoginPage  from '@/features/auth/LoginPage';
import HomeDashBoard from '@/features/dashboard/Home';
import ProductsPage from '@/features/products/ProductsPage';
import StockPage from '@/features/stock/StockPage';
import ReportsPage from '@/features/reports/ReportsPage';
import TenantSettingsPage from '@/features/settings/TenantSettingsPage';
import StorefrontEditorPage from '@/features/settings/StorefrontEditorPage';
import OrdersPage from '@/features/orders/OrdersPage';
import OrderDetailPage from '@/features/orders/OrderDetailPage';
import TenantsPage from '@/features/platform/TenantsPage';
import PlatformDashboard from '@/features/platform/PlatformDashboard';
import PlatformSettingsPage from '@/features/platform/PlatformSettingsPage';
import UsersPage from '@/features/users/UsersPage';
import BranchesPage from '@/features/branches/BranchesPage';
import DiscountsPage from '@/features/discounts/DiscountsPage';
import CustomersPage from '@/features/customers/CustomersPage';
import CustomerDetailPage from '@/features/customers/CustomerDetailPage';
import NotificationsPage from '@/features/notifications/NotificationsPage';
import AuditPage from '@/features/audit/AuditPage';
import ImportPage from '@/features/import/ImportPage';
import ReconciliationPage from '@/features/payments/ReconciliationPage';
import CashPage from '@/features/cash/CashPage';
import ErrorPage from '@/components/dashboard/layout/ErrorPage';
import { TenantHostLayout, TenantHostNotFound } from './routes/web/TenantHostLayout';
import { getHostMode, isTenantHostMode, type HostMode } from '@/utils/host';

const tenantHostRoutes: RouteObject[] = [
  {
    element: <TenantHostLayout />,
    errorElement: <ErrorPage />,
    children: [
      { path: '/', element: <TenantHomeContent /> },
      { path: '/catalogo', element: <TenantCatalogContent /> },
      { path: '/product/:id', element: <TenantProductDetailContent /> },
      { path: '*', element: <TenantHostNotFound /> },
    ],
  },
];

const platformRoutes: RouteObject[] = [
  // Marketplace global (dominio raíz)
  { path: "/", element: <TenantDomainHome /> },
  { path: "/catalogo", element: <TenantCatalog /> },
  { path: "/product/:id", element: <TenantProductDetail /> },

  // Portada por país y tienda por país/tenant
  { path: "/:countrySlug", element: <Marketplace /> },
  { path: "/:countrySlug/:tenantSlug", element: <TenantHome /> },
  { path: "/:countrySlug/:tenantSlug/catalogo", element: <TenantCatalog /> },
  { path: "/:countrySlug/:tenantSlug/product/:id", element: <TenantProductDetail /> },

  // Legacy: redirige a /:countrySlug/:tenantSlug
  { path: "/t/:tenantSlug", element: <LegacyTenantRedirect /> },
  { path: "/t/:tenantSlug/catalogo", element: <LegacyTenantRedirect /> },
  { path: "/t/:tenantSlug/product/:id", element: <LegacyTenantRedirect /> },

  // Legacy routes (mantener compatibilidad)
  { path: "/legacy", element: <Home /> },
  { path: "/legacy/product/:id", element: <ProductDetail /> },
  { path: "/legacy/search", element: <SearchResults /> },

  //Dashboard and other routes can be added here in the future
  {
    path: '/login',
    lazy: async () => {
      return { Component: LoginPage };
    },
  },
  {
    element: <ProtectedRoute />,
    errorElement: <ErrorPage />,
    children: [
      {
        element: <DashboardLayout />,
        children: [
          {
            path: '/dashboard',
            children: [
              { index: true, lazy:async () => {return {Component: HomeDashBoard};} },
              { path: 'settings', lazy: async () => {return {Component: TenantSettingsPage }}},
              { path: 'storefront', lazy: async () => {return {Component: StorefrontEditorPage }}},
            ],
          },
          { path: '/products', lazy: async () => {return {Component: ProductsPage}; }},
          { path: '/stock', lazy: async () => {return {Component: StockPage }}},
          { path: '/reports', lazy: async () => {return {Component: ReportsPage }}},
          { path: '/payments', lazy: async () => {return {Component: ReconciliationPage }}},
          { path: '/cash', lazy: async () => {return {Component: CashPage }}},
          { path: '/orders', lazy: async () => {return {Component: OrdersPage }}},
          { path: '/orders/:id', lazy: async () => {return {Component: OrderDetailPage }}},
          { path: '/users', lazy: async () => {return {Component: UsersPage }}},
          { path: '/branches', lazy: async () => {return {Component: BranchesPage }}},
          { path: '/discounts', lazy: async () => {return {Component: DiscountsPage }}},
          { path: '/customers', lazy: async () => {return {Component: CustomersPage }}},
          { path: '/customers/:id', lazy: async () => {return {Component: CustomerDetailPage }}},
          { path: '/notifications', lazy: async () => {return {Component: NotificationsPage }}},
          { path: '/audit', lazy: async () => {return {Component: AuditPage }}},
          { path: '/import', lazy: async () => {return {Component: ImportPage }}},
          {
            path: '/platform',
            children: [
              { index: true, lazy: async () => {return {Component: PlatformDashboard};} },
              { path: 'tenants', lazy: async () => {return {Component: TenantsPage};} },
              { path: 'settings', lazy: async () => {return {Component: PlatformSettingsPage};} },
            ],
          },
        ],
      },
    ],
  },
];

export const getAppRoutes = (mode: HostMode = getHostMode()): RouteObject[] =>
  isTenantHostMode(mode) ? tenantHostRoutes : platformRoutes;

export const createAppRouter = (mode: HostMode = getHostMode()) =>
  createBrowserRouter(getAppRoutes(mode));

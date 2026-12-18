import { NavLink } from 'react-router-dom';
import { Menu, Store } from 'lucide-react';
import { useSidebar } from '@/store/useSidebar';
import { useAuthStore } from '@/store/auth.store';
import { getAllowedSidebarItems } from '@/utils/sidebarAccess';

export const Sidebar = () => {
  const { collapsed, toggle } = useSidebar();
  const user = useAuthStore((state) => state.user);
  const items = getAllowedSidebarItems(user?.role, user?.tenantId);

  return (
    <aside
      className={`hidden h-dvh shrink-0 flex-col border-r border-white/10 bg-zinc-950 text-white transition-[width] duration-200 md:flex ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-zinc-950">
            <Store size={17} strokeWidth={1.75} aria-hidden="true" />
          </span>
          {!collapsed && (
            <span className="truncate text-sm font-semibold tracking-[-0.02em]">Backoffice</span>
          )}
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? 'Expandir navegación' : 'Colapsar navegación'}
          className="flex size-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Menu size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Navegación principal" className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/dashboard' || item.path === '/platform'}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  isActive
                    ? 'bg-white/10 text-white'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
                }`
              }
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {collapsed && (
                <span className="pointer-events-none absolute left-[4.25rem] z-50 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100">
                  {item.label}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
};

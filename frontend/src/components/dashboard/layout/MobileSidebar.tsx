import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronRight, Ellipsis } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { getAllowedSidebarItems } from '@/utils/sidebarAccess';
import { Dialog } from '@/components/dashboard/ui/Dialog';

const PRIMARY_PATHS = ['/dashboard', '/orders', '/sales', '/products', '/stock'];

export const MobileSidebar = () => {
  const [moreOpen, setMoreOpen] = useState(false);
  const user = useAuthStore((state) => state.user);
  const allowed = getAllowedSidebarItems(user?.role, user?.tenantId);

  const primary = PRIMARY_PATHS.map((path) => allowed.find((item) => item.path === path))
    .filter((item): item is (typeof allowed)[number] => Boolean(item))
    .slice(0, 4);

  if (primary.length < 4) {
    for (const item of allowed) {
      if (primary.length >= 4) break;
      if (!primary.some((current) => current.path === item.path)) primary.push(item);
    }
  }

  const remaining = allowed.filter(
    (item) => !primary.some((current) => current.path === item.path)
  );
  const columns = primary.length + (remaining.length > 0 ? 1 : 0);

  return (
    <>
      <nav
        aria-label="Navegación principal móvil"
        className="fixed inset-x-0 bottom-0 z-40 grid border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-22px_rgba(0,0,0,0.35)] backdrop-blur md:hidden"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, columns)}, minmax(0, 1fr))` }}
      >
        {primary.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/dashboard' || item.path === '/platform'}
              className={({ isActive }) =>
                `flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 ${
                  isActive ? 'text-zinc-950' : 'text-zinc-400 hover:text-zinc-700'
                }`
              }
            >
              <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
              <span className="w-full truncate text-center text-[10px] font-medium">
                {item.label}
              </span>
            </NavLink>
          );
        })}

        {remaining.length > 0 && (
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label="Ver más secciones"
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-zinc-400 transition-colors hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900"
          >
            <Ellipsis size={19} strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[10px] font-medium">Más</span>
          </button>
        )}
      </nav>

      <Dialog
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="Más secciones"
        placement="bottom"
      >
        <nav aria-label="Más secciones del backoffice" className="grid gap-1">
          {remaining.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/platform'}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
                    isActive
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950'
                  }`
                }
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                <ChevronRight size={16} strokeWidth={1.75} className="text-zinc-300" aria-hidden="true" />
              </NavLink>
            );
          })}
        </nav>
      </Dialog>
    </>
  );
};

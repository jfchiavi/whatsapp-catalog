import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock3, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { TenantHomeContent } from '@/types/storefront';
import { resolveAssetUrl } from '@/utils/assetUrl';

type ContactSection = Extract<TenantHomeContent['sections'][number], { type: 'contact' }>;

interface TenantFooterProps {
  tenantName: string;
  tenantDescription?: string | null;
  logoUrl?: string | null;
  whatsappNumber?: string | null;
  contact?: ContactSection;
  storePath: string;
  catalogPath: string;
  onWhatsAppClick?: () => void;
}

export function TenantFooter({
  tenantName,
  tenantDescription,
  logoUrl,
  whatsappNumber,
  contact,
  storePath,
  catalogPath,
  onWhatsAppClick,
}: TenantFooterProps) {
  const hasContactDetails = Boolean(contact?.address || contact?.hours);
  const hasDirectChannels = Boolean(whatsappNumber || contact?.phone || contact?.email);

  return (
    <footer className="bg-zinc-950 text-zinc-400">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-10 border-b border-white/10 pb-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-sm">
            <Link
              to={storePath || '/'}
              className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
            >
              {logoUrl ? (
                <span className="flex size-11 items-center justify-center rounded-full bg-white p-1.5">
                  <img src={resolveAssetUrl(logoUrl)} alt="" className="h-full w-full rounded-full object-contain" />
                </span>
              ) : (
                <span className="flex size-11 items-center justify-center rounded-full bg-tenant-primary text-base font-bold text-white">
                  {tenantName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="text-lg font-semibold tracking-[-0.035em] text-white">{tenantName}</span>
            </Link>
            <p className="mt-5 text-sm leading-6 text-zinc-400">
              {tenantDescription || 'Una selección de productos disponible para comprar online.'}
            </p>
          </div>

          {hasContactDetails && (
            <div>
              <h2 className="text-sm font-semibold text-white">Visitanos</h2>
              <ul className="mt-4 space-y-3 text-sm">
                {contact?.address && (
                  <li className="flex gap-2.5">
                    <MapPin size={17} strokeWidth={1.75} className="mt-0.5 shrink-0 text-zinc-500" aria-hidden="true" />
                    <span>{contact.address}</span>
                  </li>
                )}
                {contact?.hours && (
                  <li className="flex gap-2.5">
                    <Clock3 size={17} strokeWidth={1.75} className="mt-0.5 shrink-0 text-zinc-500" aria-hidden="true" />
                    <span>{contact.hours}</span>
                  </li>
                )}
              </ul>
            </div>
          )}

          {hasDirectChannels && (
            <div>
              <h2 className="text-sm font-semibold text-white">Contacto</h2>
              <ul className="mt-4 space-y-3 text-sm">
                {whatsappNumber && (
                  <li>
                    <a
                      href={`https://wa.me/${whatsappNumber}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={onWhatsAppClick}
                      className="inline-flex items-center gap-2.5 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                    >
                      <MessageCircle size={17} strokeWidth={1.75} className="text-zinc-500" aria-hidden="true" />
                      WhatsApp
                    </a>
                  </li>
                )}
                {contact?.phone && (
                  <li>
                    <a
                      href={`tel:${contact.phone}`}
                      className="inline-flex items-center gap-2.5 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                    >
                      <Phone size={17} strokeWidth={1.75} className="text-zinc-500" aria-hidden="true" />
                      {contact.phone}
                    </a>
                  </li>
                )}
                {contact?.email && (
                  <li>
                    <a
                      href={`mailto:${contact.email}`}
                      className="inline-flex items-center gap-2.5 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                    >
                      <Mail size={17} strokeWidth={1.75} className="text-zinc-500" aria-hidden="true" />
                      {contact.email}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}

          <div>
            <h2 className="text-sm font-semibold text-white">Explorar</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <Link
                  to={storePath || '/'}
                  className="inline-flex items-center gap-1.5 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                >
                  Inicio
                </Link>
              </li>
              <li>
                <Link
                  to={catalogPath}
                  className="inline-flex items-center gap-1.5 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                >
                  Catálogo
                  <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </li>
              {contact && (
                <li>
                  <Link
                    to="#contacto"
                    className="inline-flex items-center gap-1.5 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                  >
                    Contacto
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {tenantName}. Todos los derechos reservados.
          </p>
          <p>Atención y entregas coordinadas con cada tienda.</p>
        </div>
      </div>
    </footer>
  );
}

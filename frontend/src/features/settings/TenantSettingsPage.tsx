import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Globe, MapPin, Palette, Save, Store } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useTenantConfig, useUpdateTenantConfig } from '@/hooks/useTenantConfig';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Input, FormField, Select, Textarea } from '@/components/dashboard/ui/Field';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { PaymentConfigSection } from './PaymentConfigSection';
import { BillingConfigSection } from './BillingConfigSection';
import { StorageStatusCard } from './StorageStatusCard';
import { SettingsSectionHeader } from './SettingsSectionHeader';
import { ImageUploader } from '@/components/dashboard/ui/ImageUploader';
import { resolveAssetUrl } from '@/utils/assetUrl';

function SettingsSkeleton() {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
      <div className="space-y-5">
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-64" />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-10 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </Card>
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-56" />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-10 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Card className="h-80 p-5">
        <Skeleton className="h-24 w-full rounded-lg" />
        <div className="mt-4 space-y-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </Card>
    </div>
  );
}

export default function TenantSettingsPage() {
  const { user } = useAuth();
  const tenantId = user?.tenantId ?? null;
  const { data: tenant, isLoading, error, refetch } = useTenantConfig(tenantId);

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader title="Configuración" description="Gestioná la identidad y los cobros de tu tienda." />
        <Alert variant="warning" title="Cuenta sin tienda asociada">
          Esta cuenta no pertenece a un tenant. Gestioná los tenants desde{' '}
          <Link className="font-medium underline underline-offset-2" to="/platform/tenants">
            Plataforma / Tenants
          </Link>
          .
        </Alert>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-5">
        <PageHeader title="Configuración" description="Identidad, localización y cobros de tu tienda." />
        <SettingsSkeleton />
      </div>
    );
  }

  if (error || !tenant) {
    return (
      <div className="space-y-5">
        <PageHeader title="Configuración" description="Identidad, localización y cobros de tu tienda." />
        <Alert
          variant="error"
          title="No se pudo cargar la configuración"
          action={
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Reintentar
            </Button>
          }
        >
          Revisá la conexión e intentá nuevamente.
        </Alert>
      </div>
    );
  }

  return <TenantSettingsContent tenant={tenant} tenantId={tenantId} />;
}

function TenantSettingsContent({
  tenant,
  tenantId,
}: {
  tenant: NonNullable<ReturnType<typeof useTenantConfig>['data']>;
  tenantId: string;
}) {
  const updateTenant = useUpdateTenantConfig(tenantId);
  const [primaryColor, setPrimaryColor] = useState(tenant.primaryColor || '#000000');
  const [logoUrl, setLogoUrl] = useState<string | null>(tenant.logoUrl ?? null);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();

    updateTenant.mutate({
      name: value('name'),
      slug: value('slug'),
      domain: value('domain') || null,
      currencyCode: value('currencyCode') || null,
      locale: value('locale') || null,
      timezone: value('timezone') || null,
      logoUrl: logoUrl?.trim() || null,
      primaryColor: value('primaryColor') || '#000000',
      description: value('description') || null,
      whatsappNumber: value('whatsappNumber') || null,
    });
  };

  const showLogo = Boolean(logoUrl) && failedLogoUrl !== logoUrl;
  const initials = tenant.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('') || 'T';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configuración"
        description="Identidad, localización y cobros de tu tienda. Los cambios se reflejan en el catálogo público y en los nuevos pedidos."
        actions={<Badge variant={tenant.active ? 'success' : 'neutral'}>{tenant.active ? 'Tienda activa' : 'Tienda inactiva'}</Badge>}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <form onSubmit={handleSubmit} className="space-y-5">
          <Card className="overflow-hidden">
            <div className="border-b border-zinc-100 px-5 py-4">
              <SettingsSectionHeader
                icon={Store}
                title="Identidad de la tienda"
                description="Nombre, enlaces y datos visibles en el catálogo, la portada y los comprobantes."
              />
            </div>
            <div className="grid gap-5 p-5 md:grid-cols-2">
              <FormField label="Nombre" htmlFor="settings-name" required>
                <Input id="settings-name" name="name" defaultValue={tenant.name} required />
              </FormField>
              <FormField
                label="Slug"
                htmlFor="settings-slug"
                required
                hint="Solo minúsculas, números y guiones."
              >
                <Input
                  id="settings-slug"
                  name="slug"
                  defaultValue={tenant.slug}
                  pattern="^[a-z0-9-]+$"
                  className="font-mono"
                  required
                />
              </FormField>
              <FormField
                label="Descripción"
                htmlFor="settings-description"
                hint="Se muestra en la portada pública de tu tienda."
                className="md:col-span-2"
              >
                <Textarea
                  id="settings-description"
                  name="description"
                  defaultValue={tenant.description ?? ''}
                  rows={3}
                  placeholder="Contá brevemente qué ofrece tu tienda."
                />
              </FormField>
              <FormField
                label="Dominio"
                htmlFor="settings-domain"
                hint="Opcional. Ej: mitienda.com"
              >
                <Input
                  id="settings-domain"
                  name="domain"
                  defaultValue={tenant.domain ?? ''}
                  placeholder="mitienda.com"
                />
              </FormField>
              <FormField
                label="WhatsApp"
                htmlFor="settings-whatsapp"
                hint={`Incluí el código de país (${tenant.country.phonePrefix}).`}
              >
                <Input
                  id="settings-whatsapp"
                  name="whatsappNumber"
                  defaultValue={tenant.whatsappNumber ?? ''}
                  placeholder={`${tenant.country.phonePrefix}...`}
                  inputMode="tel"
                />
              </FormField>
              <FormField
                label="Logo de la tienda"
                htmlFor="settings-logo"
                hint="Opcional. Se muestra en la portada, el catálogo y el footer."
                className="md:col-span-2"
              >
                <ImageUploader
                  id="settings-logo"
                  value={logoUrl}
                  onChange={setLogoUrl}
                  folder="branding"
                  disabled={updateTenant.isPending}
                  aspect="square"
                  fit="contain"
                />
              </FormField>
              <FormField
                label="Color primario"
                htmlFor="settings-primary-color"
                hint="Se usa en la portada, el catálogo y los correos de tu tienda."
                className="md:col-span-2"
              >
                <div className="flex items-center gap-3">
                  <input
                    id="settings-primary-color"
                    name="primaryColor"
                    type="color"
                    value={primaryColor}
                    onChange={(event) => setPrimaryColor(event.target.value)}
                    aria-label="Elegir color primario"
                    className="h-10 w-14 cursor-pointer rounded-lg border border-zinc-200 bg-white p-1"
                  />
                  <Input
                    value={primaryColor.toUpperCase()}
                    readOnly
                    aria-label="Código hexadecimal del color primario"
                    className="w-32 font-mono uppercase"
                  />
                  <div
                    className="hidden h-10 flex-1 items-center gap-2 rounded-lg border border-zinc-200 px-3 text-xs text-zinc-600 sm:flex"
                    style={{ backgroundColor: `${primaryColor}12` }}
                  >
                    <Palette size={14} strokeWidth={1.75} aria-hidden="true" />
                    Vista previa del acento en tu tienda
                  </div>
                </div>
              </FormField>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-zinc-100 px-5 py-4">
              <SettingsSectionHeader
                icon={Globe}
                title="Localización y moneda"
                description="País, moneda, idioma y zona horaria que se usan para precios, reportes y mensajes."
              />
            </div>
            <div className="grid gap-5 p-5 md:grid-cols-2">
              <FormField
                label="País"
                htmlFor="settings-country"
                hint="Solo un administrador de plataforma puede cambiarlo."
              >
                <Input
                  id="settings-country"
                  value={`${tenant.country.name} (${tenant.countryCode})`}
                  readOnly
                  className="bg-zinc-50 text-zinc-500"
                />
              </FormField>
              <FormField label="Moneda" htmlFor="settings-currency">
                <Select
                  id="settings-currency"
                  name="currencyCode"
                  defaultValue={tenant.currencyCode ?? ''}
                >
                  <option value="">
                    Usar la del país ({tenant.country.defaultCurrencyCode})
                  </option>
                  {tenant.country.supportedCurrencies.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Locale" htmlFor="settings-locale" hint={`Ej: ${tenant.country.locale}`}>
                <Input
                  id="settings-locale"
                  name="locale"
                  defaultValue={tenant.locale ?? ''}
                  placeholder={tenant.country.locale}
                />
              </FormField>
              <FormField
                label="Zona horaria"
                htmlFor="settings-timezone"
                hint={`Ej: ${tenant.country.timezone}`}
              >
                <Input
                  id="settings-timezone"
                  name="timezone"
                  defaultValue={tenant.timezone ?? ''}
                  placeholder={tenant.country.timezone}
                />
              </FormField>
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="space-y-3">
              {updateTenant.isError && (
                <Alert variant="error" title="No se pudieron guardar los cambios">
                  Revisá los datos e intentá nuevamente.
                </Alert>
              )}
              {updateTenant.isSuccess && (
                <Alert variant="success" title="Configuración actualizada">
                  Los cambios ya están activos para tu tienda.
                </Alert>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-500">
                  Los cambios afectan la tienda pública y los nuevos pedidos.
                </p>
                <Button type="submit" loading={updateTenant.isPending}>
                  <Save size={15} strokeWidth={1.75} aria-hidden="true" />
                  {updateTenant.isPending ? 'Guardando...' : 'Guardar cambios'}
                </Button>
              </div>
            </div>
          </Card>
        </form>

        <aside className="space-y-4 xl:sticky xl:top-6">
          <Card className="overflow-hidden">
            <div
              className="h-24 border-b border-zinc-100"
              style={{ background: `linear-gradient(135deg, ${primaryColor} 0%, #18181b 130%)` }}
              aria-hidden="true"
            />
            <div className="-mt-7 px-5 pb-5">
              <div className="flex size-14 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
                {showLogo ? (
                  <img
                    src={resolveAssetUrl(logoUrl)}
                    alt={`Logo de ${tenant.name}`}
                    className="size-full object-contain p-1"
                    onError={() => setFailedLogoUrl(logoUrl ?? '')}
                  />
                ) : (
                  <span
                    className="flex size-full items-center justify-center text-sm font-semibold text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {initials}
                  </span>
                )}
              </div>
              <h2 className="mt-3 text-base font-semibold tracking-[-0.02em] text-zinc-950">
                {tenant.name}
              </h2>
              <p className="mt-1 text-sm leading-5 text-zinc-500">
                {tenant.description || 'Sin descripción configurada.'}
              </p>
              <dl className="mt-4 space-y-2 border-t border-zinc-100 pt-4 text-xs">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-zinc-500">Dominio</dt>
                  <dd className="truncate font-medium text-zinc-800">{tenant.domain || '—'}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-zinc-500">WhatsApp</dt>
                  <dd className="font-medium tabular-nums text-zinc-800">
                    {tenant.whatsappNumber || '—'}
                  </dd>
                </div>
              </dl>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <MapPin size={15} strokeWidth={1.75} className="text-zinc-400" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-zinc-950">Localización efectiva</h2>
            </div>
            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-500">País</dt>
                <dd className="font-medium text-zinc-800">
                  {tenant.country.name} · {tenant.countryCode}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-500">Moneda</dt>
                <dd><Badge variant="neutral">{tenant.effectiveCurrencyCode}</Badge></dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-500">Locale</dt>
                <dd className="font-mono text-zinc-700">{tenant.effectiveLocale}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-500">Zona horaria</dt>
                <dd className="max-w-44 truncate text-right text-zinc-700">{tenant.effectiveTimezone}</dd>
              </div>
            </dl>
          </Card>
        </aside>
      </div>

      <div className="space-y-5">
        <StorageStatusCard />
        <PaymentConfigSection gateways={tenant.country.supportedPaymentGateways} />
        <BillingConfigSection providers={tenant.country.supportedBillingProviders} />
      </div>
    </div>
  );
}

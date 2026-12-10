import { useAuth } from '@/hooks/useAuth';
import { useTenantConfig, useUpdateTenantConfig } from '@/hooks/useTenantConfig';
import { PaymentConfigSection } from './PaymentConfigSection';
import { BillingConfigSection } from './BillingConfigSection';

export default function TenantSettingsPage() {
  const { user } = useAuth();
  const tenantId = user?.tenantId ?? null;
  const { data: tenant, isLoading, error } = useTenantConfig(tenantId);
  const updateTenant = useUpdateTenantConfig(tenantId);

  if (!tenantId) {
    return (
      <div className="space-y-2">
        <h1 className="text-xl font-bold">Configuración</h1>
        <p className="text-gray-600">
          Esta cuenta no pertenece a un tenant. Gestioná los tenants desde{' '}
          <a className="text-blue-600 underline" href="/platform/tenants">
            /platform/tenants
          </a>
          .
        </p>
      </div>
    );
  }

  if (isLoading) return <div>Cargando configuración...</div>;
  if (error || !tenant) return <div>No se pudo cargar la configuración del tenant.</div>;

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
      logoUrl: value('logoUrl') || null,
      primaryColor: value('primaryColor') || '#000000',
      description: value('description') || null,
      whatsappNumber: value('whatsappNumber') || null,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Configuración del tenant</h1>
        <p className="text-sm text-gray-500">
          {tenant.country.name} · {tenant.effectiveCurrencyCode} · {tenant.effectiveLocale} ·{' '}
          {tenant.effectiveTimezone}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid max-w-2xl gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium">Nombre *</label>
          <input
            name="name"
            defaultValue={tenant.name}
            className="w-full rounded-lg border px-3 py-2"
            required
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Slug *</label>
          <input
            name="slug"
            defaultValue={tenant.slug}
            pattern="^[a-z0-9-]+$"
            className="w-full rounded-lg border px-3 py-2"
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">País</label>
            <input
              value={`${tenant.country.name} (${tenant.countryCode})`}
              readOnly
              className="w-full rounded-lg border bg-gray-50 px-3 py-2 text-gray-600"
            />
            <p className="mt-1 text-xs text-gray-400">
              Solo un administrador de plataforma puede cambiarlo.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Moneda</label>
            <select
              name="currencyCode"
              defaultValue={tenant.currencyCode ?? ''}
              className="w-full rounded-lg border px-3 py-2"
            >
              <option value="">
                Usar la del país ({tenant.country.defaultCurrencyCode})
              </option>
              {tenant.country.supportedCurrencies.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">Locale</label>
            <input
              name="locale"
              defaultValue={tenant.locale ?? ''}
              placeholder={tenant.country.locale}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Zona horaria</label>
            <input
              name="timezone"
              defaultValue={tenant.timezone ?? ''}
              placeholder={tenant.country.timezone}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Dominio</label>
          <input
            name="domain"
            defaultValue={tenant.domain ?? ''}
            placeholder="ej: mitienda.com"
            className="w-full rounded-lg border px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Logo URL</label>
          <input
            name="logoUrl"
            type="url"
            defaultValue={tenant.logoUrl ?? ''}
            className="w-full rounded-lg border px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Color primario</label>
          <input
            name="primaryColor"
            type="color"
            defaultValue={tenant.primaryColor}
            className="h-10 w-full rounded-lg border"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Descripción</label>
          <textarea
            name="description"
            defaultValue={tenant.description ?? ''}
            rows={3}
            className="w-full rounded-lg border px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">WhatsApp</label>
          <input
            name="whatsappNumber"
            defaultValue={tenant.whatsappNumber ?? ''}
            placeholder={`${tenant.country.phonePrefix}...`}
            className="w-full rounded-lg border px-3 py-2"
          />
        </div>

        {updateTenant.isError && (
          <p className="text-sm text-red-600">No se pudieron guardar los cambios.</p>
        )}
        {updateTenant.isSuccess && (
          <p className="text-sm text-green-600">Configuración actualizada.</p>
        )}

        <button
          type="submit"
          disabled={updateTenant.isPending}
          className="w-fit rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {updateTenant.isPending ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </form>

      <PaymentConfigSection gateways={tenant.country.supportedPaymentGateways} />
      <BillingConfigSection providers={tenant.country.supportedBillingProviders} />
    </div>
  );
}

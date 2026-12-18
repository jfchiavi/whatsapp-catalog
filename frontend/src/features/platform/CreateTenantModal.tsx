import { useState } from 'react';
import { useCreateTenant, useUpdateTenant, useTenant } from '../../hooks/useTenants';
import { useCountries } from '../../hooks/useCountries';
import type { TenantData } from '@/services/platform.api';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input, Select, Textarea } from '@/components/dashboard/ui/Field';

interface Props {
  tenantId?: string;
  onClose: () => void;
}

export const CreateTenantModal = ({ tenantId, onClose }: Props) => {
  const isEditing = !!tenantId;
  const { data: existingTenant, isLoading } = useTenant(tenantId || '');

  if (isEditing && !existingTenant) {
    return (
      <Dialog
        onClose={onClose}
        title="Editar tenant"
        description="Cargando la configuración actual de la tienda."
      >
        <p className="py-8 text-center text-sm text-zinc-500">
          {isLoading ? 'Cargando datos del tenant...' : 'No se pudieron cargar los datos del tenant.'}
        </p>
      </Dialog>
    );
  }

  return (
    <TenantForm
      key={existingTenant?.id ?? 'new-tenant'}
      tenantId={tenantId}
      existingTenant={existingTenant}
      onClose={onClose}
    />
  );
};

function TenantForm({
  tenantId,
  existingTenant,
  onClose,
}: {
  tenantId?: string;
  existingTenant?: TenantData;
  onClose: () => void;
}) {
  const isEditing = !!tenantId;
  const { data: countries } = useCountries();
  const createTenant = useCreateTenant();
  const updateTenant = useUpdateTenant();

  const [name, setName] = useState(existingTenant?.name ?? '');
  const [slug, setSlug] = useState(existingTenant?.slug ?? '');
  const [countryCode, setCountryCode] = useState(existingTenant?.countryCode ?? 'BO');
  const [currencyCode, setCurrencyCode] = useState(
    existingTenant?.currencyCode ||
      existingTenant?.country?.defaultCurrencyCode ||
      'BOB'
  );
  const [domain, setDomain] = useState(existingTenant?.domain ?? '');
  const [logoUrl, setLogoUrl] = useState(existingTenant?.logoUrl ?? '');
  const [primaryColor, setPrimaryColor] = useState(existingTenant?.primaryColor ?? '#000000');
  const [description, setDescription] = useState(existingTenant?.description ?? '');
  const [whatsappNumber, setWhatsappNumber] = useState(existingTenant?.whatsappNumber ?? '');

  const selectedCountry = countries?.find((country) => country.code === countryCode);
  const isSaving = createTenant.isPending || updateTenant.isPending;

  const handleCountryChange = (value: string) => {
    const country = countries?.find((item) => item.code === value);
    setCountryCode(value);
    setCurrencyCode(country?.defaultCurrencyCode ?? '');
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const payload = {
      name,
      slug,
      countryCode,
      currencyCode: currencyCode || undefined,
      domain: domain || undefined,
      logoUrl: logoUrl || undefined,
      primaryColor,
      description: description || undefined,
      whatsappNumber: whatsappNumber || undefined,
    };

    if (isEditing && tenantId) {
      updateTenant.mutate({ id: tenantId, data: payload }, { onSuccess: onClose });
    } else {
      createTenant.mutate(payload, { onSuccess: onClose });
    }
  };

  return (
    <Dialog
      onClose={onClose}
      title={isEditing ? 'Editar tenant' : 'Crear tenant'}
      description="Configurá los datos base de la tienda y su país operativo."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="tenant-form" loading={isSaving}>
            {isEditing ? 'Guardar cambios' : 'Crear tenant'}
          </Button>
        </>
      }
    >
      <form id="tenant-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Nombre" htmlFor="tenant-name" required>
            <Input
              id="tenant-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              data-autofocus
              required
            />
          </FormField>

          <FormField label="Slug" htmlFor="tenant-slug" required>
            <Input
              id="tenant-slug"
              type="text"
              value={slug}
              onChange={(event) =>
                setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))
              }
              pattern="^[a-z0-9-]+$"
              required
            />
          </FormField>

          <FormField label="País" htmlFor="tenant-country" required>
            <Select
              id="tenant-country"
              value={countryCode}
              onChange={(event) => handleCountryChange(event.target.value)}
              required
            >
              <option value="">Seleccionar país</option>
              {countries?.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name} ({country.defaultCurrencyCode})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Moneda" htmlFor="tenant-currency">
            <Select
              id="tenant-currency"
              value={currencyCode}
              onChange={(event) => setCurrencyCode(event.target.value)}
            >
              {(selectedCountry?.supportedCurrencies ?? []).map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Dominio" htmlFor="tenant-domain" hint="Opcional">
            <Input
              id="tenant-domain"
              type="text"
              value={domain}
              onChange={(event) => setDomain(event.target.value)}
              placeholder="ej: mitienda.com"
            />
          </FormField>

          <FormField label="Logo URL" htmlFor="tenant-logo" hint="Opcional">
            <Input
              id="tenant-logo"
              type="url"
              value={logoUrl}
              onChange={(event) => setLogoUrl(event.target.value)}
            />
          </FormField>

          <FormField label="Color primario" htmlFor="tenant-color">
            <Input
              id="tenant-color"
              type="color"
              value={primaryColor}
              onChange={(event) => setPrimaryColor(event.target.value)}
              className="cursor-pointer p-1"
            />
          </FormField>

          <FormField label="WhatsApp number" htmlFor="tenant-whatsapp" hint="Opcional">
            <Input
              id="tenant-whatsapp"
              type="text"
              value={whatsappNumber}
              onChange={(event) => setWhatsappNumber(event.target.value)}
              placeholder="ej: 5491112345678"
            />
          </FormField>
        </div>

        <FormField label="Descripción" htmlFor="tenant-description" hint="Opcional">
          <Textarea
            id="tenant-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
          />
        </FormField>

        {(createTenant.isError || updateTenant.isError) && (
          <Alert variant="error">
            No se pudo guardar el tenant. Verificá los datos e intentá nuevamente.
          </Alert>
        )}
      </form>
    </Dialog>
  );
}

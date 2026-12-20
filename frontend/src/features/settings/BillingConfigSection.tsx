import { FileText } from 'lucide-react';
import type { BillingProviderType } from '@/types/country';
import { useBillingConfigs, useSaveBillingConfig } from '@/hooks/useBillingConfig';
import type { BillingConfigData } from '@/services/billingConfig.api';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input, Select, Textarea } from '@/components/dashboard/ui/Field';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { SettingsSectionHeader } from './SettingsSectionHeader';

type FieldKind = 'text' | 'password' | 'textarea' | 'number' | 'select';

type CredentialField = {
  key: string;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  options?: { value: string; label: string }[];
  help?: string;
};

const PROVIDER_LABELS: Record<BillingProviderType, string> = {
  FACTELEC: 'FactElec (Bolivia)',
  LIBELULA_NATIVE: 'Libélula nativa (Bolivia)',
  ARCA: 'ARCA (Argentina)',
};

const PROVIDER_HELP: Record<BillingProviderType, string> = {
  FACTELEC: 'Emite el comprobante al confirmarse el pago.',
  LIBELULA_NATIVE: 'La factura la emite Libélula dentro del webhook; no requiere credenciales.',
  ARCA:
    'Emite el comprobante con el SDK de ARCA. Requiere CUIT, certificado y clave privada, punto de venta habilitado para Web Services y condición fiscal del emisor.',
};

const FIELDS: Record<BillingProviderType, CredentialField[]> = {
  FACTELEC: [{ key: 'apiToken', label: 'API Token', kind: 'password' }],
  LIBELULA_NATIVE: [],
  ARCA: [
    { key: 'taxId', label: 'CUIT del emisor', kind: 'text', placeholder: '20123456786' },
    { key: 'salesPoint', label: 'Punto de venta', kind: 'number', placeholder: '1' },
    {
      key: 'issuer',
      label: 'Condición fiscal del emisor',
      kind: 'select',
      options: [
        { value: 'monotributo', label: 'Monotributo' },
        { value: 'responsable_inscripto', label: 'Responsable inscripto' },
        { value: 'exento', label: 'Exento en IVA' },
        { value: 'no_alcanzado', label: 'No alcanzado' },
      ],
    },
    {
      key: 'environment',
      label: 'Entorno',
      kind: 'select',
      options: [
        { value: 'test', label: 'Homologación (test)' },
        { value: 'production', label: 'Producción' },
      ],
    },
    {
      key: 'certificatePem',
      label: 'Certificado (PEM)',
      kind: 'textarea',
      placeholder: '-----BEGIN CERTIFICATE-----',
      help: 'Se genera con `npx facturas init` y se pega desde WSASS / Administración de Certificados.',
    },
    {
      key: 'privateKeyPem',
      label: 'Clave privada (PEM)',
      kind: 'textarea',
      placeholder: '-----BEGIN PRIVATE KEY-----',
      help: 'Nunca sale del servidor; se guarda cifrada.',
    },
  ],
};

const CredentialControl = ({
  field,
  id,
  hasValue,
  defaultValue,
}: {
  field: CredentialField;
  id: string;
  hasValue: boolean;
  defaultValue?: string;
}) => {
  const placeholder = hasValue ? 'Dejar vacío para conservar' : field.placeholder;

  if (field.kind === 'select') {
    return (
      <Select id={id} name={field.key} defaultValue={defaultValue ?? ''}>
        <option value="" disabled>
          {hasValue ? 'Dejar vacío para conservar' : 'Seleccionar...'}
        </option>
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    );
  }

  if (field.kind === 'textarea') {
    return (
      <Textarea
        id={id}
        name={field.key}
        rows={4}
        autoComplete="off"
        placeholder={placeholder}
        className="font-mono text-xs"
      />
    );
  }

  return (
    <Input
      id={id}
      name={field.key}
      defaultValue={defaultValue}
      type={field.kind === 'password' ? 'password' : field.kind}
      autoComplete={field.kind === 'password' ? 'new-password' : 'off'}
      placeholder={placeholder}
    />
  );
};

const ProviderConfigCard = ({
  provider,
  config,
}: {
  provider: BillingProviderType;
  config?: BillingConfigData;
}) => {
  const save = useSaveBillingConfig();
  const fields = FIELDS[provider];
  const isEnabled = config?.isEnabled ?? false;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const credentials = Object.fromEntries(
      fields
        .map((field) => [field.key, String(form.get(field.key) ?? '').trim()])
        .filter(([, value]) => value.length > 0)
    );

    save.mutate({
      provider,
      isEnabled: form.get('isEnabled') === 'on',
      credentials: Object.keys(credentials).length > 0 ? credentials : undefined,
    });
  };

  const hasStoredValue = (key: string) => Boolean(config?.credentialsMasked[key]);
  const maskedEntries = config ? Object.entries(config.credentialsMasked) : [];

  return (
    <form onSubmit={handleSubmit} className="h-full">
      <Card className="flex h-full flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600">
              <FileText size={17} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-zinc-950">{PROVIDER_LABELS[provider]}</h3>
              <div className="mt-1">
                <Badge variant={config ? (isEnabled ? 'success' : 'neutral') : 'warning'}>
                  {config ? (isEnabled ? 'Habilitada' : 'Deshabilitada') : 'Sin configurar'}
                </Badge>
              </div>
            </div>
          </div>
          <label className="inline-flex shrink-0 items-center gap-2 text-xs font-medium text-zinc-600">
            <input
              type="checkbox"
              name="isEnabled"
              defaultChecked={isEnabled}
              className="size-4 rounded border-zinc-300 accent-zinc-900"
            />
            Habilitada
          </label>
        </div>

        <p className="mt-3 text-xs leading-5 text-zinc-500">{PROVIDER_HELP[provider]}</p>

        {maskedEntries.length > 0 && (
          <div className="mt-4 rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2.5">
            <p className="text-[11px] font-medium text-zinc-500">Credenciales guardadas</p>
            <dl className="mt-1.5 space-y-1 text-[11px] text-zinc-600">
              {maskedEntries.map(([key, value]) => (
                <div key={key} className="flex justify-between gap-3">
                  <dt className="font-mono">{key}</dt>
                  <dd className="font-mono font-medium text-zinc-800">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {fields.length > 0 && (
          <div className="mt-4 grid flex-1 gap-3">
            {fields.map((field) => (
              <FormField
                key={field.key}
                label={field.label}
                htmlFor={`billing-${provider}-${field.key}`}
                hint={field.help}
              >
                <CredentialControl
                  field={field}
                  id={`billing-${provider}-${field.key}`}
                  hasValue={hasStoredValue(field.key)}
                  defaultValue={config?.settings?.[field.key]}
                />
              </FormField>
            ))}
          </div>
        )}

        {save.isError && (
          <Alert variant="error" className="mt-4">
            No se pudo guardar la configuración.
          </Alert>
        )}
        {save.isSuccess && (
          <Alert variant="success" className="mt-4">
            Configuración guardada.
          </Alert>
        )}

        <div className="mt-4 flex justify-end">
          <Button type="submit" size="sm" loading={save.isPending}>
            {save.isPending ? 'Guardando...' : 'Guardar'}
          </Button>
        </div>
      </Card>
    </form>
  );
};

export const BillingConfigSection = ({
  providers,
}: {
  providers: BillingProviderType[];
}) => {
  const configs = useBillingConfigs();

  return (
    <section className="space-y-4">
      <SettingsSectionHeader
        icon={FileText}
        title="Facturación electrónica"
        description="Proveedores habilitados para el país del tenant."
        meta={
          <Badge variant="neutral">
            {providers.length} proveedor{providers.length === 1 ? '' : 'es'}
          </Badge>
        }
      />

      {configs.isLoading && (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: Math.max(providers.length, 1) }).map((_, index) => (
            <Card key={index} className="space-y-4 p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-lg" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-4 w-20 rounded-full" />
                </div>
              </div>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-10 w-full rounded-lg" />
              <div className="flex justify-end">
                <Skeleton className="h-8 w-20 rounded-lg" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {configs.isError && (
        <Alert variant="error" title="No se pudo cargar la configuración de facturación">
          Revisá la conexión e intentá nuevamente.
        </Alert>
      )}

      {!configs.isLoading && !configs.isError && (
        providers.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {providers.map((provider) => {
              const config = configs.data?.find((row) => row.provider === provider);
              return (
                <ProviderConfigCard
                  key={`${provider}-${configs.dataUpdatedAt}-${config?.isEnabled ?? false}`}
                  provider={provider}
                  config={config}
                />
              );
            })}
          </div>
        ) : (
          <Card className="p-6 text-center text-sm text-zinc-500">
            El país del tenant no tiene proveedores de facturación habilitados.
          </Card>
        )
      )}
    </section>
  );
};

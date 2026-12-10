import type { BillingProviderType } from '@/types/country';
import { useBillingConfigs, useSaveBillingConfig } from '@/hooks/useBillingConfig';
import type { BillingConfigData } from '@/services/billingConfig.api';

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

const Field = ({
  field,
  hasValue,
  defaultValue,
}: {
  field: CredentialField;
  hasValue: boolean;
  defaultValue?: string;
}) => {
  const shared = {
    name: field.key,
    placeholder: hasValue ? 'Dejar vacío para conservar' : field.placeholder,
    className: 'w-full rounded-lg border px-3 py-2 text-sm',
  };

  if (field.kind === 'select') {
    return (
      <select {...shared} defaultValue={defaultValue ?? ''}>
        <option value="" disabled>
          {hasValue ? 'Dejar vacío para conservar' : 'Seleccionar...'}
        </option>
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  if (field.kind === 'textarea') {
    return <textarea {...shared} rows={4} autoComplete="off" />;
  }

  return (
    <input
      {...shared}
      defaultValue={defaultValue}
      type={field.kind === 'password' ? 'password' : field.kind}
      autoComplete={field.kind === 'password' ? 'new-password' : 'off'}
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

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{PROVIDER_LABELS[provider]}</h3>
          <p className="mt-1 text-xs text-gray-500">
            {config?.isEnabled ? 'Habilitada' : config ? 'Deshabilitada' : 'Sin configurar'}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            name="isEnabled"
            defaultChecked={config?.isEnabled ?? false}
            className="h-4 w-4"
          />
          Habilitada
        </label>
      </div>

      <p className="mt-2 text-xs text-gray-500">{PROVIDER_HELP[provider]}</p>

      {config && Object.keys(config.credentialsMasked).length > 0 && (
        <dl className="mt-3 space-y-1 text-xs text-gray-500">
          {Object.entries(config.credentialsMasked).map(([key, value]) => (
            <div key={key} className="flex justify-between gap-3">
              <dt>{key}</dt>
              <dd className="font-mono">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {fields.length > 0 && (
        <div className="mt-4 grid gap-3">
          {fields.map((field) => (
            <label key={field.key} className="grid gap-1 text-sm">
              <span className="font-medium">{field.label}</span>
              <Field
                field={field}
                hasValue={hasStoredValue(field.key)}
                defaultValue={config?.settings?.[field.key]}
              />
              {field.help && <span className="text-xs text-gray-400">{field.help}</span>}
            </label>
          ))}
        </div>
      )}

      {save.isError && (
        <p className="mt-3 text-sm text-red-600">No se pudo guardar la configuración.</p>
      )}
      {save.isSuccess && <p className="mt-3 text-sm text-green-600">Configuración guardada.</p>}

      <button
        type="submit"
        disabled={save.isPending}
        className="mt-3 rounded-lg bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
      >
        {save.isPending ? 'Guardando...' : 'Guardar'}
      </button>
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
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">Facturación electrónica</h2>
        <p className="text-sm text-gray-500">
          Proveedores habilitados para el país del tenant.
        </p>
      </div>

      {configs.isLoading && <p className="text-sm text-gray-500">Cargando configuración...</p>}
      {configs.isError && (
        <p className="text-sm text-red-600">No se pudo cargar la configuración de facturación.</p>
      )}

      {!configs.isLoading && !configs.isError && (
        <div className="grid gap-3 lg:grid-cols-2">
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
          {providers.length === 0 && (
            <p className="text-sm text-gray-500">
              El país del tenant no tiene proveedores de facturación habilitados.
            </p>
          )}
        </div>
      )}
    </section>
  );
};

import type { PaymentGatewayType } from '@/types/country';
import { usePaymentConfigs, useSavePaymentConfig } from '@/hooks/usePaymentConfig';
import type { PaymentConfigData } from '@/services/paymentConfig.api';

type CredentialField = {
  key: string;
  label: string;
  placeholder?: string;
};

const GATEWAY_LABELS: Record<PaymentGatewayType, string> = {
  LIBELULA: 'Libélula',
  CUCU: 'CUCU',
  MERCADO_PAGO: 'MercadoPago',
};

const CREDENTIAL_FIELDS: Record<PaymentGatewayType, CredentialField[]> = {
  LIBELULA: [{ key: 'appkey', label: 'Appkey' }],
  CUCU: [{ key: 'appkey', label: 'Appkey' }],
  MERCADO_PAGO: [
    { key: 'accessToken', label: 'Access Token' },
    { key: 'publicKey', label: 'Public Key' },
    { key: 'webhookSecret', label: 'Webhook Secret' },
  ],
};

const GatewayConfigCard = ({
  gateway,
  config,
}: {
  gateway: PaymentGatewayType;
  config?: PaymentConfigData;
}) => {
  const save = useSavePaymentConfig();
  const fields = CREDENTIAL_FIELDS[gateway];

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const credentials = Object.fromEntries(
      fields
        .map((field) => [field.key, String(form.get(field.key) ?? '').trim()])
        .filter(([, value]) => value.length > 0)
    );

    save.mutate({
      gateway,
      credentials: Object.keys(credentials).length > 0 ? credentials : undefined,
      isActive: form.get('isActive') === 'on',
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{GATEWAY_LABELS[gateway]}</h3>
          <p className="mt-1 text-xs text-gray-500">
            {config
              ? config.isActive
                ? 'Configuración activa'
                : 'Configuración inactiva'
              : 'Sin configurar'}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={config?.isActive ?? false}
            className="h-4 w-4"
          />
          Activa
        </label>
      </div>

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

      <div className="mt-4 grid gap-3">
        {fields.map((field) => (
          <label key={field.key} className="grid gap-1 text-sm">
            <span className="font-medium">{field.label}</span>
            <input
              name={field.key}
              type="password"
              autoComplete="new-password"
              placeholder={config ? 'Dejar vacío para conservar' : field.placeholder}
              className="rounded-lg border px-3 py-2"
            />
          </label>
        ))}
      </div>

      <p className="mt-3 text-xs text-gray-500">
        Solo puede haber una pasarela activa por tenant.
      </p>

      {save.isError && (
        <p className="mt-2 text-sm text-red-600">No se pudo guardar la configuración.</p>
      )}
      {save.isSuccess && <p className="mt-2 text-sm text-green-600">Configuración guardada.</p>}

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

export const PaymentConfigSection = ({ gateways }: { gateways: PaymentGatewayType[] }) => {
  const configs = usePaymentConfigs();

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">Pagos</h2>
        <p className="text-sm text-gray-500">
          Credenciales de las pasarelas habilitadas para el país del tenant.
        </p>
      </div>

      {configs.isLoading && <p className="text-sm text-gray-500">Cargando configuración...</p>}
      {configs.isError && (
        <p className="text-sm text-red-600">No se pudo cargar la configuración de pagos.</p>
      )}

      {!configs.isLoading && !configs.isError && (
        <div className="grid gap-3 lg:grid-cols-2">
          {gateways.map((gateway) => {
            const config = configs.data?.find((row) => row.gateway === gateway);
            return (
              <GatewayConfigCard
                key={`${gateway}-${configs.dataUpdatedAt}-${config?.isActive ?? false}`}
                gateway={gateway}
                config={config}
              />
            );
          })}
          {gateways.length === 0 && (
            <p className="text-sm text-gray-500">
              El país del tenant no tiene pasarelas de pago habilitadas.
            </p>
          )}
        </div>
      )}
    </section>
  );
};

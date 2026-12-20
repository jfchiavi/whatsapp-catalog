import { CreditCard } from 'lucide-react';
import type { PaymentGatewayType } from '@/types/country';
import { usePaymentConfigs, useSavePaymentConfig } from '@/hooks/usePaymentConfig';
import type { PaymentConfigData } from '@/services/paymentConfig.api';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input } from '@/components/dashboard/ui/Field';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { SettingsSectionHeader } from './SettingsSectionHeader';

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
  const isActive = config?.isActive ?? false;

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

  const maskedEntries = config ? Object.entries(config.credentialsMasked) : [];

  return (
    <form onSubmit={handleSubmit} className="h-full">
      <Card className="flex h-full flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600">
              <CreditCard size={17} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-zinc-950">{GATEWAY_LABELS[gateway]}</h3>
              <div className="mt-1">
                <Badge variant={config ? (isActive ? 'success' : 'neutral') : 'warning'}>
                  {config ? (isActive ? 'Activa' : 'Inactiva') : 'Sin configurar'}
                </Badge>
              </div>
            </div>
          </div>
          <label className="inline-flex shrink-0 items-center gap-2 text-xs font-medium text-zinc-600">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={isActive}
              className="size-4 rounded border-zinc-300 accent-zinc-900"
            />
            Activa
          </label>
        </div>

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

        <div className="mt-4 grid flex-1 gap-3">
          {fields.map((field) => (
            <FormField
              key={field.key}
              label={field.label}
              htmlFor={`payment-${gateway}-${field.key}`}
              hint={config ? 'Dejar vacío para conservar el valor actual.' : undefined}
            >
              <Input
                id={`payment-${gateway}-${field.key}`}
                name={field.key}
                type="password"
                autoComplete="new-password"
                placeholder={config ? 'Dejar vacío para conservar' : field.placeholder}
              />
            </FormField>
          ))}
        </div>

        <p className="mt-3 text-xs text-zinc-500">
          Solo puede haber una pasarela activa por tenant.
        </p>

        {save.isError && (
          <Alert variant="error" className="mt-3">
            No se pudo guardar la configuración.
          </Alert>
        )}
        {save.isSuccess && (
          <Alert variant="success" className="mt-3">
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

export const PaymentConfigSection = ({ gateways }: { gateways: PaymentGatewayType[] }) => {
  const configs = usePaymentConfigs();

  return (
    <section className="space-y-4">
      <SettingsSectionHeader
        icon={CreditCard}
        title="Pagos"
        description="Credenciales de las pasarelas habilitadas para el país del tenant."
        meta={
          <Badge variant="neutral">
            {gateways.length} pasarela{gateways.length === 1 ? '' : 's'}
          </Badge>
        }
      />

      {configs.isLoading && (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: Math.max(gateways.length, 1) }).map((_, index) => (
            <Card key={index} className="space-y-4 p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-lg" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-4 w-16 rounded-full" />
                </div>
              </div>
              <Skeleton className="h-10 w-full rounded-lg" />
              <div className="flex justify-end">
                <Skeleton className="h-8 w-20 rounded-lg" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {configs.isError && (
        <Alert variant="error" title="No se pudo cargar la configuración de pagos">
          Revisá la conexión e intentá nuevamente.
        </Alert>
      )}

      {!configs.isLoading && !configs.isError && (
        gateways.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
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
          </div>
        ) : (
          <Card className="p-6 text-center text-sm text-zinc-500">
            El país del tenant no tiene pasarelas de pago habilitadas.
          </Card>
        )
      )}
    </section>
  );
};

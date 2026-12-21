import { useState } from 'react';
import { CheckCircle2, Cloud, HardDrive, RefreshCw, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { SettingsSectionHeader } from '@/features/settings/SettingsSectionHeader';
import {
  useStorageConfig,
  useUpdateStorageConfig,
} from '@/hooks/useStorageConfig';
import {
  STORAGE_DRIVER_LABELS,
  STORAGE_SOURCE_LABELS,
  type StorageConfigData,
  type StorageDriver,
} from '@/services/storageConfig.api';
import { describeOperationError } from '@/utils/operationErrors';
import { cn } from '@/utils/cn';

function DriverOption({
  icon: Icon,
  title,
  description,
  active,
  available,
  loading,
  disabled,
  onSelect,
  footnote,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  active: boolean;
  available: boolean;
  loading?: boolean;
  disabled?: boolean;
  onSelect: () => void;
  footnote: string;
}) {
  return (
    <div
      className={cn(
        'flex h-full flex-col rounded-xl border p-4 transition',
        active
          ? 'border-zinc-900 bg-zinc-50/70 ring-1 ring-zinc-900/5'
          : 'border-zinc-200 bg-white'
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg border',
            active
              ? 'border-zinc-900 bg-zinc-900 text-white'
              : 'border-zinc-200 bg-zinc-50 text-zinc-600'
          )}
        >
          <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-zinc-950">{title}</h3>
            {active && <Badge variant="success">Activo</Badge>}
            {!active && !available && <Badge variant="warning">Sin configurar</Badge>}
          </div>
          <p className="mt-1 text-xs leading-5 text-zinc-500">{description}</p>
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
        <span className="text-[11px] leading-4 text-zinc-500">{footnote}</span>
        {active ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
            En uso
          </span>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSelect}
            loading={loading}
            disabled={disabled || !available}
          >
            {available ? 'Usar este proveedor' : 'No disponible'}
          </Button>
        )}
      </div>
    </div>
  );
}

function StorageConfigSummary({ data }: { data: StorageConfigData }) {
  const s3Rows = [
    { label: 'Endpoint', value: data.s3.endpoint },
    { label: 'Bucket', value: data.s3.bucket },
    { label: 'URL pública', value: data.s3.publicUrl },
    { label: 'Región', value: data.s3.region },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-zinc-200 p-4">
        <h3 className="text-xs font-semibold text-zinc-800">Configuración efectiva</h3>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-xs">
          <dt className="text-zinc-500">Driver efectivo</dt>
          <dd>
            <Badge variant={data.driver === 'cdn' ? 'purple' : 'info'}>
              {STORAGE_DRIVER_LABELS[data.driver]}
            </Badge>
          </dd>
          <dt className="text-zinc-500">Fuente</dt>
          <dd className="text-zinc-700">{STORAGE_SOURCE_LABELS[data.source]}</dd>
          <dt className="text-zinc-500">Driver de entorno</dt>
          <dd className="flex flex-wrap items-center gap-1.5 text-zinc-700">
            <span className="font-mono">{data.envDriver}</span>
            {!data.envDriverValid && <Badge variant="warning">Valor inválido</Badge>}
          </dd>
          <dt className="text-zinc-500">Override del panel</dt>
          <dd className="text-zinc-700">
            {data.databaseDriver ? STORAGE_DRIVER_LABELS[data.databaseDriver] : 'Sin override'}
          </dd>
          <dt className="text-zinc-500">URL pública local</dt>
          <dd className="break-all font-mono text-[11px] text-zinc-600">
            {data.local.appPublicUrl || 'Rutas relativas /uploads/...'}
          </dd>
        </dl>
      </div>

      <div className="rounded-xl border border-zinc-200 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-zinc-800">Credenciales S3 / CDN</h3>
          <Badge variant={data.s3.configured ? 'success' : 'warning'}>
            {data.s3.configured ? 'Configurado' : 'Sin configurar'}
          </Badge>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
          {s3Rows.map((row) => (
            <div key={row.label} className="contents">
              <dt className="text-zinc-500">{row.label}</dt>
              <dd className="min-w-0 break-all font-mono text-[11px] text-zinc-700">
                {row.value || '—'}
              </dd>
            </div>
          ))}
          <dt className="text-zinc-500">Path style</dt>
          <dd className="text-zinc-700">{data.s3.forcePathStyle ? 'Sí' : 'No'}</dd>
        </dl>
        {!data.s3.configured && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-800">
            <span className="font-medium">Variables faltantes:</span>{' '}
            <span className="font-mono">{data.s3.missing.join(', ')}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function StorageSettingsCard() {
  const toast = useToast();
  const configQuery = useStorageConfig();
  const updateConfig = useUpdateStorageConfig();
  const [pendingDriver, setPendingDriver] = useState<StorageDriver | null>(null);

  if (configQuery.isLoading) {
    return (
      <Card className="p-5">
        <div className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-52" />
            <Skeleton className="h-3 w-72" />
          </div>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
        </div>
      </Card>
    );
  }

  if (configQuery.isError || !configQuery.data) {
    return (
      <Alert
        variant="error"
        title="No se pudo cargar la configuración de almacenamiento"
        action={
          <Button variant="outline" size="sm" onClick={() => void configQuery.refetch()}>
            <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
            Reintentar
          </Button>
        }
      >
        Revisá la conexión con el backend e intentá nuevamente.
      </Alert>
    );
  }

  const data = configQuery.data;
  const activeLabel = STORAGE_DRIVER_LABELS[data.driver];
  const cdnAvailable = data.available.cdn;

  const confirmChange = () => {
    if (!pendingDriver) return;
    const target = pendingDriver;
    updateConfig.mutate(target, {
      onSuccess: () => {
        toast.success(
          'Proveedor actualizado',
          `Las nuevas subidas usarán ${STORAGE_DRIVER_LABELS[target]}.`
        );
        setPendingDriver(null);
      },
      onError: (error) => {
        toast.error(
          'No se pudo cambiar el proveedor',
          describeOperationError(error, 'Revisá la configuración e intentá nuevamente.')
        );
        setPendingDriver(null);
      },
    });
  };

  return (
    <>
      <Card className="overflow-hidden">
        <div className="border-b border-zinc-100 px-5 py-4">
          <SettingsSectionHeader
            icon={HardDrive}
            title="Almacenamiento de imágenes"
            description="Definí si las nuevas imágenes se guardan en el volumen local o en un CDN externo compatible con S3."
            meta={
              <Badge variant={data.driver === 'cdn' ? 'purple' : 'info'}>
                {activeLabel}
              </Badge>
            }
          />
        </div>

        <div className="space-y-5 p-5">
          {!data.configured && (
            <Alert variant="warning" title="El proveedor activo no está configurado">
              Faltan variables de entorno para {activeLabel.toLowerCase()}. Las nuevas subidas van a
              fallar hasta completar la configuración.
            </Alert>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <DriverOption
              icon={HardDrive}
              title="Servidor local"
              description="Guarda los archivos optimizados en el volumen persistente de la aplicación. Ideal para una única instancia o VPS."
              active={data.driver === 'local'}
              available={data.available.local}
              onSelect={() => setPendingDriver('local')}
              loading={updateConfig.isPending && pendingDriver === 'local'}
              disabled={updateConfig.isPending}
              footnote="Volumen persistente /uploads"
            />
            <DriverOption
              icon={Cloud}
              title="CDN externo"
              description="Sube las imágenes a Cloudflare R2, AWS S3 o MinIO y las sirve desde la URL pública del CDN."
              active={data.driver === 'cdn'}
              available={cdnAvailable}
              onSelect={() => setPendingDriver('cdn')}
              loading={updateConfig.isPending && pendingDriver === 'cdn'}
              disabled={updateConfig.isPending}
              footnote={
                cdnAvailable
                  ? 'S3 / R2 / MinIO configurado'
                  : 'Completá las variables S3 para habilitarlo'
              }
            />
          </div>

          <StorageConfigSummary data={data} />

          {updateConfig.isError && (
            <Alert variant="error" title="No se pudo guardar el proveedor">
              {describeOperationError(updateConfig.error, 'Intentá nuevamente.')}
            </Alert>
          )}

          <Alert variant="info" title="Sin reinicios ni migraciones">
            El cambio aplica solo a las nuevas subidas y se guarda en la base de datos. Las
            imágenes existentes conservan su URL actual.
          </Alert>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDriver)}
        onClose={() => {
          if (!updateConfig.isPending) setPendingDriver(null);
        }}
        onConfirm={confirmChange}
        title="Cambiar proveedor de almacenamiento"
        description={
          pendingDriver === 'cdn'
            ? 'Las nuevas imágenes se subirán al CDN externo. Las imágenes existentes seguirán disponibles desde su URL actual.'
            : 'Las nuevas imágenes se guardarán en el servidor local con volumen persistente. Las imágenes existentes seguirán disponibles desde su URL actual.'
        }
        confirmLabel={
          pendingDriver === 'cdn' ? 'Activar CDN externo' : 'Usar servidor local'
        }
        cancelLabel="Cancelar"
        variant="primary"
        loading={updateConfig.isPending}
      />
    </>
  );
}


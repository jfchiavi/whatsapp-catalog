import { HardDrive, RefreshCw } from 'lucide-react';
import { Card } from '@/components/dashboard/ui/Card';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Button } from '@/components/dashboard/ui/Button';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { SettingsSectionHeader } from './SettingsSectionHeader';
import { STORAGE_DRIVER_LABELS } from '@/services/storageConfig.api';
import { useTenantStorageStatus } from '@/hooks/useStorageConfig';

export function StorageStatusCard() {
  const statusQuery = useTenantStorageStatus();

  if (statusQuery.isLoading) {
    return (
      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-64" />
          </div>
        </div>
        <Skeleton className="h-14 w-full rounded-lg" />
      </Card>
    );
  }

  if (statusQuery.isError || !statusQuery.data) {
    return (
      <Alert
        variant="error"
        title="No se pudo consultar el almacenamiento de imágenes"
        action={
          <Button variant="outline" size="sm" onClick={() => void statusQuery.refetch()}>
            <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
            Reintentar
          </Button>
        }
      >
        El proveedor lo administra la plataforma. Revisá la conexión e intentá nuevamente.
      </Alert>
    );
  }

  const { driver } = statusQuery.data;
  const label = STORAGE_DRIVER_LABELS[driver];

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-zinc-100 px-5 py-4">
        <SettingsSectionHeader
          icon={HardDrive}
          title="Almacenamiento de imágenes"
          description="Estado del proveedor configurado por la plataforma para las imágenes de tu tienda."
          meta={
            <Badge variant={driver === 'cdn' ? 'purple' : 'info'}>{label}</Badge>
          }
        />
      </div>
      <div className="space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-100 bg-zinc-50 px-4 py-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              Proveedor activo
            </p>
            <p className="mt-0.5 text-sm font-semibold text-zinc-950">{label}</p>
          </div>
          <Badge variant={driver === 'cdn' ? 'purple' : 'info'}>{label}</Badge>
        </div>
        <p className="text-xs leading-5 text-zinc-500">
          Las nuevas imágenes de productos, marca y portada se guardan en{' '}
          {label.toLowerCase()}. Los archivos existentes conservan su URL actual. Este ajuste es
          global y lo administra la plataforma.
        </p>
      </div>
    </Card>
  );
}

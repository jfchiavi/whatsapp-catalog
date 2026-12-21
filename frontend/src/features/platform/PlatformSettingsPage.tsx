import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { StorageSettingsCard } from './StorageSettingsCard';

export default function PlatformSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Configuración del sistema"
        description="Ajustes globales de la plataforma que afectan a todos los tenants."
      />
      <StorageSettingsCard />
    </div>
  );
}

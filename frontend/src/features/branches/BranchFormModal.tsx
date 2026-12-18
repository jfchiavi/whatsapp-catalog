import { useState } from 'react';
import { useCreateBranch, useUpdateBranch } from '@/hooks/useBranches';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input, Select, Textarea } from '@/components/dashboard/ui/Field';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { describeOperationError } from '@/utils/operationErrors';
import type { Branch, BranchType } from '@/types/stock';

interface BranchFormModalProps {
  branch?: Branch | null;
  onClose: () => void;
}

export function BranchFormModal({ branch, onClose }: BranchFormModalProps) {
  const isEditing = Boolean(branch);
  const toast = useToast();
  const createBranch = useCreateBranch();
  const updateBranch = useUpdateBranch();

  const [name, setName] = useState(branch?.name ?? '');
  const [type, setType] = useState<BranchType>(branch?.type ?? 'physical');
  const [address, setAddress] = useState(branch?.address ?? '');
  const [hours, setHours] = useState(branch?.hours ?? '');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isSaving = createBranch.isPending || updateBranch.isPending;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || isSaving) return;
    setSubmitError(null);

    const payload = {
      name: name.trim(),
      type,
      address: address.trim(),
      hours: hours.trim(),
    };

    try {
      if (branch) {
        await updateBranch.mutateAsync({ id: branch.id, data: payload });
        toast.success('Sucursal actualizada', `Los datos de ${payload.name} quedaron guardados.`);
      } else {
        await createBranch.mutateAsync(payload);
        toast.success('Sucursal creada', `${payload.name} ya está disponible para operar.`);
      }
      onClose();
    } catch (error) {
      const message = describeOperationError(error, 'No se pudo guardar la sucursal.');
      setSubmitError(message);
      toast.error('No se pudo guardar la sucursal', message);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      title={isEditing ? 'Editar sucursal' : 'Nueva sucursal'}
      description="Las sucursales definen dónde se vende y se mueve el stock."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="branch-form"
            loading={isSaving}
            disabled={!name.trim() || isSaving}
          >
            {isEditing ? 'Guardar cambios' : 'Crear sucursal'}
          </Button>
        </>
      }
    >
      <form id="branch-form" onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <Alert variant="error" title="No se pudo guardar la sucursal">
            {submitError}
          </Alert>
        )}

        <FormField label="Nombre" htmlFor="branch-name" required>
          <Input
            id="branch-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            data-autofocus
            disabled={isSaving}
            required
          />
        </FormField>

        <FormField
          label="Tipo"
          htmlFor="branch-type"
          required
          hint="Física para atención presencial; virtual para ventas online o sin local."
        >
          <Select
            id="branch-type"
            value={type}
            onChange={(event) => setType(event.target.value as BranchType)}
            disabled={isSaving}
          >
            <option value="physical">Física</option>
            <option value="virtual">Virtual</option>
          </Select>
        </FormField>

        <FormField label="Dirección" htmlFor="branch-address" hint="Opcional">
          <Input
            id="branch-address"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            disabled={isSaving}
          />
        </FormField>

        <FormField label="Horario de atención" htmlFor="branch-hours" hint="Opcional">
          <Textarea
            id="branch-hours"
            value={hours}
            onChange={(event) => setHours(event.target.value)}
            rows={2}
            disabled={isSaving}
          />
        </FormField>
      </form>
    </Dialog>
  );
}

import { useState } from 'react';
import { useCreateUser } from '../../hooks/useUsers';
import { useBranches } from '../../hooks/useBranches';
import type { UserRole } from '@/types/auth';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input, Select } from '@/components/dashboard/ui/Field';

interface Props {
  onClose: () => void;
}

const ROLES: UserRole[] = ['ADMIN', 'BRANCH_MANAGER', 'SELLER'];

export const CreateUserModal = ({ onClose }: Props) => {
  const createUser = useCreateUser();
  const { data: branches } = useBranches();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('SELLER');
  const [branchId, setBranchId] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    createUser.mutate(
      {
        name,
        email,
        password,
        role,
        branchId: branchId || undefined,
      },
      { onSuccess: onClose }
    );
  };

  return (
    <Dialog
      onClose={onClose}
      title="Crear usuario"
      description="El usuario accederá con el email y la contraseña definidos acá."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="create-user-form" loading={createUser.isPending}>
            {createUser.isPending ? 'Creando...' : 'Crear usuario'}
          </Button>
        </>
      }
    >
      <form id="create-user-form" onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Nombre" htmlFor="create-user-name" required>
          <Input
            id="create-user-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            data-autofocus
            required
          />
        </FormField>

        <FormField label="Email" htmlFor="create-user-email" required>
          <Input
            id="create-user-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </FormField>

        <FormField
          label="Contraseña"
          htmlFor="create-user-password"
          required
          hint="Mínimo 6 caracteres."
        >
          <Input
            id="create-user-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={6}
            required
          />
        </FormField>

        <FormField label="Rol" htmlFor="create-user-role" required>
          <Select
            id="create-user-role"
            value={role}
            onChange={(event) => setRole(event.target.value as UserRole)}
          >
            {ROLES.map((roleOption) => (
              <option key={roleOption} value={roleOption}>
                {roleOption}
              </option>
            ))}
          </Select>
        </FormField>

        {(role === 'BRANCH_MANAGER' || role === 'SELLER') && (
          <FormField label="Sucursal" htmlFor="create-user-branch">
            <Select
              id="create-user-branch"
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
            >
              <option value="">Sin sucursal</option>
              {branches?.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </FormField>
        )}

        {createUser.isError && (
          <Alert variant="error">
            No se pudo crear el usuario. Verificá los datos e intentá nuevamente.
          </Alert>
        )}
      </form>
    </Dialog>
  );
};

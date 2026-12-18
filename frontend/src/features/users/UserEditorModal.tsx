import { useState } from 'react';
import { useCreateUser, useUpdateUser } from '@/hooks/useUsers';
import { useBranches } from '@/hooks/useBranches';
import type { UserRole } from '@/types/auth';
import type { UserData } from '@/services/users.api';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input, Select } from '@/components/dashboard/ui/Field';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { describeOperationError } from '@/utils/operationErrors';

const ROLES: UserRole[] = ['ADMIN', 'BRANCH_MANAGER', 'SELLER'];

interface UserEditorModalProps {
  user?: UserData | null;
  onClose: () => void;
}

export function UserEditorModal({ user, onClose }: UserEditorModalProps) {
  const isEditing = Boolean(user);
  const toast = useToast();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const branchesQuery = useBranches();
  const branches = branchesQuery.data ?? [];

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>(user?.role ?? 'SELLER');
  const [branchId, setBranchId] = useState(user?.branchId ?? '');
  const [active, setActive] = useState(user?.active ?? true);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isSaving = createUser.isPending || updateUser.isPending;
  const requiresBranch = role === 'SELLER' || role === 'BRANCH_MANAGER';
  const passwordInvalid =
    !isEditing && password.length < 6
      ? true
      : password.length > 0 && password.length < 6;
  const branchExists = branches.some((branch) => branch.id === branchId);
  const formValid =
    name.trim().length >= 2 &&
    email.trim().length > 0 &&
    !passwordInvalid &&
    (!requiresBranch || Boolean(branchId));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formValid || isSaving) return;
    setSubmitError(null);

    try {
      if (user) {
        await updateUser.mutateAsync({
          id: user.id,
          data: {
            name: name.trim(),
            email: email.trim(),
            role,
            branchId: branchId || null,
            active,
            ...(password ? { password } : {}),
          },
        });
        toast.success('Usuario actualizado', `Los datos de ${name.trim()} quedaron guardados.`);
      } else {
        await createUser.mutateAsync({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          branchId: branchId || undefined,
          active,
        });
        toast.success('Usuario creado', `${name.trim()} ya puede iniciar sesión.`);
      }
      onClose();
    } catch (error) {
      const message = describeOperationError(error, 'No se pudo guardar el usuario.');
      setSubmitError(message);
      toast.error('No se pudo guardar el usuario', message);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      title={isEditing ? 'Editar usuario' : 'Crear usuario'}
      description={
        isEditing
          ? 'Actualizá datos, rol, sucursal, estado o contraseña.'
          : 'Definí cómo accederá el usuario y qué sucursal operará.'
      }
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="user-editor-form"
            loading={isSaving}
            disabled={!formValid || isSaving}
          >
            {isEditing ? 'Guardar cambios' : 'Crear usuario'}
          </Button>
        </>
      }
    >
      <form id="user-editor-form" onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <Alert variant="error" title="No se pudo guardar el usuario">
            {submitError}
          </Alert>
        )}

        <FormField label="Nombre" htmlFor="user-editor-name" required>
          <Input
            id="user-editor-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            data-autofocus
            disabled={isSaving}
            required
          />
        </FormField>

        <FormField label="Email" htmlFor="user-editor-email" required>
          <Input
            id="user-editor-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={isSaving}
            required
          />
        </FormField>

        <FormField
          label="Contraseña"
          htmlFor="user-editor-password"
          required={!isEditing}
          error={
            passwordInvalid
              ? 'La contraseña debe tener al menos 6 caracteres.'
              : undefined
          }
          hint={
            isEditing
              ? 'Dejala vacía para conservar la contraseña actual.'
              : 'Mínimo 6 caracteres.'
          }
        >
          <Input
            id="user-editor-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={6}
            disabled={isSaving}
            required={!isEditing}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Rol" htmlFor="user-editor-role" required>
            <Select
              id="user-editor-role"
              value={role}
              onChange={(event) => setRole(event.target.value as UserRole)}
              disabled={isSaving}
            >
              {ROLES.map((roleOption) => (
                <option key={roleOption} value={roleOption}>
                  {roleOption === 'ADMIN'
                    ? 'Administrador'
                    : roleOption === 'BRANCH_MANAGER'
                      ? 'Encargado de sucursal'
                      : 'Vendedor'}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="Sucursal"
            htmlFor="user-editor-branch"
            required={requiresBranch}
            hint={
              requiresBranch
                ? 'Obligatoria para vender y operar stock.'
                : 'Opcional para administradores.'
            }
          >
            <Select
              id="user-editor-branch"
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
              disabled={isSaving || branchesQuery.isLoading}
              required={requiresBranch}
            >
              <option value="">
                {requiresBranch ? 'Seleccionar sucursal' : 'Sin sucursal (todas)'}
              </option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
              {branchId &&
                !branchExists &&
                user?.branch?.id === branchId && (
                  <option value={branchId}>{user.branch.name}</option>
                )}
            </Select>
          </FormField>
        </div>

        {branchesQuery.isError && (
          <Alert variant="warning">
            No se pudieron cargar las sucursales. No se puede guardar un vendedor o encargado sin
            sucursal activa.
          </Alert>
        )}

        <label className="flex items-center gap-2.5 text-sm text-zinc-700">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
            disabled={isSaving}
            className="size-4 rounded border-zinc-300 accent-zinc-900"
          />
          Usuario activo (puede iniciar sesión)
        </label>
      </form>
    </Dialog>
  );
}

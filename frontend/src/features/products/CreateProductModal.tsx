import { useState } from 'react';
import type { CreateProductInput } from '@/types/product';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { FormField, Input } from '@/components/dashboard/ui/Field';
import { ImageUploader } from '@/components/dashboard/ui/ImageUploader';

export function CreateProductModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (data: CreateProductInput) => void;
}) {
  const [form, setForm] = useState<CreateProductInput>({
    name: '',
    imageUrl: '',
    batch: '',
    active: true,
  });

  const handleSubmit = () => {
    onSubmit({
      ...form,
      imageUrl: form.imageUrl || null,
      batch: form.batch || undefined,
    });
  };

  return (
    <Dialog
      onClose={onClose}
      title="Nuevo producto"
      description="Creá el producto base; después podés agregarle variantes y stock."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="create-product-form" disabled={!form.name.trim()}>
            Crear producto
          </Button>
        </>
      }
    >
      <form
        id="create-product-form"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
        className="space-y-4"
      >
        <FormField label="Nombre" htmlFor="create-product-name" required>
          <Input
            id="create-product-name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            data-autofocus
            required
          />
        </FormField>

        <FormField label="Imagen del producto" htmlFor="create-product-image" hint="Opcional">
          <ImageUploader
            id="create-product-image"
            value={form.imageUrl ?? null}
            onChange={(value) => setForm({ ...form, imageUrl: value })}
            folder="products"
            aspect="video"
          />
        </FormField>

        <FormField label="Lote" htmlFor="create-product-batch" hint="Opcional">
          <Input
            id="create-product-batch"
            value={form.batch ?? ''}
            onChange={(event) => setForm({ ...form, batch: event.target.value || undefined })}
          />
        </FormField>

        <label className="flex items-center gap-2.5 text-sm text-zinc-700">
          <input
            type="checkbox"
            checked={form.active ?? true}
            onChange={(event) => setForm({ ...form, active: event.target.checked })}
            className="size-4 rounded border-zinc-300 accent-zinc-900"
          />
          Producto activo
        </label>
      </form>
    </Dialog>
  );
}

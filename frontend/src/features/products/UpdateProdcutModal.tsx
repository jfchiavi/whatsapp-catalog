import { useState } from 'react';
import type { Product, UpdateProductInput } from '@/types/product';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { FormField, Input } from '@/components/dashboard/ui/Field';
import { ImageUploader } from '@/components/dashboard/ui/ImageUploader';

export function UpdateProductModal({
  product,
  onClose,
  onSubmit,
}: {
  product: Product;
  onClose: () => void;
  onSubmit: (data: UpdateProductInput) => void;
}) {
  const [form, setForm] = useState<UpdateProductInput>(() => ({
    name: product.name,
    imageUrl: product.imageUrl ?? '',
    batch: product.batch ?? '',
    active: product.active,
  }));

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
      title="Editar producto"
      description={product.name}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="update-product-form" disabled={!form.name?.trim()}>
            Guardar cambios
          </Button>
        </>
      }
    >
      <form
        id="update-product-form"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
        className="space-y-4"
      >
        <FormField label="Nombre" htmlFor="update-product-name" required>
          <Input
            id="update-product-name"
            value={form.name ?? ''}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            data-autofocus
            required
          />
        </FormField>

        <FormField label="Imagen del producto" htmlFor="update-product-image" hint="Opcional">
          <ImageUploader
            id="update-product-image"
            value={form.imageUrl ?? null}
            onChange={(value) => setForm({ ...form, imageUrl: value })}
            folder="products"
            aspect="video"
          />
        </FormField>

        <FormField label="Lote" htmlFor="update-product-batch" hint="Opcional">
          <Input
            id="update-product-batch"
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

import { useState } from 'react';
import type { DiscountData, DiscountType } from '@/services/discounts.api';
import { useCreateDiscount, useUpdateDiscount } from '@/hooks/useDiscounts';
import { useProducts } from '@/hooks/useProducts';
import { useVariantsByProduct } from '@/hooks/useVariants';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input, Select } from '@/components/dashboard/ui/Field';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { describeOperationError } from '@/utils/operationErrors';

const toDateInput = (date: Date) => date.toISOString().slice(0, 10);
const DEFAULT_START_DATE = toDateInput(new Date());
const DEFAULT_END_DATE = toDateInput(new Date(Date.now() + 30 * 86_400_000));

interface DiscountEditorModalProps {
  discount?: DiscountData | null;
  onClose: () => void;
}

export function DiscountEditorModal({ discount, onClose }: DiscountEditorModalProps) {
  const isEditing = Boolean(discount);
  const toast = useToast();
  const createDiscount = useCreateDiscount();
  const updateDiscount = useUpdateDiscount();
  const productsQuery = useProducts();

  const [name, setName] = useState(discount?.name ?? '');
  const [type, setType] = useState<DiscountType>(discount?.type ?? 'PERCENTAGE');
  const [value, setValue] = useState(discount ? String(discount.value) : '10');
  const [productId, setProductId] = useState(discount?.productId ?? '');
  const [variantId, setVariantId] = useState(discount?.variantId ?? '');
  const [startDate, setStartDate] = useState(
    discount ? toDateInput(new Date(discount.startDate)) : DEFAULT_START_DATE
  );
  const [endDate, setEndDate] = useState(
    discount ? toDateInput(new Date(discount.endDate)) : DEFAULT_END_DATE
  );
  const [active, setActive] = useState(discount?.active ?? true);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const variantsQuery = useVariantsByProduct(productId);
  const products = productsQuery.data ?? [];
  const variants = variantsQuery.data ?? [];
  const isSaving = createDiscount.isPending || updateDiscount.isPending;

  const numericValue = Number(value);
  const valueError =
    value.trim() === '' || !Number.isFinite(numericValue) || numericValue <= 0
      ? 'Ingresá un valor mayor a cero.'
      : type === 'PERCENTAGE' && numericValue > 100
        ? 'El porcentaje no puede superar 100%.'
        : undefined;
  const dateError =
    startDate && endDate && endDate <= startDate
      ? 'La fecha de fin debe ser posterior a la fecha de inicio.'
      : undefined;
  const formValid = name.trim().length >= 2 && !valueError && !dateError;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formValid || isSaving) return;
    setSubmitError(null);

    const payload = {
      name: name.trim(),
      type,
      value: numericValue,
      productId: productId || null,
      variantId: variantId || null,
      active,
      startDate: new Date(`${startDate}T00:00:00.000Z`).toISOString(),
      endDate: new Date(`${endDate}T00:00:00.000Z`).toISOString(),
    };

    try {
      if (discount) {
        await updateDiscount.mutateAsync({ id: discount.id, data: payload });
        toast.success('Descuento actualizado', `${payload.name} quedó guardado.`);
      } else {
        await createDiscount.mutateAsync(payload);
        toast.success('Descuento creado', `${payload.name} está listo para aplicarse.`);
      }
      onClose();
    } catch (error) {
      const message = describeOperationError(error, 'No se pudo guardar el descuento.');
      setSubmitError(message);
      toast.error('No se pudo guardar el descuento', message);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      title={isEditing ? 'Editar descuento' : 'Crear descuento'}
      description="Definí el valor, el alcance del catálogo y la vigencia."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="discount-editor-form"
            loading={isSaving}
            disabled={!formValid || isSaving}
          >
            {isEditing ? 'Guardar cambios' : 'Crear descuento'}
          </Button>
        </>
      }
    >
      <form id="discount-editor-form" onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <Alert variant="error" title="No se pudo guardar el descuento">
            {submitError}
          </Alert>
        )}

        <FormField label="Nombre" htmlFor="discount-editor-name" required>
          <Input
            id="discount-editor-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            data-autofocus
            disabled={isSaving}
            required
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Tipo" htmlFor="discount-editor-type" required>
            <Select
              id="discount-editor-type"
              value={type}
              onChange={(event) => setType(event.target.value as DiscountType)}
              disabled={isSaving}
            >
              <option value="PERCENTAGE">Porcentaje</option>
              <option value="FIXED">Monto fijo</option>
            </Select>
          </FormField>

          <FormField
            label={`Valor ${type === 'PERCENTAGE' ? '(%)' : '(monto)'}`}
            htmlFor="discount-editor-value"
            required
            error={valueError}
          >
            <Input
              id="discount-editor-value"
              type="number"
              min="0.01"
              max={type === 'PERCENTAGE' ? 100 : undefined}
              step="0.01"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              disabled={isSaving}
              required
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Producto" htmlFor="discount-editor-product" hint="Opcional">
            <Select
              id="discount-editor-product"
              value={productId}
              onChange={(event) => {
                setProductId(event.target.value);
                setVariantId('');
              }}
              disabled={isSaving}
            >
              <option value="">Todo el catálogo</option>
              {[...products]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
            </Select>
          </FormField>

          <FormField label="Variante" htmlFor="discount-editor-variant" hint="Opcional">
            <Select
              id="discount-editor-variant"
              value={variantId}
              onChange={(event) => setVariantId(event.target.value)}
              disabled={!productId || variantsQuery.isLoading || isSaving}
            >
              <option value="">Todas las variantes</option>
              {variants.map((variant) => (
                <option key={variant.id} value={variant.id}>
                  {variant.sku}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Inicio" htmlFor="discount-editor-start" required>
            <Input
              id="discount-editor-start"
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => setStartDate(event.target.value)}
              disabled={isSaving}
              required
            />
          </FormField>

          <FormField
            label="Fin"
            htmlFor="discount-editor-end"
            required
            error={dateError}
          >
            <Input
              id="discount-editor-end"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => setEndDate(event.target.value)}
              disabled={isSaving}
              required
            />
          </FormField>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-zinc-700">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
            disabled={isSaving}
            className="size-4 rounded border-zinc-300 accent-zinc-900"
          />
          Descuento activo
        </label>
      </form>
    </Dialog>
  );
}

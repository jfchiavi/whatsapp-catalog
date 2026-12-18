import { useState } from 'react';
import type { DiscountPayload, DiscountType } from '@/services/discounts.api';
import { useProducts } from '@/hooks/useProducts';
import { useVariantsByProduct } from '@/hooks/useVariants';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { FormField, Input, Select } from '@/components/dashboard/ui/Field';

const toDateInput = (date: Date) => date.toISOString().slice(0, 10);

const DEFAULT_START_DATE = toDateInput(new Date());
const DEFAULT_END_DATE = toDateInput(new Date(Date.now() + 30 * 86_400_000));

interface Props {
  onClose: () => void;
  onSubmit: (payload: DiscountPayload) => void;
  isSubmitting: boolean;
}

export const CreateDiscountModal = ({ onClose, onSubmit, isSubmitting }: Props) => {
  const { data: products } = useProducts();
  const [name, setName] = useState('');
  const [type, setType] = useState<DiscountType>('PERCENTAGE');
  const [value, setValue] = useState('10');
  const [productId, setProductId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [startDate, setStartDate] = useState(DEFAULT_START_DATE);
  const [endDate, setEndDate] = useState(DEFAULT_END_DATE);

  const { data: variants } = useVariantsByProduct(productId);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSubmit({
      name,
      type,
      value: Number(value),
      productId: productId || null,
      variantId: variantId || null,
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
    });
  };

  return (
    <Dialog
      onClose={onClose}
      title="Crear descuento"
      description="Definí el alcance y la vigencia del descuento."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="create-discount-form" loading={isSubmitting}>
            {isSubmitting ? 'Guardando...' : 'Crear descuento'}
          </Button>
        </>
      }
    >
      <form id="create-discount-form" onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Nombre" htmlFor="create-discount-name" required>
          <Input
            id="create-discount-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            data-autofocus
            required
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Tipo" htmlFor="create-discount-type" required>
            <Select
              id="create-discount-type"
              value={type}
              onChange={(event) => setType(event.target.value as DiscountType)}
            >
              <option value="PERCENTAGE">Porcentaje</option>
              <option value="FIXED">Monto fijo</option>
            </Select>
          </FormField>

          <FormField
            label={`Valor ${type === 'PERCENTAGE' ? '(%)' : '(monto)'}`}
            htmlFor="create-discount-value"
            required
          >
            <Input
              id="create-discount-value"
              type="number"
              min="0.01"
              max={type === 'PERCENTAGE' ? 100 : undefined}
              step="0.01"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              required
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Producto" htmlFor="create-discount-product" hint="Opcional">
            <Select
              id="create-discount-product"
              value={productId}
              onChange={(event) => {
                setProductId(event.target.value);
                setVariantId('');
              }}
            >
              <option value="">Todo el catálogo</option>
              {(products ?? []).map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Variante" htmlFor="create-discount-variant" hint="Opcional">
            <Select
              id="create-discount-variant"
              value={variantId}
              onChange={(event) => setVariantId(event.target.value)}
              disabled={!productId}
            >
              <option value="">Todas las variantes</option>
              {(variants ?? []).map((variant) => (
                <option key={variant.id} value={variant.id}>
                  {variant.sku}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Inicio" htmlFor="create-discount-start" required>
            <Input
              id="create-discount-start"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              required
            />
          </FormField>

          <FormField label="Fin" htmlFor="create-discount-end" required>
            <Input
              id="create-discount-end"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              required
            />
          </FormField>
        </div>
      </form>
    </Dialog>
  );
};

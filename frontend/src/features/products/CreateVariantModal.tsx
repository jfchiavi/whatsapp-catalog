import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CreateVariantInput } from '@/types/product';
import { withArcaVatRate } from '@/utils/taxMetadata';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { FormField, Input } from '@/components/dashboard/ui/Field';

export function CreateVariantModal({
  productName,
  onClose,
  onSubmit,
}: {
  productName: string;
  onClose: () => void;
  onSubmit: (data: CreateVariantInput) => void;
}) {
  const [form, setForm] = useState<CreateVariantInput>({
    sku: '',
    price: 0,
    cost: 0,
    codigoProductoSin: '',
    attributes: {},
  });

  const [vatRate, setVatRate] = useState('');
  const [attrKey, setAttrKey] = useState('');
  const [attrValue, setAttrValue] = useState('');

  const addAttribute = () => {
    if (!attrKey.trim()) return;
    setForm({
      ...form,
      attributes: { ...form.attributes, [attrKey.trim()]: attrValue },
    });
    setAttrKey('');
    setAttrValue('');
  };

  const removeAttribute = (key: string) => {
    const rest = { ...form.attributes };
    delete rest[key];
    setForm({ ...form, attributes: rest });
  };

  return (
    <Dialog
      onClose={onClose}
      title="Nueva variante"
      description={productName}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="create-variant-form"
            disabled={!form.sku.trim() || form.price <= 0}
          >
            Crear variante
          </Button>
        </>
      }
    >
      <form
        id="create-variant-form"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit({ ...form, taxMetadata: withArcaVatRate(undefined, vatRate) });
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="SKU" htmlFor="create-variant-sku" required>
            <Input
              id="create-variant-sku"
              value={form.sku}
              onChange={(event) => setForm({ ...form, sku: event.target.value })}
              data-autofocus
              required
            />
          </FormField>

          <FormField label="Precio" htmlFor="create-variant-price" required>
            <Input
              id="create-variant-price"
              type="number"
              min="0"
              step="0.01"
              value={form.price || ''}
              onChange={(event) => setForm({ ...form, price: Number(event.target.value) })}
              required
            />
          </FormField>

          <FormField label="Costo" htmlFor="create-variant-cost">
            <Input
              id="create-variant-cost"
              type="number"
              min="0"
              step="0.01"
              value={form.cost || ''}
              onChange={(event) => setForm({ ...form, cost: Number(event.target.value) })}
            />
          </FormField>

          <FormField
            label="IVA ARCA %"
            htmlFor="create-variant-vat"
            hint="Responsable inscripto, opcional (0–27)"
          >
            <Input
              id="create-variant-vat"
              type="number"
              step="0.5"
              min="0"
              max="27"
              value={vatRate}
              onChange={(event) => setVatRate(event.target.value)}
            />
          </FormField>
        </div>

        <FormField
          label="Código producto SIN"
          htmlFor="create-variant-sin"
          hint="FactElec, opcional"
        >
          <Input
            id="create-variant-sin"
            value={form.codigoProductoSin ?? ''}
            onChange={(event) =>
              setForm({ ...form, codigoProductoSin: event.target.value || null })
            }
          />
        </FormField>

        <fieldset className="space-y-2 rounded-lg border border-zinc-200 p-3">
          <legend className="px-1 text-sm font-medium text-zinc-700">Atributos</legend>

          {Object.entries(form.attributes ?? {}).map(([key, value]) => (
            <div key={key} className="flex items-center gap-2 rounded-md bg-zinc-50 px-2.5 py-1.5 text-sm">
              <span className="font-mono text-xs text-zinc-500">{key}:</span>
              <span className="min-w-0 flex-1 truncate">{String(value)}</span>
              <button
                type="button"
                onClick={() => removeAttribute(key)}
                aria-label={`Quitar atributo ${key}`}
                className="flex size-7 items-center justify-center rounded-md text-zinc-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ))}

          <div className="flex gap-2">
            <Input
              aria-label="Clave del atributo"
              placeholder="Clave"
              value={attrKey}
              onChange={(event) => setAttrKey(event.target.value)}
              className="flex-1"
            />
            <Input
              aria-label="Valor del atributo"
              placeholder="Valor"
              value={attrValue}
              onChange={(event) => setAttrValue(event.target.value)}
              className="flex-1"
            />
            <Button
              variant="outline"
              size="icon"
              onClick={addAttribute}
              aria-label="Agregar atributo"
              disabled={!attrKey.trim()}
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}

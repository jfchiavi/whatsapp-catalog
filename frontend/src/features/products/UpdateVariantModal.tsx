import { useState } from 'react';
import type { Variant, UpdateVariantInput } from '@/types/product';
import { readArcaVatRate, withArcaVatRate } from '@/utils/taxMetadata';

export function UpdateVariantModal({
  variant,
  onClose,
  onSubmit,
}: {
  variant: Variant;
  onClose: () => void;
  onSubmit: (data: UpdateVariantInput) => void;
}) {
  const [form, setForm] = useState<UpdateVariantInput>({
    sku: variant.sku,
    price: variant.price,
    cost: variant.cost,
    codigoProductoSin: variant.codigoProductoSin ?? '',
    attributes: variant.attributes ?? {},
  });

  const [vatRate, setVatRate] = useState(() => readArcaVatRate(variant.taxMetadata));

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
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl w-full max-w-md p-6 space-y-4">
        <h2 className="text-lg font-semibold">Editar variante</h2>

        <input
          placeholder="SKU"
          className="w-full border rounded p-2"
          value={form.sku ?? ''}
          onChange={(e) => setForm({ ...form, sku: e.target.value })}
        />

        <input
          type="number"
          placeholder="Precio"
          className="w-full border rounded p-2"
          value={form.price ?? 0}
          onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
        />

        <input
          type="number"
          placeholder="Costo"
          className="w-full border rounded p-2"
          value={form.cost ?? 0}
          onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })}
        />

        <input
          placeholder="Código producto SIN (FactElec, opcional)"
          className="w-full border rounded p-2"
          value={form.codigoProductoSin ?? ''}
          onChange={(e) => setForm({ ...form, codigoProductoSin: e.target.value || null })}
        />

        <input
          type="number"
          step="0.5"
          min="0"
          max="27"
          placeholder="IVA ARCA % (responsable inscripto, opcional)"
          className="w-full border rounded p-2"
          value={vatRate}
          onChange={(e) => setVatRate(e.target.value)}
        />

        <div className="space-y-2">
          <span className="text-sm font-medium">Atributos</span>
          {Object.entries(form.attributes ?? {}).map(([key, value]) => (
            <div key={key} className="flex items-center gap-2 text-sm">
              <span className="font-mono">{key}:</span>
              <span>{String(value)}</span>
              <button
                onClick={() => removeAttribute(key)}
                className="text-red-500 hover:underline ml-auto"
              >
                x
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <input
              placeholder="Clave"
              className="flex-1 border rounded p-1 text-sm"
              value={attrKey}
              onChange={(e) => setAttrKey(e.target.value)}
            />
            <input
              placeholder="Valor"
              className="flex-1 border rounded p-1 text-sm"
              value={attrValue}
              onChange={(e) => setAttrValue(e.target.value)}
            />
            <button
              onClick={addAttribute}
              className="px-2 py-1 border rounded text-sm"
            >
              +
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1 border rounded">
            Cancelar
          </button>
          <button
            onClick={() => onSubmit({ ...form, taxMetadata: withArcaVatRate(variant.taxMetadata, vatRate) })}
            disabled={!form.sku || (form.price ?? 0) <= 0}
            className="px-4 py-2 bg-black text-white rounded disabled:opacity-50"
          >
            Guardar cambios
          </button>
        </div>
      </div>
    </div>
  );
}

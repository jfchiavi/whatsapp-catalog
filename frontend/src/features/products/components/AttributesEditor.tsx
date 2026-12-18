import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/dashboard/ui/Button';
import { Input, Select } from '@/components/dashboard/ui/Field';

type AttributeType = 'string' | 'number' | 'boolean' | 'json';

interface AttributeRow {
  id: number;
  key: string;
  type: AttributeType;
  value: string;
}

interface ParsedAttributes {
  valid: boolean;
  value: Record<string, unknown>;
  errors: Record<number, string>;
}

let nextRowId = 1;

function inferType(value: unknown): AttributeType {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return 'string';
  return 'json';
}

function toRows(value: Record<string, unknown>): AttributeRow[] {
  return Object.entries(value ?? {}).map(([key, attributeValue]) => {
    const type = inferType(attributeValue);
    return {
      id: nextRowId++,
      key,
      type,
      value:
        type === 'json'
          ? JSON.stringify(attributeValue)
          : String(attributeValue),
    };
  });
}

function parseRows(rows: AttributeRow[]): ParsedAttributes {
  const errors: Record<number, string> = {};
  const value: Record<string, unknown> = {};
  const seen = new Map<string, number[]>();

  for (const row of rows) {
    const key = row.key.trim();
    if (!key) {
      errors[row.id] = 'La clave es obligatoria.';
      continue;
    }
    seen.set(key, [...(seen.get(key) ?? []), row.id]);
  }

  for (const ids of seen.values()) {
    if (ids.length > 1) {
      ids.forEach((id) => {
        errors[id] = 'La clave está duplicada.';
      });
    }
  }

  for (const row of rows) {
    if (errors[row.id]) continue;
    const key = row.key.trim();
    if (row.type === 'string') {
      value[key] = row.value;
      continue;
    }
    if (row.type === 'boolean') {
      value[key] = row.value === 'true';
      continue;
    }
    if (row.type === 'number') {
      const parsed = Number(row.value);
      if (row.value.trim() === '' || !Number.isFinite(parsed)) {
        errors[row.id] = 'Ingresá un número válido.';
        continue;
      }
      value[key] = parsed;
      continue;
    }
    try {
      value[key] = JSON.parse(row.value);
    } catch {
      errors[row.id] = 'Ingresá un JSON válido (por ejemplo ["url1", "url2"]).';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    value,
    errors,
  };
}

interface AttributesEditorProps {
  value: Record<string, unknown>;
  onChange: (value: Record<string, unknown>) => void;
  onValidityChange?: (valid: boolean) => void;
  disabled?: boolean;
  legend?: string;
  description?: string;
}

export function AttributesEditor({
  value,
  onChange,
  onValidityChange,
  disabled = false,
  legend = 'Atributos de tienda',
  description = 'Se usan para categorías y filtros del storefront. Podés guardar textos, números, booleanos o JSON.',
}: AttributesEditorProps) {
  const [rows, setRows] = useState<AttributeRow[]>(() => toRows(value));
  const [errors, setErrors] = useState<Record<number, string>>({});

  const applyRows = (nextRows: AttributeRow[]) => {
    setRows(nextRows);
    const parsed = parseRows(nextRows);
    setErrors(parsed.errors);
    onValidityChange?.(parsed.valid);
    if (parsed.valid) onChange(parsed.value);
  };

  const updateRow = (id: number, patch: Partial<AttributeRow>) => {
    applyRows(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    applyRows([
      ...rows,
      { id: nextRowId++, key: '', type: 'string', value: '' },
    ]);
  };

  const removeRow = (id: number) => {
    applyRows(rows.filter((row) => row.id !== id));
  };

  return (
    <fieldset className="rounded-lg border border-zinc-200 p-3" disabled={disabled}>
      <legend className="px-1 text-sm font-medium text-zinc-700">{legend}</legend>
      <p className="text-xs leading-5 text-zinc-500">{description}</p>

      {rows.length > 0 && (
        <div className="mt-3 space-y-2">
          {rows.map((row) => (
            <div
              key={row.id}
              className="grid gap-2 rounded-lg bg-zinc-50 p-2 sm:grid-cols-[minmax(0,1.1fr)_130px_minmax(0,1.4fr)_auto]"
            >
              <Input
                value={row.key}
                onChange={(event) => updateRow(row.id, { key: event.target.value })}
                placeholder="Clave (ej. categoria)"
                aria-label="Clave del atributo"
                aria-invalid={Boolean(errors[row.id])}
                disabled={disabled}
              />
              <Select
                value={row.type}
                onChange={(event) =>
                  updateRow(row.id, { type: event.target.value as AttributeType })
                }
                aria-label="Tipo del atributo"
                disabled={disabled}
              >
                <option value="string">Texto</option>
                <option value="number">Número</option>
                <option value="boolean">Sí / No</option>
                <option value="json">JSON</option>
              </Select>

              {row.type === 'boolean' ? (
                <Select
                  value={row.value}
                  onChange={(event) => updateRow(row.id, { value: event.target.value })}
                  aria-label="Valor del atributo"
                  disabled={disabled}
                >
                  <option value="true">Sí</option>
                  <option value="false">No</option>
                </Select>
              ) : (
                <Input
                  value={row.value}
                  onChange={(event) => updateRow(row.id, { value: event.target.value })}
                  placeholder={
                    row.type === 'json'
                      ? '["https://..."]'
                      : row.type === 'number'
                        ? '10'
                        : 'Valor'
                  }
                  aria-label="Valor del atributo"
                  aria-invalid={Boolean(errors[row.id])}
                  disabled={disabled}
                />
              )}

              <Button
                variant="ghost"
                size="icon"
                onClick={() => removeRow(row.id)}
                aria-label={`Quitar atributo ${row.key || 'sin clave'}`}
                disabled={disabled}
                className="text-zinc-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
              </Button>

              {errors[row.id] && (
                <p className="text-xs text-red-600 sm:col-span-4">{errors[row.id]}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <Button
        variant="outline"
        size="sm"
        onClick={addRow}
        disabled={disabled}
        className="mt-3"
      >
        <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
        Agregar atributo
      </Button>
    </fieldset>
  );
}

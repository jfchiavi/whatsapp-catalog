import { useState } from 'react';
import {
  PackageOpen,
  Plus,
  ScanBarcode,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useStockByBranch } from '@/hooks/useStock';
import { useMoney } from '@/hooks/useMoney';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { Input } from '@/components/dashboard/ui/Field';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import type { SaleDraftItem } from '@/types/orders';
import type { StockByBranch } from '@/types/stock';
import { isSaleDraftValid, saleDraftTotal } from '../saleDraft';
import { resolveAssetUrl } from '@/utils/assetUrl';

interface SaleItemsEditorProps {
  branchId: string;
  items: SaleDraftItem[];
  onChange: (items: SaleDraftItem[]) => void;
  disabled?: boolean;
  allowPriceEdit?: boolean;
}

export function SaleItemsEditor({
  branchId,
  items,
  onChange,
  disabled = false,
  allowPriceEdit = false,
}: SaleItemsEditorProps) {
  const { format } = useMoney();
  const stockQuery = useStockByBranch(branchId);
  const [search, setSearch] = useState('');
  const [scanCode, setScanCode] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeStock = (stockQuery.data ?? []).filter(
    (stock) => stock.variant.product.active
  );
  const normalizedSearch = search.trim().toLowerCase();
  const filteredStock = activeStock.filter((stock) => {
    if (!normalizedSearch) return true;
    return (
      stock.variant.product.name.toLowerCase().includes(normalizedSearch) ||
      stock.variant.sku.toLowerCase().includes(normalizedSearch)
    );
  });

  const addItem = (stock: StockByBranch, requestedQuantity = 1) => {
    const existing = items.find((item) => item.variantId === stock.variantId);
    const nextQuantity = (existing?.quantity ?? 0) + requestedQuantity;
    if (nextQuantity > stock.quantity) {
      setFeedback(
        `Solo hay ${stock.quantity} unidad${stock.quantity === 1 ? '' : 'es'} disponible${stock.quantity === 1 ? '' : 's'} de ${stock.variant.product.name}.`
      );
      return;
    }

    setFeedback(null);
    if (existing) {
      onChange(
        items.map((item) =>
          item.variantId === stock.variantId
            ? {
                ...item,
                quantity: nextQuantity,
                availableStock: stock.quantity,
                unitPrice: allowPriceEdit ? item.unitPrice : stock.variant.price,
              }
            : item
        )
      );
      return;
    }

    onChange([
      ...items,
      {
        variantId: stock.variantId,
        productName: stock.variant.product.name,
        sku: stock.variant.sku,
        unitPrice: stock.variant.price,
        quantity: requestedQuantity,
        availableStock: stock.quantity,
      },
    ]);
  };

  const updateQuantity = (variantId: string, rawValue: string) => {
    const quantity = Number(rawValue);
    onChange(
      items.map((item) =>
        item.variantId === variantId
          ? { ...item, quantity: Number.isFinite(quantity) ? quantity : 0 }
          : item
      )
    );
  };

  const updateUnitPrice = (variantId: string, rawValue: string) => {
    const unitPrice = Number(rawValue);
    onChange(
      items.map((item) =>
        item.variantId === variantId
          ? { ...item, unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0 }
          : item
      )
    );
  };

  const removeItem = (variantId: string) => {
    setFeedback(null);
    onChange(items.filter((item) => item.variantId !== variantId));
  };

  const handleScan = () => {
    const code = scanCode.trim().toLowerCase();
    if (!code || disabled) return;
    const match = activeStock.find(
      (stock) => stock.variant.sku.toLowerCase() === code
    );
    if (!match) {
      setFeedback(`No se encontró una variante activa con el código "${scanCode.trim()}".`);
      return;
    }
    addItem(match);
    setScanCode('');
  };

  const total = saleDraftTotal(items);
  const hasInvalidItems = !isSaleDraftValid(items) && items.length > 0;

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Agregar productos</h2>
            <p className="mt-0.5 text-sm text-zinc-500">
              Se muestran solo productos activos y el stock disponible en la sucursal.
            </p>
          </div>
          <Badge variant="neutral">{activeStock.length} variantes activas</Badge>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="relative">
            <span className="sr-only">Buscar por producto o SKU</span>
            <Search
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre o SKU"
              className="pl-9"
              disabled={disabled}
            />
          </label>

          <label className="relative">
            <span className="sr-only">Escanear código o SKU</span>
            <ScanBarcode
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              value={scanCode}
              onChange={(event) => setScanCode(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  handleScan();
                }
              }}
              placeholder="Escaneá o escribí un SKU y presioná Enter"
              className="pl-9"
              disabled={disabled}
              aria-label="Escanear código o SKU"
            />
          </label>
        </div>

        {feedback && (
          <Alert variant="warning" className="mt-3">
            {feedback}
          </Alert>
        )}

        <div className="mt-4 max-h-96 space-y-2 overflow-y-auto pr-1">
          {stockQuery.isLoading &&
            Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-16 w-full rounded-lg" />
            ))}

          {stockQuery.isError && (
            <Alert
              variant="error"
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void stockQuery.refetch()}
                >
                  Reintentar
                </Button>
              }
            >
              No se pudo cargar el stock de la sucursal.
            </Alert>
          )}

          {!stockQuery.isLoading && !stockQuery.isError && filteredStock.length === 0 && (
            <EmptyState
              icon={<PackageOpen size={20} strokeWidth={1.5} aria-hidden="true" />}
              title={search ? 'No hay productos para esa búsqueda' : 'No hay productos activos'}
              description={
                search
                  ? 'Probá con otro nombre o SKU.'
                  : 'Esta sucursal no tiene variantes de productos activos.'
              }
              className="py-8"
            />
          )}

          {filteredStock.map((stock) => {
            const inCart =
              items.find((item) => item.variantId === stock.variantId)?.quantity ?? 0;
            const stockQuantity = stock.quantity;
            const stockReached = inCart >= stockQuantity;
            const outOfStock = stockQuantity <= 0;
            const attributes = Object.values(stock.variant.attributes ?? {}).join(', ');

            return (
              <div
                key={stock.id}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-200 bg-white p-3"
              >
                {stock.variant.product.imageUrl ? (
                  <img
                    src={resolveAssetUrl(stock.variant.product.imageUrl)}
                    alt=""
                    className="size-10 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-400">
                    <PackageOpen size={18} strokeWidth={1.5} aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-zinc-900">
                    {stock.variant.product.name}
                  </p>
                  <p className="truncate text-xs text-zinc-500">
                    <span className="font-mono">{stock.variant.sku}</span>
                    {attributes && ` · ${attributes}`}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-medium tabular-nums text-zinc-900">
                    {format(stock.variant.price)}
                  </p>
                  <Badge
                    variant={outOfStock ? 'danger' : stockQuantity <= 3 ? 'warning' : 'neutral'}
                    className="mt-1"
                  >
                    {outOfStock ? 'Sin stock' : `Stock ${stockQuantity}`}
                  </Badge>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => addItem(stock)}
                  disabled={disabled || outOfStock || stockReached}
                  aria-label={`Agregar ${stock.variant.product.name} ${stock.variant.sku}`}
                >
                  <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                  {stockReached && !outOfStock ? 'Máximo' : 'Agregar'}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Carrito</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              {items.length} producto{items.length === 1 ? '' : 's'} agregado
              {items.length === 1 ? '' : 's'}
            </p>
          </div>
          <Badge variant={items.length > 0 ? 'info' : 'neutral'}>{items.length} ítems</Badge>
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={<ShoppingCart size={20} strokeWidth={1.5} aria-hidden="true" />}
            title="Todavía no agregaste productos"
            description="Buscá una variante activa o escaneá su SKU para comenzar la venta."
            className="py-10"
          />
        ) : (
          <>
            {hasInvalidItems && (
              <div className="p-4 pb-0">
                <Alert variant="warning">
                  Revisá las cantidades: deben ser enteras, mayores a cero y no superar el stock
                  disponible.
                </Alert>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-zinc-50 text-xs font-medium text-zinc-500">
                    <th scope="col" className="px-4 py-2.5 text-left">Producto</th>
                    <th scope="col" className="px-3 py-2.5 text-left">SKU</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Precio</th>
                    <th scope="col" className="px-3 py-2.5 text-center">Cantidad</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Subtotal</th>
                    <th scope="col" className="px-4 py-2.5 text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const invalid =
                      !Number.isInteger(item.quantity) ||
                      item.quantity < 1 ||
                      item.quantity > item.availableStock;

                    return (
                      <tr key={item.variantId} className="border-t border-zinc-100">
                        <td className="px-4 py-3">
                          <p className="font-medium text-zinc-900">{item.productName}</p>
                          <p className="text-xs text-zinc-500">
                            Stock disponible: {item.availableStock}
                          </p>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-zinc-500">{item.sku}</td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {allowPriceEdit ? (
                            <Input
                              type="number"
                              min={0}
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(event) =>
                                updateUnitPrice(item.variantId, event.target.value)
                              }
                              disabled={disabled}
                              aria-label={`Precio unitario de ${item.productName}`}
                              aria-invalid={!Number.isFinite(item.unitPrice) || item.unitPrice < 0}
                              className="ml-auto h-9 w-28 text-right"
                            />
                          ) : (
                            format(item.unitPrice)
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <Input
                            type="number"
                            min={1}
                            max={item.availableStock}
                            step={1}
                            value={item.quantity}
                            onChange={(event) =>
                              updateQuantity(item.variantId, event.target.value)
                            }
                            disabled={disabled}
                            aria-label={`Cantidad de ${item.productName}`}
                            aria-invalid={invalid}
                            className={`mx-auto h-9 w-20 text-center ${
                              invalid ? 'border-red-300 focus:border-red-400 focus:ring-red-500/10' : ''
                            }`}
                          />
                          {invalid && (
                            <p className="mt-1 text-center text-[11px] text-red-600">
                              Entre 1 y {item.availableStock}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-medium tabular-nums text-zinc-900">
                          {format(item.unitPrice * item.quantity)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => removeItem(item.variantId)}
                            disabled={disabled}
                            aria-label={`Quitar ${item.productName}`}
                            className="inline-flex size-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:opacity-40"
                          >
                            <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-zinc-200 bg-zinc-50">
                    <td colSpan={4} className="px-4 py-3 text-right text-sm font-medium text-zinc-600">
                      Total
                    </td>
                    <td className="px-3 py-3 text-right text-base font-semibold tabular-nums text-zinc-950">
                      {format(total)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

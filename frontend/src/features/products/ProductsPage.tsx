import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Boxes,
  ChevronRight,
  Download,
  PackageOpen,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
} from 'lucide-react';
import {
  useProducts,
  useUpdateProduct,
  useDeleteProduct,
} from '@/hooks/useProducts';
import { useDeleteVariant } from '@/hooks/useVariants';
import { useExportProducts } from '@/hooks/useImportExport';
import { useMoney } from '@/hooks/useMoney';
import { RoleBasedRender } from '@/components/dashboard/auth/RoleBasedRender';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { Input, Select } from '@/components/dashboard/ui/Field';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { ActionMenu, type ActionMenuItem } from '@/components/dashboard/ui/ActionMenu';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { ProductEditorModal } from './ProductEditorModal';
import { resolveAssetUrl } from '@/utils/assetUrl';
import { describeOperationError } from '@/utils/operationErrors';
import type { Product, Variant } from '@/types/product';

type PendingDelete =
  | { kind: 'product'; id: string; label: string }
  | { kind: 'variant'; id: string; productId: string; label: string };

type EditorState = { mode: 'create' } | { mode: 'edit'; productId: string } | null;

export default function ProductsPage() {
  const toast = useToast();
  const exportProducts = useExportProducts();
  const { format } = useMoney();
  const productsQuery = useProducts();
  const updateProductMutation = useUpdateProduct();
  const deleteProductMutation = useDeleteProduct();
  const deleteVariantMutation = useDeleteVariant();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [editor, setEditor] = useState<EditorState>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const products = productsQuery.data ?? [];
  const editingProduct =
    editor?.mode === 'edit'
      ? (products.find((product) => product.id === editor.productId) ?? null)
      : null;

  const normalizedSearch = search.trim().toLowerCase();
  const filteredProducts = products.filter((product) => {
    if (statusFilter === 'active' && !product.active) return false;
    if (statusFilter === 'inactive' && product.active) return false;
    if (!normalizedSearch) return true;
    return (
      product.name.toLowerCase().includes(normalizedSearch) ||
      product.variants.some((variant) => variant.sku.toLowerCase().includes(normalizedSearch))
    );
  });

  const handleExport = () => {
    exportProducts.mutate(undefined, {
      onSuccess: () =>
        toast.success('Exportación iniciada', 'El CSV de productos se descargó.'),
      onError: (error) =>
        toast.error(
          'No se pudo exportar productos',
          describeOperationError(error, 'Intentá nuevamente.')
        ),
    });
  };

  const handleToggleActive = (product: Product) => {
    setActionError(null);
    updateProductMutation.mutate(
      { id: product.id, data: { active: !product.active } },
      {
        onSuccess: () => {
          toast.success(
            product.active ? 'Producto desactivado' : 'Producto activado',
            product.active
              ? `${product.name} dejó de mostrarse en el catálogo.`
              : `${product.name} vuelve a estar disponible en el catálogo.`
          );
        },
        onError: (error) => {
          const message = describeOperationError(
            error,
            'No se pudo cambiar el estado del producto.'
          );
          setActionError(message);
          toast.error('No se pudo cambiar el estado', message);
        },
      }
    );
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setActionError(null);

    try {
      if (pendingDelete.kind === 'product') {
        await deleteProductMutation.mutateAsync(pendingDelete.id);
        toast.success('Producto eliminado', `Se eliminó ${pendingDelete.label}.`);
      } else {
        await deleteVariantMutation.mutateAsync({
          id: pendingDelete.id,
          productId: pendingDelete.productId,
        });
        toast.success('Variante eliminada', `Se eliminó el SKU ${pendingDelete.label}.`);
      }
    } catch (error) {
      const message = describeOperationError(error, 'No se pudo eliminar el registro.');
      setActionError(message);
      toast.error('No se pudo eliminar', message);
    } finally {
      setPendingDelete(null);
    }
  };

  const columns: ColumnDef<Product>[] = [
    {
      id: 'product',
      accessorFn: (product) => product.name,
      header: 'Producto',
      cell: ({ row }) => {
        const product = row.original;
        const expanded = row.getIsExpanded();
        return (
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => row.toggleExpanded()}
              aria-label={`${expanded ? 'Ocultar' : 'Mostrar'} variantes de ${product.name}`}
              aria-expanded={expanded}
              className="size-8 text-zinc-400 hover:text-zinc-900"
            >
              <ChevronRight
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className={`transition-transform ${expanded ? 'rotate-90' : ''}`}
              />
            </Button>

            {product.imageUrl ? (
              <img
                src={resolveAssetUrl(product.imageUrl)}
                alt=""
                className="size-10 shrink-0 rounded-md object-cover"
              />
            ) : (
              <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-400">
                <PackageOpen size={18} strokeWidth={1.5} aria-hidden="true" />
              </div>
            )}

            <div className="min-w-0">
              <p className="truncate font-medium text-zinc-900">{product.name}</p>
              <p className="truncate text-xs text-zinc-500">
                {product.batch ? `Lote ${product.batch}` : 'Sin lote'}
                {product.expirationDate &&
                  ` · Vence ${new Date(product.expirationDate).toLocaleDateString('es-BO')}`}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      id: 'variants',
      accessorFn: (product) => product.variants.length,
      header: 'Variantes',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <Badge variant={row.original.variants.length > 0 ? 'info' : 'warning'}>
          {row.original.variants.length}
        </Badge>
      ),
    },
    {
      id: 'price',
      accessorFn: (product) => {
        if (product.variants.length === 0) return 0;
        return Math.min(...product.variants.map((variant) => variant.price));
      },
      header: 'Precio desde',
      meta: { align: 'right', hideBelow: 'sm' },
      cell: ({ row }) => {
        if (row.original.variants.length === 0) {
          return <span className="text-zinc-400">—</span>;
        }
        const minPrice = Math.min(
          ...row.original.variants.map((variant) => variant.price)
        );
        return <span className="font-medium text-zinc-900">{format(minPrice)}</span>;
      },
    },
    {
      accessorKey: 'active',
      header: 'Estado',
      cell: ({ row }) => (
        <Badge variant={row.original.active ? 'success' : 'neutral'}>
          {row.original.active ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const product = row.original;
        const rowBusy =
          updateProductMutation.isPending &&
          updateProductMutation.variables?.id === product.id;
        const items: ActionMenuItem[] = [
          {
            id: 'edit',
            label: 'Editar producto',
            icon: Pencil,
            onClick: () => setEditor({ mode: 'edit', productId: product.id }),
          },
          {
            id: 'variants',
            label: 'Gestionar variantes',
            icon: Boxes,
            onClick: () => setEditor({ mode: 'edit', productId: product.id }),
          },
          {
            id: 'toggle',
            label: product.active ? 'Desactivar' : 'Activar',
            icon: Power,
            disabled: rowBusy,
            onClick: () => handleToggleActive(product),
          },
          {
            id: 'delete',
            label: 'Eliminar',
            icon: Trash2,
            variant: 'danger',
            disabled: rowBusy,
            onClick: () =>
              setPendingDelete({ kind: 'product', id: product.id, label: product.name }),
          },
        ];

        return (
          <div className="flex justify-end">
            <ActionMenu
              items={items}
              loading={rowBusy}
              ariaLabel={`Acciones de ${product.name}`}
            />
          </div>
        );
      },
    },
  ];

  const hasFilters = Boolean(search || statusFilter !== 'all');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Productos"
        description="Buscá, ordená y gestioná productos activos, atributos de tienda y sus variantes."
        actions={
          <>
            <RoleBasedRender permission="import_export">
              <Button
                variant="outline"
                onClick={handleExport}
                loading={exportProducts.isPending}
                disabled={exportProducts.isPending}
              >
                {!exportProducts.isPending && (
                  <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                )}
                {exportProducts.isPending ? 'Exportando...' : 'Exportar CSV'}
              </Button>
            </RoleBasedRender>
            <Button onClick={() => setEditor({ mode: 'create' })}>
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              Nuevo producto
            </Button>
          </>
        }
      />

      {actionError && (
        <Alert variant="error" title="No se pudo completar la acción">
          {actionError}
        </Alert>
      )}

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto]">
          <label className="relative">
            <span className="sr-only">Buscar productos</span>
            <Search
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre de producto o SKU"
              className="pl-9"
            />
          </label>

          <label>
            <span className="sr-only">Filtrar por estado</span>
            <Select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as 'all' | 'active' | 'inactive')
              }
            >
              <option value="all">Todos los estados</option>
              <option value="active">Solo activos</option>
              <option value="inactive">Solo inactivos</option>
            </Select>
          </label>

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
              }}
            >
              Limpiar filtros
            </Button>
          )}
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Usá los encabezados de la tabla para ordenar por producto, variantes, precio o estado.
        </p>
      </Card>

      <DataTable
        ariaLabel="Listado de productos"
        columns={columns}
        data={filteredProducts}
        getRowId={(product) => product.id}
        isLoading={productsQuery.isLoading}
        isFetching={productsQuery.isFetching}
        error={
          productsQuery.isError
            ? 'No se pudieron cargar los productos. Revisá la conexión e intentá nuevamente.'
            : undefined
        }
        onRetry={() => void productsQuery.refetch()}
        initialPageSize={15}
        renderExpanded={(product) => (
          <div className="border-t border-zinc-200 bg-white px-4 py-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-500">
                Variantes de {product.name}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditor({ mode: 'edit', productId: product.id })}
              >
                <Boxes size={14} strokeWidth={1.75} aria-hidden="true" />
                Gestionar variantes
              </Button>
            </div>

            {product.variants.length === 0 ? (
              <EmptyState
                icon={<PackageOpen size={18} strokeWidth={1.5} aria-hidden="true" />}
                title="Sin variantes"
                description="Agregá la primera variante desde el editor del producto."
                className="py-6"
              />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-zinc-200">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="bg-zinc-50 text-xs font-medium text-zinc-500">
                      <th scope="col" className="px-3 py-2 text-left">SKU</th>
                      <th scope="col" className="px-3 py-2 text-right">Precio</th>
                      <th scope="col" className="px-3 py-2 text-right">Costo</th>
                      <th scope="col" className="px-3 py-2 text-left">Atributos</th>
                      <th scope="col" className="px-3 py-2 text-right"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {product.variants.map((variant: Variant) => {
                      const attributes = Object.entries(variant.attributes ?? {});
                      return (
                        <tr key={variant.id} className="border-t border-zinc-100">
                          <td className="px-3 py-2.5 font-mono text-xs text-zinc-800">
                            {variant.sku}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {format(variant.price)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-zinc-500">
                            {format(variant.cost)}
                          </td>
                          <td className="max-w-64 px-3 py-2.5 text-xs text-zinc-500">
                            <span
                              className="block truncate"
                              title={attributes
                                .map(([key, value]) => `${key}: ${String(value)}`)
                                .join(', ')}
                            >
                              {attributes.length > 0
                                ? attributes
                                    .map(([key, value]) => `${key}: ${String(value)}`)
                                    .join(', ')
                                : '—'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setPendingDelete({
                                  kind: 'variant',
                                  id: variant.id,
                                  productId: product.id,
                                  label: variant.sku,
                                })
                              }
                              aria-label={`Eliminar variante ${variant.sku}`}
                              className="text-red-600 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                              Eliminar
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
        emptyState={
          <div className="px-4 py-12 text-center">
            <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
              <PackageOpen size={20} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-zinc-800">
              {hasFilters ? 'No encontramos productos con esos filtros' : 'Todavía no hay productos'}
            </p>
            <p className="mt-1 text-sm text-zinc-500">
              {hasFilters
                ? 'Probá con otro nombre o SKU, o limpiá los filtros.'
                : 'Creá el primer producto para comenzar a construir el catálogo.'}
            </p>
            {!hasFilters && (
              <Button className="mt-4" onClick={() => setEditor({ mode: 'create' })}>
                Crear producto
              </Button>
            )}
          </div>
        }
      />

      {editor?.mode === 'create' && (
        <ProductEditorModal key="new-product" onClose={() => setEditor(null)} />
      )}
      {editor?.mode === 'edit' && editingProduct && (
        <ProductEditorModal
          key={editingProduct.id}
          product={editingProduct}
          onClose={() => setEditor(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title={pendingDelete?.kind === 'variant' ? 'Eliminar variante' : 'Eliminar producto'}
        description={
          pendingDelete?.kind === 'variant'
            ? `Se intentará eliminar la variante ${pendingDelete.label}. Si tiene stock o historial, el sistema te indicará cómo proceder.`
            : `Se intentará eliminar ${pendingDelete?.label ?? 'el producto'}. Si tiene variantes o descuentos asociados, el sistema te indicará cómo proceder.`
        }
        confirmLabel="Eliminar"
        loading={deleteProductMutation.isPending || deleteVariantMutation.isPending}
      />
    </div>
  );
}

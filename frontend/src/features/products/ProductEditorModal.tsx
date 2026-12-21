import { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  useCreateProduct,
  useUpdateProduct,
} from '@/hooks/useProducts';
import {
  useCreateVariant,
  useUpdateVariant,
  useDeleteVariant,
} from '@/hooks/useVariants';
import { useMoney } from '@/hooks/useMoney';
import { Dialog, ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input } from '@/components/dashboard/ui/Field';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { AttributesEditor } from './components/AttributesEditor';
import { ImageUploader } from '@/components/dashboard/ui/ImageUploader';
import { readArcaVatRate, withArcaVatRate } from '@/utils/taxMetadata';
import { describeOperationError } from '@/utils/operationErrors';
import type { Product, Variant } from '@/types/product';

interface ProductEditorModalProps {
  product?: Product | null;
  onClose: () => void;
}

type VariantMode = { mode: 'new' } | { mode: 'edit'; variantId: string } | null;

interface VariantFormState {
  sku: string;
  imageUrl: string | null;
  price: string;
  cost: string;
  codigoProductoSin: string;
  vatRate: string;
  attributes: Record<string, unknown>;
}

const EMPTY_VARIANT_FORM: VariantFormState = {
  sku: '',
  imageUrl: null,
  price: '',
  cost: '',
  codigoProductoSin: '',
  vatRate: '',
  attributes: {},
};

export function ProductEditorModal({ product, onClose }: ProductEditorModalProps) {
  const isEditing = Boolean(product);
  const { format } = useMoney();
  const toast = useToast();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const createVariant = useCreateVariant();
  const updateVariant = useUpdateVariant();
  const deleteVariant = useDeleteVariant();

  const [name, setName] = useState(product?.name ?? '');
  const [imageUrl, setImageUrl] = useState<string | null>(product?.imageUrl ?? null);
  const [batch, setBatch] = useState(product?.batch ?? '');
  const [expirationDate, setExpirationDate] = useState(
    product?.expirationDate ? product.expirationDate.slice(0, 10) : ''
  );
  const [active, setActive] = useState(product?.active ?? true);
  const [baseAttributes, setBaseAttributes] = useState<Record<string, unknown>>(
    product?.baseAttributes ?? {}
  );
  const [baseAttributesValid, setBaseAttributesValid] = useState(true);
  const [productError, setProductError] = useState<string | null>(null);

  const [variantMode, setVariantMode] = useState<VariantMode>(null);
  const [variantForm, setVariantForm] = useState<VariantFormState>(EMPTY_VARIANT_FORM);
  const [variantAttributesValid, setVariantAttributesValid] = useState(true);
  const [variantError, setVariantError] = useState<string | null>(null);
  const [variantListError, setVariantListError] = useState<string | null>(null);
  const [variantToDelete, setVariantToDelete] = useState<Variant | null>(null);

  const isSavingProduct = createProduct.isPending || updateProduct.isPending;
  const isSavingVariant = createVariant.isPending || updateVariant.isPending;
  const parsedPrice = Number(variantForm.price);
  const parsedCost = Number(variantForm.cost);
  const variantFormValid =
    variantForm.sku.trim().length >= 3 &&
    variantForm.price.trim() !== '' &&
    Number.isFinite(parsedPrice) &&
    parsedPrice > 0 &&
    variantForm.cost.trim() !== '' &&
    Number.isFinite(parsedCost) &&
    parsedCost >= 0 &&
    variantAttributesValid;

  const handleSaveProduct = async () => {
    if (!name.trim() || !baseAttributesValid || isSavingProduct) return;
    setProductError(null);
    const payload = {
      name: name.trim(),
      imageUrl: imageUrl?.trim() || null,
      batch: batch.trim() || undefined,
      expirationDate: expirationDate || undefined,
      active,
      baseAttributes,
    };

    try {
      if (product) {
        await updateProduct.mutateAsync({ id: product.id, data: payload });
        toast.success('Producto actualizado', 'Los cambios del catálogo ya están guardados.');
      } else {
        const created = await createProduct.mutateAsync(payload);
        toast.success(
          'Producto creado',
          `Ahora podés agregar variantes a ${created.name} desde este mismo editor.`
        );
        onClose();
      }
    } catch (error) {
      const message = describeOperationError(error, 'No se pudo guardar el producto.');
      setProductError(message);
      toast.error('No se pudo guardar el producto', message);
    }
  };

  const openNewVariant = () => {
    setVariantMode({ mode: 'new' });
    setVariantForm(EMPTY_VARIANT_FORM);
    setVariantError(null);
    setVariantAttributesValid(true);
    setVariantListError(null);
  };

  const openEditVariant = (variant: Variant) => {
    setVariantMode({ mode: 'edit', variantId: variant.id });
    setVariantForm({
      sku: variant.sku,
      imageUrl: variant.imageUrl ?? null,
      price: String(variant.price),
      cost: String(variant.cost),
      codigoProductoSin: variant.codigoProductoSin ?? '',
      vatRate: readArcaVatRate(variant.taxMetadata),
      attributes: variant.attributes ?? {},
    });
    setVariantError(null);
    setVariantAttributesValid(true);
    setVariantListError(null);
  };

  const handleSaveVariant = async () => {
    if (!product || !variantMode || !variantFormValid || isSavingVariant) return;
    setVariantError(null);
    const currentVariant =
      variantMode.mode === 'edit'
        ? product.variants.find((variant) => variant.id === variantMode.variantId)
        : undefined;

    const payload = {
      sku: variantForm.sku.trim(),
      imageUrl: variantForm.imageUrl?.trim() || null,
      price: parsedPrice,
      cost: parsedCost,
      codigoProductoSin: variantForm.codigoProductoSin.trim() || null,
      taxMetadata: withArcaVatRate(currentVariant?.taxMetadata, variantForm.vatRate),
      attributes: variantForm.attributes,
    };

    try {
      if (variantMode.mode === 'edit') {
        await updateVariant.mutateAsync({
          id: variantMode.variantId,
          data: payload,
          productId: product.id,
        });
        toast.success('Variante actualizada', `El SKU ${payload.sku} quedó guardado.`);
      } else {
        await createVariant.mutateAsync({ productId: product.id, data: payload });
        toast.success('Variante creada', `El SKU ${payload.sku} ya está disponible.`);
      }
      setVariantMode(null);
      setVariantForm(EMPTY_VARIANT_FORM);
    } catch (error) {
      const message = describeOperationError(error, 'No se pudo guardar la variante.');
      setVariantError(message);
      toast.error('No se pudo guardar la variante', message);
    }
  };

  const handleDeleteVariant = async () => {
    if (!product || !variantToDelete) return;
    setVariantListError(null);
    try {
      await deleteVariant.mutateAsync({
        id: variantToDelete.id,
        productId: product.id,
      });
      if (variantMode?.mode === 'edit' && variantMode.variantId === variantToDelete.id) {
        setVariantMode(null);
      }
      toast.success('Variante eliminada', `Se eliminó el SKU ${variantToDelete.sku}.`);
    } catch (error) {
      const message = describeOperationError(error, 'No se pudo eliminar la variante.');
      setVariantListError(message);
      toast.error('No se pudo eliminar la variante', message);
    } finally {
      setVariantToDelete(null);
    }
  };

  return (
    <>
      <Dialog
        onClose={onClose}
        title={isEditing ? 'Editar producto' : 'Nuevo producto'}
        description={
          product
            ? `${product.name} · ${product.variants.length} variante${product.variants.length === 1 ? '' : 's'}`
            : 'Completá los datos base; después podrás agregar variantes y stock.'
        }
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={isSavingProduct}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="product-editor-form"
              loading={isSavingProduct}
              disabled={!name.trim() || !baseAttributesValid || isSavingProduct}
            >
              {isEditing ? 'Guardar producto' : 'Crear producto'}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {productError && (
            <Alert variant="error" title="No se pudo guardar el producto">
              {productError}
            </Alert>
          )}

          <form
            id="product-editor-form"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSaveProduct();
            }}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Nombre" htmlFor="product-editor-name" required>
                <Input
                  id="product-editor-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  data-autofocus
                  disabled={isSavingProduct}
                  required
                />
              </FormField>

              <FormField
                label="Imagen del producto"
                htmlFor="product-editor-image"
                hint="Opcional. Se usa como imagen principal en el catálogo."
              >
                <ImageUploader
                  id="product-editor-image"
                  value={imageUrl}
                  onChange={setImageUrl}
                  folder="products"
                  disabled={isSavingProduct}
                  aspect="video"
                />
              </FormField>

              <FormField label="Lote" htmlFor="product-editor-batch" hint="Opcional">
                <Input
                  id="product-editor-batch"
                  value={batch}
                  onChange={(event) => setBatch(event.target.value)}
                  disabled={isSavingProduct}
                />
              </FormField>

              <FormField label="Vencimiento" htmlFor="product-editor-expiration" hint="Opcional">
                <Input
                  id="product-editor-expiration"
                  type="date"
                  value={expirationDate}
                  onChange={(event) => setExpirationDate(event.target.value)}
                  disabled={isSavingProduct}
                />
              </FormField>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={active}
                onChange={(event) => setActive(event.target.checked)}
                disabled={isSavingProduct}
                className="size-4 rounded border-zinc-300 accent-zinc-900"
              />
              Producto activo en el catálogo
            </label>

            <AttributesEditor
              value={baseAttributes}
              onChange={setBaseAttributes}
              onValidityChange={setBaseAttributesValid}
              disabled={isSavingProduct}
              description="Se usan para categorías, facetas y etiquetas del storefront. Por ejemplo: categoria = Herramientas, isFeatured = Sí, images = JSON con URLs."
            />
          </form>

          {product && (
            <section className="space-y-3 border-t border-zinc-200 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900">Variantes</h3>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    El stock y los precios se gestionan por variante.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openNewVariant}
                  disabled={isSavingVariant}
                >
                  <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                  Agregar variante
                </Button>
              </div>

              {variantListError && (
                <Alert variant="error" title="No se pudo completar la acción">
                  {variantListError}
                </Alert>
              )}

              {variantMode ? (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-sm font-semibold text-zinc-900">
                      {variantMode.mode === 'new' ? 'Nueva variante' : 'Editar variante'}
                    </h4>
                    <Badge variant={variantMode.mode === 'new' ? 'info' : 'neutral'}>
                      {variantMode.mode === 'new' ? 'Nueva' : variantForm.sku || 'Editar'}
                    </Badge>
                  </div>

                  {variantError && (
                    <Alert variant="warning" className="mt-3">
                      {variantError}
                    </Alert>
                  )}

                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void handleSaveVariant();
                    }}
                    className="mt-4 space-y-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField label="SKU" htmlFor="variant-editor-sku" required>
                        <Input
                          id="variant-editor-sku"
                          value={variantForm.sku}
                          onChange={(event) =>
                            setVariantForm({ ...variantForm, sku: event.target.value })
                          }
                          disabled={isSavingVariant}
                          required
                        />
                      </FormField>

                      <FormField label="IVA ARCA %" htmlFor="variant-editor-vat" hint="Opcional (0–27)">
                        <Input
                          id="variant-editor-vat"
                          type="number"
                          min={0}
                          max={27}
                          step={0.5}
                          value={variantForm.vatRate}
                          onChange={(event) =>
                            setVariantForm({ ...variantForm, vatRate: event.target.value })
                          }
                          disabled={isSavingVariant}
                        />
                      </FormField>

                      <FormField label="Precio" htmlFor="variant-editor-price" required>
                        <Input
                          id="variant-editor-price"
                          type="number"
                          min={0}
                          step="0.01"
                          value={variantForm.price}
                          onChange={(event) =>
                            setVariantForm({ ...variantForm, price: event.target.value })
                          }
                          disabled={isSavingVariant}
                          required
                        />
                      </FormField>

                      <FormField label="Costo" htmlFor="variant-editor-cost" required>
                        <Input
                          id="variant-editor-cost"
                          type="number"
                          min={0}
                          step="0.01"
                          value={variantForm.cost}
                          onChange={(event) =>
                            setVariantForm({ ...variantForm, cost: event.target.value })
                          }
                          disabled={isSavingVariant}
                          required
                        />
                      </FormField>
                    </div>

                    <FormField
                      label="Código producto SIN"
                      htmlFor="variant-editor-sin"
                      hint="FactElec, opcional"
                    >
                      <Input
                        id="variant-editor-sin"
                        value={variantForm.codigoProductoSin}
                        onChange={(event) =>
                          setVariantForm({
                            ...variantForm,
                            codigoProductoSin: event.target.value,
                          })
                        }
                        disabled={isSavingVariant}
                      />
                    </FormField>

                    <FormField
                      label="Imagen de la variante"
                      htmlFor="variant-editor-image"
                      hint="Opcional. Si está vacía se usa la imagen del producto."
                    >
                      <ImageUploader
                        id="variant-editor-image"
                        value={variantForm.imageUrl}
                        onChange={(value) =>
                          setVariantForm((current) => ({ ...current, imageUrl: value }))
                        }
                        folder="products"
                        disabled={isSavingVariant}
                        aspect="square"
                      />
                    </FormField>

                    <AttributesEditor
                      key={`${variantMode.mode}-${variantMode.mode === 'edit' ? variantMode.variantId : 'new'}`}
                      value={variantForm.attributes}
                      onChange={(attributes) =>
                        setVariantForm((current) => ({ ...current, attributes }))
                      }
                      onValidityChange={setVariantAttributesValid}
                      disabled={isSavingVariant}
                      legend="Atributos de la variante"
                      description="Opcional. Ejemplo: talle = M, color = Rojo."
                    />

                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setVariantMode(null);
                          setVariantError(null);
                        }}
                        disabled={isSavingVariant}
                      >
                        Cancelar edición
                      </Button>
                      <Button
                        type="submit"
                        loading={isSavingVariant}
                        disabled={!variantFormValid || isSavingVariant}
                      >
                        {variantMode.mode === 'new' ? 'Crear variante' : 'Guardar variante'}
                      </Button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-zinc-200">
                  {product.variants.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-zinc-500">
                      Este producto todavía no tiene variantes. Agregá la primera para poder venderlo.
                    </div>
                  ) : (
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="bg-zinc-50 text-xs font-medium text-zinc-500">
                          <th scope="col" className="px-4 py-2.5 text-left">SKU</th>
                          <th scope="col" className="px-3 py-2.5 text-right">Precio</th>
                          <th scope="col" className="px-3 py-2.5 text-right">Costo</th>
                          <th scope="col" className="px-3 py-2.5 text-left">Atributos</th>
                          <th scope="col" className="px-4 py-2.5 text-right"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {product.variants.map((variant) => {
                          const attributes = Object.entries(variant.attributes ?? {});
                          return (
                            <tr key={variant.id} className="border-t border-zinc-100">
                              <td className="px-4 py-3 font-mono text-xs text-zinc-800">
                                {variant.sku}
                              </td>
                              <td className="px-3 py-3 text-right tabular-nums">
                                {format(variant.price)}
                              </td>
                              <td className="px-3 py-3 text-right tabular-nums text-zinc-500">
                                {format(variant.cost)}
                              </td>
                              <td className="max-w-64 px-3 py-3 text-xs text-zinc-500">
                                <span className="block truncate" title={attributes.map(([key, value]) => `${key}: ${String(value)}`).join(', ')}>
                                  {attributes.length > 0
                                    ? attributes.map(([key, value]) => `${key}: ${String(value)}`).join(', ')
                                    : '—'}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => openEditVariant(variant)}
                                    disabled={isSavingVariant}
                                  >
                                    Editar
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setVariantToDelete(variant)}
                                    disabled={isSavingVariant}
                                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                  >
                                    Eliminar
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </section>
          )}

          {!product && (
            <p className="rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-500">
              Creá el producto para habilitar la carga de variantes en este mismo editor.
            </p>
          )}
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(variantToDelete)}
        onClose={() => setVariantToDelete(null)}
        onConfirm={() => void handleDeleteVariant()}
        title="Eliminar variante"
        description={`Se intentará eliminar la variante ${variantToDelete?.sku ?? ''}. Si tiene stock o historial, el sistema te indicará cómo proceder.`}
        confirmLabel="Eliminar variante"
        loading={deleteVariant.isPending}
      />
    </>
  );
}

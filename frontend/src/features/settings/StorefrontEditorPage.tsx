import { useEffect, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Eye,
  Globe,
  History,
  LayoutTemplate,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useProducts } from '@/hooks/useProducts';
import { useStorefrontMetrics } from '@/hooks/useStorefront';
import {
  usePublishTenantHomeDraft,
  useRestoreTenantHomePublication,
  useSaveTenantHomeDraft,
  useTenantHomeDraft,
  useTenantHomePublicationHistory,
} from '@/hooks/useStorefront';
import { TenantHomeSections } from '@/components/tenant/TenantHomeSections';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Button } from '@/components/dashboard/ui/Button';
import { Card } from '@/components/dashboard/ui/Card';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { FormField, Input, Select, Textarea } from '@/components/dashboard/ui/Field';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { describeOperationError } from '@/utils/operationErrors';
import { ImageUploader } from '@/components/dashboard/ui/ImageUploader';
import {
  BENEFIT_ICON_OPTIONS,
  getBenefitIconLabel,
  resolveBenefitIconId,
} from '@/utils/benefitIcons';
import { cn } from '@/utils/cn';
import type {
  TenantHomeContent,
  TenantHomeSection,
  TenantIndustry,
  TenantHomeSectionType,
} from '@/types/storefront';
import { SettingsSectionHeader } from './SettingsSectionHeader';

const INDUSTRIES: { value: TenantIndustry; label: string }[] = [
  { value: 'construction', label: 'Construcción y hogar' },
  { value: 'electronics', label: 'Electrónica' },
  { value: 'beauty', label: 'Belleza' },
  { value: 'fashion', label: 'Moda y accesorios' },
  { value: 'home', label: 'Hogar y decoración' },
  { value: 'food', label: 'Alimentos y bebidas' },
  { value: 'sports', label: 'Deportes' },
  { value: 'pets', label: 'Mascotas' },
  { value: 'other', label: 'Otro rubro' },
];

const SECTION_LABELS: Record<TenantHomeSectionType, string> = {
  hero: 'Hero',
  categories: 'Categorías',
  featuredProducts: 'Productos destacados',
  promotion: 'Promoción',
  benefits: 'Beneficios',
  contact: 'Contacto',
};

const SECTION_ICON_BUTTON_CLASS =
  'inline-flex size-8 items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:cursor-not-allowed disabled:opacity-30';

const createSection = (type: TenantHomeSectionType): TenantHomeSection => {
  const id = `${type}-${crypto.randomUUID()}`;
  switch (type) {
    case 'hero': return { id, type, enabled: true, title: 'Título principal', description: '', imageUrl: null, ctaLabel: 'Ver catálogo' };
    case 'categories': return { id, type, enabled: true, title: 'Explorar por categoría', items: [] };
    case 'featuredProducts': return { id, type, enabled: true, title: 'Productos destacados', productIds: [] };
    case 'promotion': return { id, type, enabled: true, title: 'Promoción especial', description: '', imageUrl: null, ctaLabel: 'Ver promoción', startsAt: null, endsAt: null };
    case 'benefits': return { id, type, enabled: true, title: 'Por qué elegirnos', items: [] };
    case 'contact': return { id, type, enabled: true, title: 'Visitanos o escribinos', address: '', hours: '', phone: '', email: '' };
  }
};

function EditorSkeleton() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Portada de la tienda"
        description="Cargando la configuración de la portada..."
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
        <div className="space-y-4">
          <Card className="space-y-4 p-5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-10 w-full max-w-sm rounded-lg" />
          </Card>
          {Array.from({ length: 2 }).map((_, index) => (
            <Card key={index} className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-8 w-32 rounded-lg" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Skeleton className="h-10 w-full rounded-lg" />
                <Skeleton className="h-10 w-full rounded-lg" />
                <Skeleton className="h-24 w-full rounded-lg sm:col-span-2" />
              </div>
            </Card>
          ))}
        </div>
        <div className="space-y-4">
          <Card className="p-4">
            <Skeleton className="h-4 w-32" />
            <div className="mt-4 grid grid-cols-2 gap-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-16 rounded-lg" />
              ))}
            </div>
          </Card>
          <Card className="p-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-3 h-3 w-full" />
            <Skeleton className="mt-2 h-3 w-2/3" />
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function StorefrontEditorPage() {
  const { role } = useAuth();
  const { data, isLoading, error } = useTenantHomeDraft();

  if (role !== 'ADMIN') {
    return (
      <div className="space-y-5">
        <PageHeader title="Portada de la tienda" />
        <Alert variant="error" title="No tenés permiso para administrar esta portada">
          Solo un administrador de la tienda puede editar y publicar la portada.
        </Alert>
      </div>
    );
  }
  if (isLoading) return <EditorSkeleton />;
  if (error || !data) {
    return (
      <div className="space-y-5">
        <PageHeader title="Portada de la tienda" />
        <Alert variant="error" title="No se pudo cargar la configuración de la portada">
          Revisá la conexión e intentá nuevamente.
        </Alert>
      </div>
    );
  }

  return <StorefrontEditorForm key={data.tenant.id} data={data} />;
}

function StorefrontEditorForm({ data }: { data: NonNullable<ReturnType<typeof useTenantHomeDraft>['data']> }) {
  const toast = useToast();
  const saveDraft = useSaveTenantHomeDraft();
  const publishDraft = usePublishTenantHomeDraft();
  const restorePublication = useRestoreTenantHomePublication();
  const { data: products = [] } = useProducts();
  const { data: history = [] } = useTenantHomePublicationHistory();
  const [metricDays, setMetricDays] = useState(30);
  const { data: metrics, isLoading: metricsLoading } = useStorefrontMetrics(metricDays);
  const [content, setContent] = useState<TenantHomeContent>(data.draftContent);
  const [baseline, setBaseline] = useState<TenantHomeContent>(data.draftContent);
  const [previewVisible, setPreviewVisible] = useState(false);
  const isDirty = JSON.stringify(content) !== JSON.stringify(baseline);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const activeProducts = products.filter((product) => product.active);
  const attributeFacets = new Map<string, Set<string>>();
  activeProducts.forEach((product) => {
    Object.entries(product.baseAttributes ?? {}).forEach(([key, value]) => {
      if (typeof value !== 'string' && typeof value !== 'number') return;
      const normalizedValue = String(value).trim();
      if (!normalizedValue) return;
      const values = attributeFacets.get(key) ?? new Set<string>();
      values.add(normalizedValue);
      attributeFacets.set(key, values);
    });
  });

  const updateSection = (sectionId: string, update: (section: TenantHomeSection) => TenantHomeSection) => {
    setContent((current) => ({
      ...current,
      sections: current.sections.map((section) => section.id === sectionId ? update(section) : section),
    }));
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= content.sections.length) return;
    const sections = [...content.sections];
    [sections[index], sections[target]] = [sections[target], sections[index]];
    setContent({ ...content, sections });
  };

  const handleSaveDraft = () => {
    if (!isDirty || saveDraft.isPending || publishDraft.isPending) return;
    saveDraft.mutate(content, {
      onSuccess: (savedContent) => {
        setContent(savedContent);
        setBaseline(savedContent);
        toast.success('Borrador guardado', 'Los cambios quedaron guardados en el borrador.');
      },
      onError: (error) => {
        toast.error(
          'No se pudo guardar el borrador',
          describeOperationError(error, 'Revisá los datos e intentá nuevamente.')
        );
      },
    });
  };

  const handlePublish = async () => {
    try {
      const savedContent = await saveDraft.mutateAsync(content);
      setContent(savedContent);
      setBaseline(savedContent);
      await publishDraft.mutateAsync();
      toast.success('Portada publicada', 'La nueva versión ya está visible para los visitantes.');
    } catch (error) {
      toast.error(
        'No se pudo publicar la portada',
        describeOperationError(error, 'Revisá los datos e intentá nuevamente.')
      );
    }
  };

  const handleRestore = (revision: number) => {
    restorePublication.mutate(revision, {
      onSuccess: (draftContent) => {
        setContent(draftContent);
        setBaseline(draftContent);
        toast.success(
          'Borrador restaurado',
          'El editor ahora muestra la versión publicada seleccionada.'
        );
      },
      onError: (error) => {
        toast.error(
          'No se pudo restaurar el borrador',
          describeOperationError(error, 'Intentá nuevamente.')
        );
      },
    });
  };

  const metricItems = metrics
    ? [
        { label: 'Vistas de portada', value: metrics.totals.HOME_VIEW },
        { label: 'Clics a catálogo', value: metrics.totals.CATALOG_CLICK },
        { label: 'Categorías', value: metrics.totals.CATEGORY_CLICK },
        { label: 'Destacados', value: metrics.totals.FEATURED_PRODUCT_CLICK },
        { label: 'WhatsApp', value: metrics.totals.WHATSAPP_CLICK },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Portada de la tienda"
        description={`Ordená las secciones de ${data.tenant.name}. Los visitantes solo ven la última versión publicada.`}
        actions={
          <>
            {isDirty && <Badge variant="warning">Cambios sin guardar</Badge>}
            <Button variant="outline" onClick={() => setPreviewVisible((visible) => !visible)}>
              <Eye size={15} strokeWidth={1.75} aria-hidden="true" />
              {previewVisible ? 'Ocultar vista previa' : 'Vista previa'}
            </Button>
            <Button
              variant="outline"
              onClick={handleSaveDraft}
              disabled={!isDirty || saveDraft.isPending || publishDraft.isPending}
              loading={saveDraft.isPending}
            >
              <Save size={15} strokeWidth={1.75} aria-hidden="true" />
              Guardar borrador
            </Button>
            <Button
              onClick={() => void handlePublish()}
              disabled={saveDraft.isPending || publishDraft.isPending}
              loading={publishDraft.isPending}
            >
              <Globe size={15} strokeWidth={1.75} aria-hidden="true" />
              Publicar
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
        <div className="space-y-5">
          <Card className="p-4 sm:p-5">
            <SettingsSectionHeader
              icon={LayoutTemplate}
              title="Rubro de la tienda"
              description="Define las sugerencias de contenido y la estética inicial de la portada."
            />
            <div className="mt-4 max-w-sm">
              <FormField label="Rubro" htmlFor="industry">
                <Select
                  id="industry"
                  value={content.industry}
                  onChange={(event) => setContent({ ...content, industry: event.target.value as TenantIndustry })}
                >
                  {INDUSTRIES.map((industry) => (
                    <option key={industry.value} value={industry.value}>{industry.label}</option>
                  ))}
                </Select>
              </FormField>
            </div>
          </Card>

          {content.sections.map((section, index) => (
            <Card key={section.id} className="overflow-hidden">
              <header className="flex flex-wrap items-center gap-2 border-b border-zinc-100 bg-zinc-50/60 px-4 py-3">
                <h2 className="mr-auto text-sm font-semibold text-zinc-950">
                  {SECTION_LABELS[section.type]}
                </h2>
                <label className="mr-1 flex cursor-pointer select-none items-center gap-1.5 text-xs font-medium text-zinc-600">
                  <input
                    type="checkbox"
                    checked={section.enabled}
                    onChange={(event) => updateSection(section.id, (current) => ({ ...current, enabled: event.target.checked }))}
                    className="size-3.5 rounded border-zinc-300 accent-zinc-900"
                  />
                  Visible
                </label>
                <button
                  type="button"
                  aria-label="Mover sección arriba"
                  title="Mover arriba"
                  disabled={index === 0}
                  onClick={() => moveSection(index, -1)}
                  className={SECTION_ICON_BUTTON_CLASS}
                >
                  <ArrowUp size={15} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Mover sección abajo"
                  title="Mover abajo"
                  disabled={index === content.sections.length - 1}
                  onClick={() => moveSection(index, 1)}
                  className={SECTION_ICON_BUTTON_CLASS}
                >
                  <ArrowDown size={15} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Eliminar sección"
                  title="Eliminar sección"
                  onClick={() => setContent({ ...content, sections: content.sections.filter((item) => item.id !== section.id) })}
                  className={cn(SECTION_ICON_BUTTON_CLASS, 'hover:bg-red-50 hover:text-red-600 focus-visible:outline-red-600')}
                >
                  <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </header>
              <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
                {'title' in section && (
                  <Field
                    label="Título"
                    value={section.title}
                    onChange={(value) => updateSection(section.id, (current) => ({ ...current, title: value } as TenantHomeSection))}
                  />
                )}
                {section.type === 'hero' && (
                  <>
                    <Field
                      label="Texto"
                      value={section.description}
                      multiline
                      onChange={(value) => updateSection(section.id, (current) => current.type === 'hero' ? { ...current, description: value } : current)}
                    />
                    <Field
                      label="Texto CTA"
                      value={section.ctaLabel}
                      onChange={(value) => updateSection(section.id, (current) => current.type === 'hero' ? { ...current, ctaLabel: value } : current)}
                    />
                    <div className="space-y-1.5 sm:col-span-2">
                      <p className="text-sm font-medium text-zinc-700">Imagen de portada</p>
                      <ImageUploader
                        value={section.imageUrl}
                        onChange={(value) => updateSection(section.id, (current) => current.type === 'hero' ? { ...current, imageUrl: value } : current)}
                        folder="sections"
                        aspect="video"
                        label="Imagen de portada"
                      />
                    </div>
                  </>
                )}
                {section.type === 'categories' && (
                  <div className="space-y-3 sm:col-span-2">
                    <p className="text-xs leading-5 text-zinc-500">
                      Los enlaces usan valores disponibles en atributos de productos activos.
                    </p>
                    {section.items.map((item, itemIndex) => (
                      <div key={`${item.attributeKey}-${itemIndex}`} className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50/40 p-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field
                            label="Etiqueta"
                            value={item.label}
                            onChange={(label) => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, label } : value) } : current)}
                          />
                          <Field
                            label="Texto de apoyo"
                            value={item.description ?? ''}
                            onChange={(description) => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, description } : value) } : current)}
                          />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                          <SelectField
                            label="Atributo"
                            value={item.attributeKey}
                            onChange={(attributeKey) => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, attributeKey, attributeValue: '' } : value) } : current)}
                            placeholder="Elegí atributo"
                            options={[...attributeFacets.keys()].sort().map((key) => ({ value: key, label: key }))}
                          />
                          <SelectField
                            label="Valor"
                            value={item.attributeValue}
                            onChange={(attributeValue) => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, attributeValue } : value) } : current)}
                            placeholder="Elegí valor"
                            options={[...(attributeFacets.get(item.attributeKey) ?? [])].sort().map((value) => ({ value, label: value }))}
                            disabled={!item.attributeKey}
                          />
                          <button
                            type="button"
                            aria-label="Eliminar enlace"
                            title="Eliminar enlace"
                            onClick={() => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: current.items.filter((_, i) => i !== itemIndex) } : current)}
                            className={cn(SECTION_ICON_BUTTON_CLASS, 'mb-0.5 self-end hover:bg-red-50 hover:text-red-600 focus-visible:outline-red-600')}
                          >
                            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: [...current.items, { label: '', description: '', attributeKey: '', attributeValue: '' }] } : current)}
                    >
                      <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                      Agregar enlace de categoría
                    </Button>
                  </div>
                )}
                {section.type === 'featuredProducts' && (
                  <div className="sm:col-span-2">
                    <p className="mb-3 text-xs leading-5 text-zinc-500">Solo se guardan productos activos de esta tienda.</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {activeProducts.map((product) => (
                        <label key={product.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-700 transition hover:border-zinc-300">
                          <input
                            type="checkbox"
                            checked={section.productIds.includes(product.id)}
                            onChange={(event) => updateSection(section.id, (current) => current.type === 'featuredProducts' ? { ...current, productIds: event.target.checked ? [...new Set([...current.productIds, product.id])] : current.productIds.filter((id) => id !== product.id) } : current)}
                            className="mt-0.5 size-3.5 rounded border-zinc-300 accent-zinc-900"
                          />
                          <span className="min-w-0 truncate">{product.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                {section.type === 'promotion' && (
                  <>
                    <Field
                      label="Descripción"
                      value={section.description}
                      multiline
                      onChange={(value) => updateSection(section.id, (current) => current.type === 'promotion' ? { ...current, description: value } : current)}
                    />
                    <Field
                      label="Texto CTA"
                      value={section.ctaLabel}
                      onChange={(value) => updateSection(section.id, (current) => current.type === 'promotion' ? { ...current, ctaLabel: value } : current)}
                    />
                    <DateField
                      label="Desde"
                      value={section.startsAt}
                      onChange={(value) => updateSection(section.id, (current) => current.type === 'promotion' ? { ...current, startsAt: value } : current)}
                    />
                    <DateField
                      label="Hasta"
                      value={section.endsAt}
                      onChange={(value) => updateSection(section.id, (current) => current.type === 'promotion' ? { ...current, endsAt: value } : current)}
                    />
                    <div className="space-y-1.5 sm:col-span-2">
                      <p className="text-sm font-medium text-zinc-700">Imagen de la promoción</p>
                      <ImageUploader
                        value={section.imageUrl}
                        onChange={(value) => updateSection(section.id, (current) => current.type === 'promotion' ? { ...current, imageUrl: value } : current)}
                        folder="sections"
                        aspect="video"
                        label="Imagen de la promoción"
                      />
                    </div>
                  </>
                )}
                {section.type === 'benefits' && (
                  <div className="space-y-3 sm:col-span-2">
                    <p className="text-xs leading-5 text-zinc-500">
                      Cada beneficio se muestra con un ícono en la portada. Si no elegís uno, se sugiere según el título.
                    </p>
                    {section.items.map((item, itemIndex) => {
                      const selectedIcon = resolveBenefitIconId(item.icon, item.title, itemIndex);
                      return (
                        <div key={itemIndex} className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50/40 p-3">
                          <div className="flex items-start gap-2">
                            <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                              <Field
                                label="Beneficio"
                                value={item.title}
                                onChange={(title) => updateSection(section.id, (current) => current.type === 'benefits' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, title } : value) } : current)}
                              />
                              <Field
                                label="Descripción"
                                value={item.description}
                                onChange={(description) => updateSection(section.id, (current) => current.type === 'benefits' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, description } : value) } : current)}
                              />
                            </div>
                            <button
                              type="button"
                              aria-label="Eliminar beneficio"
                              title="Eliminar beneficio"
                              onClick={() => updateSection(section.id, (current) => current.type === 'benefits' ? { ...current, items: current.items.filter((_, i) => i !== itemIndex) } : current)}
                              className={cn(SECTION_ICON_BUTTON_CLASS, 'mt-6 hover:bg-red-50 hover:text-red-600 focus-visible:outline-red-600')}
                            >
                              <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-zinc-700">Ícono</p>
                            <div
                              role="group"
                              aria-label={`Ícono del beneficio ${itemIndex + 1}`}
                              className="mt-2 grid grid-cols-5 gap-1.5 sm:grid-cols-10"
                            >
                              {BENEFIT_ICON_OPTIONS.map((option) => {
                                const Icon = option.icon;
                                const selected = selectedIcon === option.id;
                                return (
                                  <button
                                    key={option.id}
                                    type="button"
                                    aria-label={`Elegir ícono ${option.label}`}
                                    aria-pressed={selected}
                                    title={option.label}
                                    onClick={() => updateSection(section.id, (current) => current.type === 'benefits' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, icon: option.id } : value) } : current)}
                                    className={cn(
                                      'flex aspect-square min-h-9 items-center justify-center rounded-lg border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900',
                                      selected
                                        ? 'border-zinc-900 bg-zinc-900 text-white shadow-sm'
                                        : 'border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
                                    )}
                                  >
                                    <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                                  </button>
                                );
                              })}
                            </div>
                            <p className="mt-1.5 text-[11px] text-zinc-500">
                              Seleccionado: {getBenefitIconLabel(selectedIcon)}
                              {!item.icon && ' (sugerido)'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={section.items.length >= 8}
                        onClick={() => updateSection(section.id, (current) => current.type === 'benefits' ? { ...current, items: [...current.items, { title: '', description: '' }] } : current)}
                      >
                        <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                        Agregar beneficio
                      </Button>
                      {section.items.length >= 8 && (
                        <span className="text-xs text-zinc-500">Máximo 8 beneficios.</span>
                      )}
                    </div>
                  </div>
                )}
                {section.type === 'contact' && (
                  <>
                    <Field label="Dirección" value={section.address} onChange={(value) => updateSection(section.id, (current) => current.type === 'contact' ? { ...current, address: value } : current)} />
                    <Field label="Horarios" value={section.hours} onChange={(value) => updateSection(section.id, (current) => current.type === 'contact' ? { ...current, hours: value } : current)} />
                    <Field label="Teléfono" value={section.phone} onChange={(value) => updateSection(section.id, (current) => current.type === 'contact' ? { ...current, phone: value } : current)} />
                    <Field label="Email" value={section.email} onChange={(value) => updateSection(section.id, (current) => current.type === 'contact' ? { ...current, email: value } : current)} />
                  </>
                )}
              </div>
            </Card>
          ))}

          <AddSection onAdd={(type) => setContent({ ...content, sections: [...content.sections, createSection(type)] })} />
        </div>

        <aside className="space-y-4 xl:sticky xl:top-6">
          <Card className="overflow-hidden">
            <div className="border-b border-zinc-100 px-4 py-4">
              <SettingsSectionHeader
                icon={BarChart3}
                title="Actividad de la tienda"
                description="Interacción de visitantes con la portada publicada."
                meta={
                  <Select
                    aria-label="Período de métricas"
                    value={metricDays}
                    onChange={(event) => setMetricDays(Number(event.target.value))}
                    className="h-8 w-auto text-xs"
                  >
                    <option value={7}>7 días</option>
                    <option value={30}>30 días</option>
                    <option value={90}>90 días</option>
                  </Select>
                }
              />
            </div>
            <div className="p-4">
              {metricsLoading ? (
                <div className="grid grid-cols-2 gap-2">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-16 rounded-lg" />
                  ))}
                </div>
              ) : metrics ? (
                <dl className="grid grid-cols-2 gap-2">
                  {metricItems.map((item, index) => (
                    <Metric
                      key={item.label}
                      label={item.label}
                      value={item.value}
                      className={index === metricItems.length - 1 ? 'col-span-2' : undefined}
                    />
                  ))}
                </dl>
              ) : (
                <p className="text-xs text-zinc-500">No hay datos para este período.</p>
              )}
            </div>
          </Card>

          <Card className="space-y-3 p-4">
            <SettingsSectionHeader
              icon={Globe}
              title="Publicación"
              description={
                data.hasPublishedContent
                  ? `Revisión ${data.revision} · ${data.publishedAt ? new Date(data.publishedAt).toLocaleString('es-AR') : ''}`
                  : 'Todavía no hay una versión publicada.'
              }
              meta={
                <Badge variant={isDirty ? 'warning' : 'success'}>
                  {isDirty ? 'Borrador con cambios' : 'Sin cambios'}
                </Badge>
              }
            />
            {saveDraft.isSuccess && !isDirty && (
              <Alert variant="success" title="Borrador guardado">
                Los cambios quedaron guardados en el borrador.
              </Alert>
            )}
            {publishDraft.isSuccess && !isDirty && (
              <Alert variant="success" title="Portada publicada">
                La nueva versión ya está visible para los visitantes.
              </Alert>
            )}
            {(saveDraft.error || publishDraft.error || restorePublication.error) && (
              <Alert variant="error" title="No se pudo completar la acción">
                Revisá los datos e intentá nuevamente.
              </Alert>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-zinc-100 px-4 py-4">
              <SettingsSectionHeader
                icon={History}
                title="Historial de publicaciones"
                description="Restaurá una versión anterior al borrador actual."
              />
            </div>
            {history.length === 0 ? (
              <EmptyState
                icon={<History size={18} strokeWidth={1.75} aria-hidden="true" />}
                title="Sin publicaciones"
                description="Cuando publiques la portada, las versiones van a aparecer acá."
                className="py-8"
              />
            ) : (
              <ul className="divide-y divide-zinc-100">
                {history.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900">Revisión {entry.revision}</p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {new Date(entry.publishedAt).toLocaleString('es-AR')}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRestore(entry.revision)}
                      disabled={restorePublication.isPending}
                    >
                      Restaurar borrador
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>

      {previewVisible && (
        <Preview
          content={content}
          tenantName={data.tenant.name}
          slug={data.tenant.slug}
          products={activeProducts}
        />
      )}

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
        title="Cambios sin guardar"
        description="Tenés cambios en el borrador de la portada que no guardaste. Si salís ahora, esos cambios se perderán."
        confirmLabel="Salir sin guardar"
        cancelLabel="Seguir editando"
        variant="danger"
      />
    </div>
  );
}

function Metric({
  label,
  value,
  className,
}: {
  label: string;
  value: number;
  className?: string;
}) {
  return (
    <div className={cn('rounded-lg border border-zinc-100 bg-zinc-50/70 px-3 py-2.5', className)}>
      <dt className="text-[11px] font-medium text-zinc-500">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums tracking-[-0.02em] text-zinc-950">
        {value.toLocaleString('es-AR')}
      </dd>
    </div>
  );
}

function AddSection({ onAdd }: { onAdd: (type: TenantHomeSectionType) => void }) {
  const [type, setType] = useState<TenantHomeSectionType>('categories');
  return (
    <Card className="border border-dashed border-zinc-300 bg-zinc-50/40 shadow-none">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <div className="w-full sm:max-w-xs">
          <FormField label="Nueva sección" htmlFor="add-section-type">
            <Select
              id="add-section-type"
              value={type}
              onChange={(event) => setType(event.target.value as TenantHomeSectionType)}
            >
              {Object.entries(SECTION_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </FormField>
        </div>
        <Button onClick={() => onAdd(type)}>
          <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
          Agregar sección
        </Button>
      </div>
    </Card>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-zinc-700">{label}</span>
      {multiline ? (
        <Textarea value={value} onChange={(event) => onChange(event.target.value)} rows={3} />
      ) : (
        <Input value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  placeholder,
  options,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-zinc-700">{label}</span>
      <Select value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}>
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </Select>
    </label>
  );
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-zinc-700">{label}</span>
      <Input
        type="datetime-local"
        value={value ? value.slice(0, 16) : ''}
        onChange={(event) => onChange(event.target.value ? new Date(event.target.value).toISOString() : null)}
      />
    </label>
  );
}

function Preview({
  content,
  tenantName,
  slug,
  products,
}: {
  content: TenantHomeContent;
  tenantName: string;
  slug: string;
  products: NonNullable<ReturnType<typeof useProducts>['data']>;
}) {
  return (
    <Card className="overflow-hidden" aria-label="Vista previa de portada">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 bg-zinc-50/60 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-zinc-950">Vista previa del borrador</p>
          <p className="mt-0.5 text-xs text-zinc-500">Así se verán las secciones antes de publicar.</p>
        </div>
        <Badge variant="info">Borrador</Badge>
      </div>
      <div className="bg-white">
        <TenantHomeSections
          sections={content.sections}
          tenantName={tenantName}
          tenantSlug={slug}
          products={products}
        />
      </div>
    </Card>
  );
}

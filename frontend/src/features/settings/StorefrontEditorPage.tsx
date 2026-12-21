import { useEffect, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { ArrowDown, ArrowUp, Eye, Globe, Plus, Save, Trash2 } from 'lucide-react';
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
import { Badge } from '@/components/dashboard/ui/Badge';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { describeOperationError } from '@/utils/operationErrors';
import { ImageUploader } from '@/components/dashboard/ui/ImageUploader';
import type {
  TenantHomeContent,
  TenantHomeSection,
  TenantIndustry,
  TenantHomeSectionType,
} from '@/types/storefront';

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

export default function StorefrontEditorPage() {
  const { role } = useAuth();
  const { data, isLoading, error } = useTenantHomeDraft();

  if (role !== 'ADMIN') return <p className="p-6 text-sm text-red-700">No tenés permiso para administrar esta portada.</p>;
  if (isLoading) return <p className="p-6 text-sm text-gray-500">Cargando configuración de portada...</p>;
  if (error || !data) return <p className="p-6 text-sm text-red-700">No se pudo cargar la configuración de la portada.</p>;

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

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase text-gray-500">{data.tenant.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-gray-950">Portada de la tienda</h1>
            {isDirty && <Badge variant="warning">Cambios sin guardar</Badge>}
          </div>
          <p className="mt-2 text-sm text-gray-600">Ordená las secciones. Los visitantes solo ven la última publicación.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setPreviewVisible((visible) => !visible)} className="inline-flex min-h-10 items-center gap-2 border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800">
            <Eye size={16} aria-hidden="true" />{previewVisible ? 'Ocultar vista previa' : 'Vista previa'}
          </button>
          <button type="button" onClick={handleSaveDraft} disabled={!isDirty || saveDraft.isPending || publishDraft.isPending} className="inline-flex min-h-10 items-center gap-2 border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800 disabled:opacity-50">
            <Save size={16} aria-hidden="true" />{saveDraft.isPending ? 'Guardando...' : 'Guardar borrador'}
          </button>
          <button type="button" onClick={() => void handlePublish()} disabled={saveDraft.isPending || publishDraft.isPending} className="inline-flex min-h-10 items-center gap-2 bg-gray-950 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
            <Globe size={16} aria-hidden="true" />{publishDraft.isPending ? 'Publicando...' : 'Publicar'}
          </button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-5">
          <div className="max-w-sm">
            <label htmlFor="industry" className="mb-1.5 block text-sm font-medium text-gray-800">Rubro</label>
            <select id="industry" value={content.industry} onChange={(event) => setContent({ ...content, industry: event.target.value as TenantIndustry })} className="w-full border border-gray-300 bg-white px-3 py-2.5 text-sm">
              {INDUSTRIES.map((industry) => <option key={industry.value} value={industry.value}>{industry.label}</option>)}
            </select>
          </div>

          {content.sections.map((section, index) => (
            <section key={section.id} className="border border-gray-200 bg-white">
              <header className="flex flex-wrap items-center gap-2 border-b border-gray-200 px-4 py-3">
                <h2 className="mr-auto text-sm font-semibold text-gray-900">{SECTION_LABELS[section.type]}</h2>
                <button type="button" aria-label="Mover sección arriba" title="Mover arriba" disabled={index === 0} onClick={() => moveSection(index, -1)} className="p-1.5 text-gray-600 disabled:opacity-30"><ArrowUp size={16} /></button>
                <button type="button" aria-label="Mover sección abajo" title="Mover abajo" disabled={index === content.sections.length - 1} onClick={() => moveSection(index, 1)} className="p-1.5 text-gray-600 disabled:opacity-30"><ArrowDown size={16} /></button>
                <label className="flex items-center gap-2 text-xs text-gray-700">
                  <input type="checkbox" checked={section.enabled} onChange={(event) => updateSection(section.id, (current) => ({ ...current, enabled: event.target.checked }))} />
                  Visible
                </label>
                <button type="button" aria-label="Eliminar sección" title="Eliminar sección" onClick={() => setContent({ ...content, sections: content.sections.filter((item) => item.id !== section.id) })} className="p-1.5 text-gray-500 hover:text-red-700"><Trash2 size={16} /></button>
              </header>
              <div className="grid gap-4 p-4 sm:grid-cols-2">
                {'title' in section && <Field label="Título" value={section.title} onChange={(value) => updateSection(section.id, (current) => ({ ...current, title: value } as TenantHomeSection))} />}
                {section.type === 'hero' && <>
                  <Field label="Texto" value={section.description} multiline onChange={(value) => updateSection(section.id, (current) => current.type === 'hero' ? { ...current, description: value } : current)} />
                  <Field label="Texto CTA" value={section.ctaLabel} onChange={(value) => updateSection(section.id, (current) => current.type === 'hero' ? { ...current, ctaLabel: value } : current)} />
                  <div className="space-y-1.5 sm:col-span-2">
                    <p className="text-xs font-medium text-gray-700">Imagen de portada</p>
                    <ImageUploader
                      value={section.imageUrl}
                      onChange={(value) => updateSection(section.id, (current) => current.type === 'hero' ? { ...current, imageUrl: value } : current)}
                      folder="sections"
                      aspect="video"
                    />
                  </div>
                </>}
                {section.type === 'categories' && (
                  <div className="sm:col-span-2 space-y-3">
                    <p className="text-xs text-gray-500">Los enlaces usan valores disponibles en atributos de productos activos.</p>
                    {section.items.map((item, itemIndex) => (
                      <div key={`${item.attributeKey}-${itemIndex}`} className="space-y-2 rounded-xl border border-gray-200 p-3">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Field label="Etiqueta" value={item.label} onChange={(label) => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, label } : value) } : current)} />
                          <Field label="Texto de apoyo" value={item.description ?? ''} onChange={(description) => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, description } : value) } : current)} />
                        </div>
                        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                          <label className="block text-sm text-gray-700">
                            <span className="mb-1 block text-xs font-medium">Atributo</span>
                            <select value={item.attributeKey} onChange={(event) => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, attributeKey: event.target.value, attributeValue: '' } : value) } : current)} className="w-full border border-gray-300 bg-white px-3 py-2 text-sm">
                              <option value="">Elegí atributo</option>
                              {[...attributeFacets.keys()].sort().map((key) => <option key={key} value={key}>{key}</option>)}
                            </select>
                          </label>
                          <label className="block min-w-0 text-sm text-gray-700">
                            <span className="mb-1 block text-xs font-medium">Valor</span>
                            <select value={item.attributeValue} onChange={(event) => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, attributeValue: event.target.value } : value) } : current)} className="w-full border border-gray-300 bg-white px-3 py-2 text-sm" disabled={!item.attributeKey}>
                              <option value="">Elegí valor</option>
                              {[...(attributeFacets.get(item.attributeKey) ?? [])].sort().map((value) => <option key={value} value={value}>{value}</option>)}
                            </select>
                          </label>
                          <button type="button" aria-label="Eliminar enlace" title="Eliminar enlace" onClick={() => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: current.items.filter((_, i) => i !== itemIndex) } : current)} className="mb-1 self-end p-2 text-gray-500 hover:text-red-700"><Trash2 size={15} /></button>
                        </div>
                      </div>
                    ))}
                    <button type="button" onClick={() => updateSection(section.id, (current) => current.type === 'categories' ? { ...current, items: [...current.items, { label: '', description: '', attributeKey: '', attributeValue: '' }] } : current)} className="text-sm font-medium text-gray-800 underline">Agregar enlace de categoría</button>
                  </div>
                )}
                {section.type === 'featuredProducts' && <div className="sm:col-span-2">
                  <p className="mb-2 text-xs text-gray-500">Solo se guardan productos activos de esta tienda.</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {activeProducts.map((product) => <label key={product.id} className="flex items-start gap-2 border-b border-gray-100 py-2 text-sm text-gray-800">
                      <input type="checkbox" checked={section.productIds.includes(product.id)} onChange={(event) => updateSection(section.id, (current) => current.type === 'featuredProducts' ? { ...current, productIds: event.target.checked ? [...new Set([...current.productIds, product.id])] : current.productIds.filter((id) => id !== product.id) } : current)} />
                      <span>{product.name}</span>
                    </label>)}
                  </div>
                </div>}
                {section.type === 'promotion' && <>
                  <Field label="Descripción" value={section.description} multiline onChange={(value) => updateSection(section.id, (current) => current.type === 'promotion' ? { ...current, description: value } : current)} />
                  <Field label="Texto CTA" value={section.ctaLabel} onChange={(value) => updateSection(section.id, (current) => current.type === 'promotion' ? { ...current, ctaLabel: value } : current)} />
                  <DateField label="Desde" value={section.startsAt} onChange={(value) => updateSection(section.id, (current) => current.type === 'promotion' ? { ...current, startsAt: value } : current)} />
                  <DateField label="Hasta" value={section.endsAt} onChange={(value) => updateSection(section.id, (current) => current.type === 'promotion' ? { ...current, endsAt: value } : current)} />
                  <div className="space-y-1.5 sm:col-span-2">
                    <p className="text-xs font-medium text-gray-700">Imagen de la promoción</p>
                    <ImageUploader
                      value={section.imageUrl}
                      onChange={(value) => updateSection(section.id, (current) => current.type === 'promotion' ? { ...current, imageUrl: value } : current)}
                      folder="sections"
                      aspect="video"
                    />
                  </div>
                </>}
                {section.type === 'benefits' && <div className="sm:col-span-2 space-y-3">
                  {section.items.map((item, itemIndex) => <div key={itemIndex} className="grid gap-2 sm:grid-cols-2">
                    <Field label="Beneficio" value={item.title} onChange={(title) => updateSection(section.id, (current) => current.type === 'benefits' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, title } : value) } : current)} />
                    <Field label="Descripción" value={item.description} onChange={(description) => updateSection(section.id, (current) => current.type === 'benefits' ? { ...current, items: current.items.map((value, i) => i === itemIndex ? { ...value, description } : value) } : current)} />
                  </div>)}
                  <button type="button" onClick={() => updateSection(section.id, (current) => current.type === 'benefits' ? { ...current, items: [...current.items, { title: '', description: '' }] } : current)} className="text-sm font-medium text-gray-800 underline">Agregar beneficio</button>
                </div>}
                {section.type === 'contact' && <>
                  <Field label="Dirección" value={section.address} onChange={(value) => updateSection(section.id, (current) => current.type === 'contact' ? { ...current, address: value } : current)} />
                  <Field label="Horarios" value={section.hours} onChange={(value) => updateSection(section.id, (current) => current.type === 'contact' ? { ...current, hours: value } : current)} />
                  <Field label="Teléfono" value={section.phone} onChange={(value) => updateSection(section.id, (current) => current.type === 'contact' ? { ...current, phone: value } : current)} />
                  <Field label="Email" value={section.email} onChange={(value) => updateSection(section.id, (current) => current.type === 'contact' ? { ...current, email: value } : current)} />
                </>}
              </div>
            </section>
          ))}

          <AddSection onAdd={(type) => setContent({ ...content, sections: [...content.sections, createSection(type)] })} />
        </div>

        <aside className="h-fit space-y-5 border-t border-gray-200 pt-5 lg:sticky lg:top-24 lg:border-t-0 lg:pt-0">
          <section className="border-b border-gray-200 pb-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-gray-900">Actividad de la tienda</h2>
              <select aria-label="Período de métricas" value={metricDays} onChange={(event) => setMetricDays(Number(event.target.value))} className="border border-gray-300 bg-white px-2 py-1 text-xs">
                <option value={7}>7 días</option>
                <option value={30}>30 días</option>
                <option value={90}>90 días</option>
              </select>
            </div>
            {metricsLoading ? <p className="mt-3 text-xs text-gray-500">Cargando métricas...</p> : metrics ? <dl className="mt-3 grid grid-cols-2 gap-3">
              <Metric label="Vistas de portada" value={metrics.totals.HOME_VIEW} />
              <Metric label="Clics a catálogo" value={metrics.totals.CATALOG_CLICK} />
              <Metric label="Categorías" value={metrics.totals.CATEGORY_CLICK} />
              <Metric label="Destacados" value={metrics.totals.FEATURED_PRODUCT_CLICK} />
              <Metric label="WhatsApp" value={metrics.totals.WHATSAPP_CLICK} />
            </dl> : <p className="mt-3 text-xs text-gray-500">No hay datos para este período.</p>}
          </section>
          <section>
            <h2 className="text-sm font-semibold text-gray-900">Publicación</h2>
            <p className="mt-2 text-sm text-gray-600">{data.hasPublishedContent ? `Revisión ${data.revision} · ${data.publishedAt ? new Date(data.publishedAt).toLocaleString('es-AR') : ''}` : 'Todavía no hay una versión publicada.'}</p>
            {saveDraft.isSuccess && !isDirty && <p className="mt-2 text-sm text-emerald-700">Borrador guardado.</p>}
            {publishDraft.isSuccess && !isDirty && <p className="mt-2 text-sm text-emerald-700">Portada publicada.</p>}
            {(saveDraft.error || publishDraft.error || restorePublication.error) && <p className="mt-2 text-sm text-red-700">No se pudo completar la acción. Revisá los datos e intentá nuevamente.</p>}
          </section>
          <section className="border-t border-gray-200 pt-4">
            <h2 className="text-sm font-semibold text-gray-900">Historial de publicaciones</h2>
            {history.length === 0 ? <p className="mt-2 text-sm text-gray-500">Todavía no hay versiones publicadas.</p> : <ul className="mt-3 space-y-3">{history.map((entry) => <li key={entry.id} className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3">
              <span className="text-xs text-gray-600">Revisión {entry.revision}<br />{new Date(entry.publishedAt).toLocaleString('es-AR')}</span>
              <button type="button" onClick={() => handleRestore(entry.revision)} disabled={restorePublication.isPending} className="text-xs font-semibold text-gray-800 underline disabled:opacity-50">Restaurar borrador</button>
            </li>)}</ul>}
          </section>
        </aside>
      </div>

      {previewVisible && <Preview content={content} tenantName={data.tenant.name} slug={data.tenant.slug} products={activeProducts} />}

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

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="border-l-2 border-gray-300 pl-2">
    <dt className="text-[11px] leading-4 text-gray-500">{label}</dt>
    <dd className="mt-0.5 text-lg font-semibold tabular-nums text-gray-950">{value.toLocaleString('es-AR')}</dd>
  </div>;
}

function AddSection({ onAdd }: { onAdd: (type: TenantHomeSectionType) => void }) {
  const [type, setType] = useState<TenantHomeSectionType>('categories');
  return <div className="flex flex-wrap gap-2 border border-dashed border-gray-300 p-4">
    <select value={type} onChange={(event) => setType(event.target.value as TenantHomeSectionType)} className="min-h-10 border border-gray-300 bg-white px-3 text-sm">
      {Object.entries(SECTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
    <button type="button" onClick={() => onAdd(type)} className="inline-flex min-h-10 items-center gap-2 bg-gray-950 px-3 text-sm font-semibold text-white"><Plus size={16} />Agregar sección</button>
  </div>;
}

function Field({ label, value, onChange, multiline = false }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean }) {
  return <label className="block text-sm text-gray-700">
    <span className="mb-1 block text-xs font-medium">{label}</span>
    {multiline ? <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={3} className="w-full border border-gray-300 px-3 py-2 text-sm" /> : <input value={value} onChange={(event) => onChange(event.target.value)} className="w-full border border-gray-300 px-3 py-2 text-sm" />}
  </label>;
}

function DateField({ label, value, onChange }: { label: string; value: string | null; onChange: (value: string | null) => void }) {
  return <label className="block text-sm text-gray-700">
    <span className="mb-1 block text-xs font-medium">{label}</span>
    <input type="datetime-local" value={value ? value.slice(0, 16) : ''} onChange={(event) => onChange(event.target.value ? new Date(event.target.value).toISOString() : null)} className="w-full border border-gray-300 px-3 py-2 text-sm" />
  </label>;
}

function Preview({ content, tenantName, slug, products }: { content: TenantHomeContent; tenantName: string; slug: string; products: NonNullable<ReturnType<typeof useProducts>['data']> }) {
  return <section className="border border-gray-300 bg-white" aria-label="Vista previa de portada">
    <div className="border-b border-gray-200 px-4 py-3 text-xs font-semibold uppercase text-gray-500">Vista previa del borrador</div>
    <TenantHomeSections
      sections={content.sections}
      tenantName={tenantName}
      tenantSlug={slug}
      products={products}
    />
  </section>;
}

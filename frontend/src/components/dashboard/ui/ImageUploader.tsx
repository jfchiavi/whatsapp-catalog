import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { Button } from './Button';
import { Input } from './Field';
import { useUploadImage } from '@/hooks/useUploadImage';
import type { UploadFolder } from '@/services/uploads.api';
import {
  isLocalUploadUrl,
  isValidImageUrlInput,
  resolveAssetUrl,
} from '@/utils/assetUrl';
import { describeOperationError } from '@/utils/operationErrors';
import { cn } from '@/utils/cn';

const ACCEPTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/svg+xml',
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

interface ImageUploaderProps {
  value?: string | null;
  onChange: (value: string | null) => void;
  folder: UploadFolder;
  label?: string;
  name?: string;
  id?: string;
  disabled?: boolean;
  error?: string;
  onBlur?: () => void;
  aspect?: 'square' | 'video' | 'wide';
  fit?: 'cover' | 'contain';
}

const ASPECT_CLASSES: Record<NonNullable<ImageUploaderProps['aspect']>, string> = {
  square: 'aspect-square w-44',
  video: 'aspect-video w-full',
  wide: 'aspect-[16/5] w-full',
};

export function ImageUploader({
  value,
  onChange,
  folder,
  label,
  name,
  id,
  disabled = false,
  error,
  onBlur,
  aspect = 'video',
  fit = 'cover',
}: ImageUploaderProps) {
  const generatedId = useId();
  const inputId = id ?? `image-upload-${generatedId}`;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const { upload, isUploading, progress } = useUploadImage();
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showExternalUrl, setShowExternalUrl] = useState(false);
  const [externalUrl, setExternalUrl] = useState('');

  const displayUrl = localPreview ?? value ?? null;
  const resolvedPreview = displayUrl ? resolveAssetUrl(displayUrl) : null;
  const shownError = localError ?? error;
  const isBlocked = disabled || isUploading;

  const revokePreview = () => {
    if (!previewUrlRef.current) return;
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = null;
  };

  const clearLocalPreview = () => {
    revokePreview();
    setLocalPreview(null);
  };

  useEffect(() => {
    return () => {
      if (previewUrlRef.current && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const handleFile = async (file: File) => {
    if (isBlocked) return;
    setLocalError(null);

    if (!ACCEPTED_MIME_TYPES.has(file.type.toLowerCase())) {
      setLocalError('Formato no permitido. Usá JPG, PNG, WebP o SVG.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setLocalError('La imagen no puede superar los 5 MB.');
      return;
    }
    if (file.size === 0) {
      setLocalError('El archivo está vacío.');
      return;
    }

    clearLocalPreview();
    if (typeof URL.createObjectURL === 'function') {
      try {
        const preview = URL.createObjectURL(file);
        previewUrlRef.current = preview;
        setLocalPreview(preview);
      } catch {
        // Sin preview local; se muestra el progreso y se espera la URL final.
      }
    }

    try {
      const result = await upload(file, folder);
      clearLocalPreview();
      onChange(result.url);
    } catch (uploadError) {
      clearLocalPreview();
      setLocalError(describeOperationError(uploadError, 'No se pudo subir la imagen.'));
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void handleFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isBlocked) return;
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleToggleExternalUrl = () => {
    const next = !showExternalUrl;
    setShowExternalUrl(next);
    setLocalError(null);
    if (next && value && !isLocalUploadUrl(value)) {
      setExternalUrl(value);
    }
  };

  const handleUseExternalUrl = () => {
    const normalized = externalUrl.trim();
    if (!isValidImageUrlInput(normalized)) {
      setLocalError('Ingresá una URL http(s) válida o una ruta /uploads/...');
      return;
    }
    setLocalError(null);
    clearLocalPreview();
    onChange(normalized);
    setShowExternalUrl(false);
    setExternalUrl('');
  };

  const handleRemove = () => {
    if (isBlocked) return;
    setLocalError(null);
    clearLocalPreview();
    onChange(null);
  };

  const openFilePicker = () => {
    if (isBlocked) return;
    setLocalError(null);
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-2">
      {name && <input type="hidden" name={name} value={value ?? ''} />}
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/svg+xml"
        className="sr-only"
        onChange={handleFileInputChange}
        disabled={isBlocked}
        onBlur={onBlur}
        aria-label={label ? `Seleccionar archivo para ${label}` : 'Seleccionar archivo de imagen'}
      />

      {displayUrl ? (
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
          <div
            className={cn(
              'relative flex items-center justify-center overflow-hidden bg-zinc-50',
              ASPECT_CLASSES[aspect]
            )}
          >
            {resolvedPreview ? (
              <img
                src={resolvedPreview}
                alt={label ? `Vista previa de ${label}` : 'Vista previa de imagen'}
                className={cn(
                  'h-full w-full',
                  fit === 'contain' ? 'object-contain p-2' : 'object-cover'
                )}
              />
            ) : (
              <ImagePlus size={24} strokeWidth={1.5} className="text-zinc-400" aria-hidden="true" />
            )}
            {isUploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/45 text-xs font-medium text-white">
                Subiendo imagen...
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 px-3 py-2">
            <p
              className="min-w-0 flex-1 truncate font-mono text-[11px] text-zinc-500"
              title={value ?? undefined}
            >
              {value ?? 'Subiendo imagen...'}
            </p>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openFilePicker}
                loading={isUploading}
                disabled={isBlocked}
              >
                Reemplazar
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemove}
                disabled={isBlocked}
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                Quitar
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragEnter={(event) => {
            event.preventDefault();
            if (!isBlocked) setIsDragging(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={cn(
            'flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition',
            isDragging
              ? 'border-zinc-400 bg-zinc-100'
              : 'border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 hover:bg-zinc-50'
          )}
        >
          <div className="flex size-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500">
            <Upload size={17} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-sm font-medium text-zinc-800">
            Arrastrá una imagen o elegí un archivo
          </p>
          <p className="mt-1 text-xs text-zinc-500">JPG, PNG, WebP o SVG · Máximo 5 MB</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={openFilePicker}
            loading={isUploading}
            disabled={isBlocked}
          >
            Elegir archivo
          </Button>
        </div>
      )}

      {isUploading && (
        <div className="space-y-1" role="status" aria-live="polite">
          <div className="flex justify-between text-[11px] text-zinc-500">
            <span>Subiendo imagen...</span>
            <span className="tabular-nums">{progress}%</span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-zinc-100"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div
              className="h-full rounded-full bg-zinc-900 transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleToggleExternalUrl}
          className="text-xs font-medium text-zinc-500 underline underline-offset-2 transition hover:text-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          aria-expanded={showExternalUrl}
        >
          {showExternalUrl ? 'Ocultar URL externa' : 'Pegar URL externa'}
        </button>
      </div>

      {showExternalUrl && (
        <div className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1 space-y-1">
            <Input
              value={externalUrl}
              onChange={(event) => setExternalUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  handleUseExternalUrl();
                }
              }}
              placeholder="https://..."
              aria-label="URL externa de imagen"
              disabled={isBlocked}
            />
            <p className="text-[11px] text-zinc-500">Acepta http(s) o rutas /uploads/...</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleUseExternalUrl}
            disabled={isBlocked}
          >
            Usar URL
          </Button>
        </div>
      )}

      {shownError && (
        <p role="alert" className="text-xs text-red-600">
          {shownError}
        </p>
      )}
    </div>
  );
}

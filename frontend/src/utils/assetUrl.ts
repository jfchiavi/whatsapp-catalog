export const isLocalUploadUrl = (url?: string | null): boolean =>
  Boolean(url && url.trim().startsWith('/uploads/'));

const LOCAL_UPLOAD_PATH_REGEX = /^\/uploads\/[A-Za-z0-9][A-Za-z0-9/_-]*\.[A-Za-z0-9]+$/;

export const isValidImageUrlInput = (value: string): boolean => {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;

  if (trimmed.startsWith('/uploads/')) {
    if (
      trimmed.includes('..') ||
      trimmed.includes('//') ||
      trimmed.includes('\\') ||
      trimmed.includes('\0')
    ) {
      return false;
    }
    return LOCAL_UPLOAD_PATH_REGEX.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const resolveAssetUrl = (
  url?: string | null,
  options: { apiBaseUrl?: string; origin?: string } = {}
): string => {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (!isLocalUploadUrl(trimmed)) return trimmed;

  const apiBaseUrl = options.apiBaseUrl ?? import.meta.env.VITE_API_URL ?? '';
  if (/^https?:\/\//i.test(apiBaseUrl)) {
    try {
      const parsed = new URL(apiBaseUrl);
      return `${parsed.origin}${trimmed}`;
    } catch {
      return trimmed;
    }
  }

  const origin =
    options.origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  if (!origin) return trimmed;

  try {
    return new URL(trimmed, origin).toString();
  } catch {
    return trimmed;
  }
};

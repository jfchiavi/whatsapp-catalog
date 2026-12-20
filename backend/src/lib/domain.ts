const SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:\/\//i;
const HOST_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

const extractHostname = (input: string): string => {
  let value = input.trim().toLowerCase();
  if (!value) return '';

  value = value.replace(SCHEME_PREFIX, '');
  if (value.startsWith('//')) value = value.slice(2);

  const boundary = value.search(/[/?#]/);
  if (boundary !== -1) value = value.slice(0, boundary);

  if (value.includes('@') || value.startsWith('[')) return '';

  const portSeparator = value.indexOf(':');
  if (portSeparator !== -1) value = value.slice(0, portSeparator);

  if (value.endsWith('.')) value = value.slice(0, -1);
  return value;
};

export const normalizeHostname = (input: string): string | null => {
  if (typeof input !== 'string') return null;
  const candidate = extractHostname(input);
  if (!candidate || candidate.length > 253) return null;

  const labels = candidate.split('.');
  if (labels.some((label) => !HOST_LABEL_REGEX.test(label))) return null;

  return candidate;
};

export const normalizeTenantDomain = (input: string | null | undefined): string | null => {
  if (input === null || input === undefined) return null;
  if (typeof input !== 'string') return null;
  if (!input.trim()) return null;

  const hostname = normalizeHostname(input);
  if (!hostname || !hostname.includes('.')) return null;
  return hostname;
};

export const getMainDomain = (): string | null => {
  const configured = process.env.MAIN_DOMAIN?.trim();
  if (!configured) return null;
  return normalizeHostname(configured);
};

export const isMainPlatformHost = (host: string, mainDomain: string): boolean =>
  host === mainDomain || host === `www.${mainDomain}`;

export const extractSubdomainSlug = (host: string, mainDomain: string): string | null => {
  const suffix = `.${mainDomain}`;
  if (!host.endsWith(suffix)) return null;

  const slug = host.slice(0, -suffix.length);
  if (!slug || slug.includes('.') || slug === 'www') return null;
  if (!HOST_LABEL_REGEX.test(slug)) return null;

  return slug;
};

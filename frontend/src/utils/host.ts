export type HostMode = 'platform' | 'subdomain' | 'custom-domain';

const SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:\/\//i;
const HOST_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export const normalizeHost = (hostname: string): string => {
  let value = (hostname || '').trim().toLowerCase();
  if (!value) return '';

  value = value.replace(SCHEME_PREFIX, '');
  if (value.startsWith('//')) value = value.slice(2);

  const boundary = value.search(/[/?#]/);
  if (boundary !== -1) value = value.slice(0, boundary);

  const colon = value.indexOf(':');
  if (colon !== -1) value = value.slice(0, colon);

  if (value.endsWith('.')) value = value.slice(0, -1);
  return value;
};

export const getMainDomain = (): string => normalizeHost(import.meta.env.VITE_MAIN_DOMAIN ?? '');

export const isLocalHost = (hostname: string): boolean => {
  const host = normalizeHost(hostname);
  return host === 'localhost' || host === '127.0.0.1';
};

const isValidHostname = (host: string): boolean => {
  if (!host || host.length > 253) return false;
  return host.split('.').every((label) => HOST_LABEL_REGEX.test(label));
};

export const getHostMode = (
  hostname = typeof window === 'undefined' ? '' : window.location.hostname,
  mainDomain = getMainDomain()
): HostMode => {
  const host = normalizeHost(hostname);
  if (!host || !isValidHostname(host)) return 'platform';
  if (isLocalHost(host)) return 'platform';

  const main = normalizeHost(mainDomain);
  if (!main || !isValidHostname(main)) return 'platform';
  if (host === main || host === `www.${main}`) return 'platform';
  if (host.endsWith(`.${main}`)) return 'subdomain';
  return 'custom-domain';
};

export const isTenantHostMode = (mode: HostMode): boolean => mode !== 'platform';

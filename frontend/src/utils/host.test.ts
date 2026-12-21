import { describe, expect, it } from 'vitest';
import { getHostMode, isTenantHostMode, normalizeHost } from './host';

describe('host utilities', () => {
  it('normalizes hostnames with protocol, port, path and trailing dot', () => {
    expect(normalizeHost('  HTTPS://Demo.Plataforma.COM:443/bo/demo?x=1  ')).toBe(
      'demo.plataforma.com'
    );
    expect(normalizeHost('mi-tienda.com.')).toBe('mi-tienda.com');
    expect(normalizeHost('')).toBe('');
  });

  it('keeps localhost, main domain and www as platform mode', () => {
    expect(getHostMode('localhost', 'tuplataforma.com')).toBe('platform');
    expect(getHostMode('127.0.0.1', 'tuplataforma.com')).toBe('platform');
    expect(getHostMode('tuplataforma.com', 'tuplataforma.com')).toBe('platform');
    expect(getHostMode('www.tuplataforma.com', 'tuplataforma.com')).toBe('platform');
    expect(getHostMode('tuplataforma.com:3000', 'https://tuplataforma.com/')).toBe('platform');
  });

  it('detects subdomains of the main domain', () => {
    const mode = getHostMode('demo.tuplataforma.com', 'tuplataforma.com');
    expect(mode).toBe('subdomain');
    expect(isTenantHostMode(mode)).toBe(true);
  });

  it('treats any other hostname as a custom domain', () => {
    const mode = getHostMode('tienda.example.com', 'tuplataforma.com');
    expect(mode).toBe('custom-domain');
    expect(isTenantHostMode(mode)).toBe(true);
  });

  it('falls back to platform mode when the main domain is missing or invalid', () => {
    expect(getHostMode('demo.tuplataforma.com', '')).toBe('platform');
    expect(getHostMode('bad host', 'tuplataforma.com')).toBe('platform');
  });
});

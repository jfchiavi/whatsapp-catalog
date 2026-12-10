import { describe, expect, it } from 'vitest';
import {
  formatMoney,
  getCurrencyDecimals,
  normalizeCurrencyCode,
  roundMoney,
} from '../src/lib/money';
import { normalizePhone } from '../src/lib/phone';

describe('money', () => {
  it('normalizes currency codes and resolves decimals', () => {
    expect(normalizeCurrencyCode(' bob ')).toBe('BOB');
    expect(getCurrencyDecimals('BOB')).toBe(2);
    expect(getCurrencyDecimals('ARS')).toBe(2);
    expect(getCurrencyDecimals('CLP')).toBe(0);
  });

  it('rounds according to the currency decimals', () => {
    expect(roundMoney(10.555, 'BOB')).toBe(10.56);
    expect(roundMoney(10.555, 'CLP')).toBe(11);
    expect(roundMoney(Number.NaN, 'BOB')).toBe(0);
  });

  it('formats amounts with the currency and locale', () => {
    const bob = formatMoney(1234.5, { currencyCode: 'BOB', locale: 'es-BO' });
    const ars = formatMoney(1234.5, { currencyCode: 'ARS', locale: 'es-AR' });

    expect(bob).toContain('1.234,50');
    expect(bob).toContain('Bs');
    expect(ars).toContain('1.234,50');
    expect(ars).toContain('$');
  });
});

describe('phone', () => {
  it('keeps numbers that already include the country prefix', () => {
    expect(normalizePhone('+591 74103444', '+591')).toBe('59174103444');
  });

  it('adds the prefix and strips leading zeros', () => {
    expect(normalizePhone('074103444', '+591')).toBe('59174103444');
    expect(normalizePhone('11 1234-5678', '+54')).toBe('541112345678');
  });

  it('returns an empty string when there are no digits', () => {
    expect(normalizePhone('', '+591')).toBe('');
    expect(normalizePhone(null, '+591')).toBe('');
  });
});

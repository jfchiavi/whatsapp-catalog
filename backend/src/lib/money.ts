const CURRENCY_DECIMALS: Record<string, number> = {
  BOB: 2,
  ARS: 2,
  USD: 2,
  EUR: 2,
  BRL: 2,
  PEN: 2,
  COP: 2,
  MXN: 2,
  CLP: 0,
};

export const normalizeCurrencyCode = (currencyCode: string): string =>
  (currencyCode || 'BOB').trim().toUpperCase();

export const getCurrencyDecimals = (currencyCode: string): number => {
  const code = normalizeCurrencyCode(currencyCode);
  if (CURRENCY_DECIMALS[code] !== undefined) {
    return CURRENCY_DECIMALS[code];
  }

  try {
    return (
      new Intl.NumberFormat('en', {
        style: 'currency',
        currency: code,
      }).resolvedOptions().maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
};

export const roundMoney = (value: number, currencyCode = 'BOB'): number => {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** getCurrencyDecimals(currencyCode);
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

/**
 * Convierte un importe decimal a unidades menores (centavos), el formato que
 * exigen las APIs fiscales como ARCA.
 */
export const toMinorUnits = (value: number, currencyCode = 'ARS'): number => {
  const factor = 10 ** getCurrencyDecimals(currencyCode);
  const safe = Number.isFinite(value) ? value : 0;
  return Math.round(safe * factor + Number.EPSILON);
};

export const formatMoney = (
  value: number,
  options: {
    currencyCode?: string;
    locale?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  } = {}
): string => {
  const currencyCode = normalizeCurrencyCode(options.currencyCode ?? 'BOB');
  const locale = options.locale ?? 'es-BO';
  const decimals = getCurrencyDecimals(currencyCode);
  const amount = Number.isFinite(value) ? value : 0;

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: options.minimumFractionDigits ?? decimals,
    maximumFractionDigits: options.maximumFractionDigits ?? decimals,
  }).format(amount);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** Lee `taxMetadata.arca.vatRate` (IVA por línea para facturas ARCA clase B). */
export const readArcaVatRate = (
  taxMetadata: Record<string, unknown> | null | undefined
): string => {
  if (!isRecord(taxMetadata)) return '';
  const arca = taxMetadata.arca;
  if (!isRecord(arca)) return '';
  return arca.vatRate === undefined || arca.vatRate === null ? '' : String(arca.vatRate);
};

/** Escribe (o limpia, con valor vacío) `taxMetadata.arca.vatRate`. */
export const withArcaVatRate = (
  taxMetadata: Record<string, unknown> | null | undefined,
  vatRate: string
): Record<string, unknown> | null => {
  const base = isRecord(taxMetadata) ? { ...taxMetadata } : {};
  const arca = isRecord(base.arca) ? { ...base.arca } : {};

  if (vatRate.trim() === '') {
    delete arca.vatRate;
  } else {
    arca.vatRate = Number(vatRate);
  }

  if (Object.keys(arca).length > 0) {
    base.arca = arca;
  } else {
    delete base.arca;
  }

  return Object.keys(base).length > 0 ? base : null;
};

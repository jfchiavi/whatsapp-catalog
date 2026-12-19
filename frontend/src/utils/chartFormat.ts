export const truncateLabel = (value: string, maxLength = 18) =>
  value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;

export const createCompactMoneyFormatter = (
  locale: string,
  currencyCode: string
) => {
  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currencyCode,
    notation: 'compact',
    maximumFractionDigits: 1,
  });
  return (value: number) => formatter.format(Number.isFinite(value) ? value : 0);
};

export const normalizePhone = (value: string | null | undefined, phonePrefix: string): string => {
  const digits = (value ?? '').replace(/\D/g, '');
  if (!digits) return '';

  const prefixDigits = (phonePrefix ?? '').replace(/\D/g, '');
  if (!prefixDigits || digits.startsWith(prefixDigits)) {
    return digits;
  }

  return `${prefixDigits}${digits.replace(/^0+/, '')}`;
};

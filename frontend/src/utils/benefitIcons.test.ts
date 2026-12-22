import { describe, expect, it } from 'vitest';
import {
  BENEFIT_ICON_OPTIONS,
  getBenefitIcon,
  resolveBenefitIconId,
  suggestBenefitIconId,
} from './benefitIcons';

describe('benefit icons', () => {
  it('offers exactly 10 benefit icon options with unique ids', () => {
    expect(BENEFIT_ICON_OPTIONS).toHaveLength(10);
    expect(new Set(BENEFIT_ICON_OPTIONS.map((option) => option.id)).size).toBe(10);
  });

  it('prefers the explicitly selected icon over title suggestions', () => {
    expect(resolveBenefitIconId('truck', 'Atención personalizada', 0)).toBe('truck');
    expect(getBenefitIcon('truck', 'Atención personalizada', 0)).toBe(
      BENEFIT_ICON_OPTIONS.find((option) => option.id === 'truck')?.icon
    );
  });

  it('suggests icons from the benefit title and falls back by index', () => {
    expect(suggestBenefitIconId('Envío gratis', 0)).toBe('truck');
    expect(suggestBenefitIconId('Pago en cuotas', 0)).toBe('credit-card');
    expect(suggestBenefitIconId('Atención por WhatsApp', 0)).toBe('message-circle');
    expect(suggestBenefitIconId('Beneficio sin palabra clave', 1)).toBe('credit-card');
  });

  it('falls back safely for unknown stored icon ids', () => {
    expect(resolveBenefitIconId('unknown-icon', 'Envío express', 0)).toBe('truck');
    expect(resolveBenefitIconId(undefined, 'Descuento especial', 0)).toBe('badge-percent');
  });
});

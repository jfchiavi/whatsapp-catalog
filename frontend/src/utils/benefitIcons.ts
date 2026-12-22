import {
  BadgeCheck,
  BadgePercent,
  CreditCard,
  Headphones,
  MessageCircle,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  type LucideIcon,
} from 'lucide-react';
import type { TenantBenefitIcon } from '@/types/storefront';

export interface BenefitIconOption {
  id: TenantBenefitIcon;
  label: string;
  icon: LucideIcon;
}

export const BENEFIT_ICON_OPTIONS: BenefitIconOption[] = [
  { id: 'shopping-bag', label: 'Compra', icon: ShoppingBag },
  { id: 'truck', label: 'Envío', icon: Truck },
  { id: 'credit-card', label: 'Pago', icon: CreditCard },
  { id: 'headphones', label: 'Atención', icon: Headphones },
  { id: 'shield-check', label: 'Garantía', icon: ShieldCheck },
  { id: 'package-check', label: 'Stock', icon: PackageCheck },
  { id: 'badge-percent', label: 'Descuento', icon: BadgePercent },
  { id: 'message-circle', label: 'WhatsApp', icon: MessageCircle },
  { id: 'sparkles', label: 'Calidad', icon: Sparkles },
  { id: 'badge-check', label: 'Confianza', icon: BadgeCheck },
];

export const BENEFIT_ICON_IDS = BENEFIT_ICON_OPTIONS.map((option) => option.id);

const BENEFIT_ICON_COMPONENTS = Object.fromEntries(
  BENEFIT_ICON_OPTIONS.map((option) => [option.id, option.icon])
) as Record<TenantBenefitIcon, LucideIcon>;

const FALLBACK_BENEFIT_ICON_IDS: TenantBenefitIcon[] = [
  'truck',
  'credit-card',
  'headphones',
  'shield-check',
  'package-check',
  'message-circle',
];

const BENEFIT_ICON_LABELS = Object.fromEntries(
  BENEFIT_ICON_OPTIONS.map((option) => [option.id, option.label])
) as Record<TenantBenefitIcon, string>;

export const isBenefitIconId = (value: unknown): value is TenantBenefitIcon =>
  typeof value === 'string' && (BENEFIT_ICON_IDS as string[]).includes(value);

export const getBenefitIconLabel = (id: TenantBenefitIcon): string =>
  BENEFIT_ICON_LABELS[id];

export function suggestBenefitIconId(title: string, index: number): TenantBenefitIcon {
  const normalized = title.toLowerCase();
  if (/compra|cliente|primera/.test(normalized)) return 'shopping-bag';
  if (/descuento|oferta|promoci|promo|%|off/.test(normalized)) return 'badge-percent';
  if (/env[ií]o|entrega|despacho|log[ií]stica/.test(normalized)) return 'truck';
  if (/financ|cuota|pago|tarjeta/.test(normalized)) return 'credit-card';
  if (/whatsapp/.test(normalized)) return 'message-circle';
  if (/atenci|asesor|personal/.test(normalized)) return 'headphones';
  if (/garant|calidad|confianza/.test(normalized)) return 'shield-check';
  if (/retiro|stock|inmediat|disponib/.test(normalized)) return 'package-check';
  return FALLBACK_BENEFIT_ICON_IDS[index % FALLBACK_BENEFIT_ICON_IDS.length];
}

export function resolveBenefitIconId(
  iconId: string | null | undefined,
  title: string,
  index: number
): TenantBenefitIcon {
  if (isBenefitIconId(iconId)) return iconId;
  return suggestBenefitIconId(title, index);
}

export function getBenefitIcon(
  iconId: string | null | undefined,
  title: string,
  index: number
): LucideIcon {
  return BENEFIT_ICON_COMPONENTS[resolveBenefitIconId(iconId, title, index)];
}

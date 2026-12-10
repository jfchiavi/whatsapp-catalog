import { useTenant } from '@/app/providers/TenantProvider';
import { useAuthStore } from '@/store/auth.store';
import { roundMoney, formatMoney } from '@/utils/money';

type MoneyOverride = {
  currencyCode?: string | null;
  locale?: string | null;
};

export const useMoney = () => {
  const { tenant } = useTenant();
  const user = useAuthStore((state) => state.user);

  const currencyCode =
    tenant?.currencyCode ??
    user?.currencyCode ??
    user?.tenant?.currencyCode ??
    'BOB';
  const locale =
    tenant?.locale ?? user?.locale ?? user?.tenant?.locale ?? 'es-BO';

  const format = (value: number, override?: MoneyOverride) =>
    formatMoney(value, {
      currencyCode: override?.currencyCode ?? currencyCode,
      locale: override?.locale ?? locale,
    });

  return {
    currencyCode,
    locale,
    format,
    round: (value: number) => roundMoney(value, currencyCode),
  };
};

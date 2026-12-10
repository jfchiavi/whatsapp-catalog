export type PaymentGatewayType = 'LIBELULA' | 'CUCU' | 'MERCADO_PAGO';

export type BillingProviderType = 'FACTELEC' | 'LIBELULA_NATIVE' | 'ARCA';

export interface CountryData {
  code: string;
  slug: string;
  name: string;
  defaultCurrencyCode: string;
  supportedCurrencies: string[];
  locale: string;
  timezone: string;
  phonePrefix: string;
  supportedPaymentGateways: PaymentGatewayType[];
  supportedBillingProviders: BillingProviderType[];
  active: boolean;
  _count?: {
    tenants: number;
  };
}

export interface TenantLocation {
  countryCode: string;
  countrySlug: string;
  countryName: string;
  currencyCode: string;
  locale: string;
  timezone: string;
  phonePrefix: string;
}

import {
  hasBillingStrategy,
  hasPaymentStrategy,
  registerBillingStrategy,
  registerPaymentStrategy,
} from './payment-strategy';
import { LibelulaPaymentStrategy } from './libelula-payment.strategy';
import { MercadoPagoPaymentStrategy } from './mercadopago-payment.strategy';
import { FactElecBillingStrategy } from './factelec-billing.strategy';
import { ArcaBillingStrategy } from './arca-billing.strategy';

let registered = false;

// Idempotente y no pisa estrategias ya registradas (los tests registran fakes).
export const registerBuiltinStrategies = (): void => {
  if (registered) return;
  if (!hasPaymentStrategy('LIBELULA')) {
    registerPaymentStrategy('LIBELULA', new LibelulaPaymentStrategy());
  }
  if (!hasPaymentStrategy('MERCADO_PAGO')) {
    registerPaymentStrategy('MERCADO_PAGO', new MercadoPagoPaymentStrategy());
  }
  if (!hasBillingStrategy('FACTELEC')) {
    registerBillingStrategy('FACTELEC', new FactElecBillingStrategy());
  }
  if (!hasBillingStrategy('ARCA')) {
    registerBillingStrategy('ARCA', new ArcaBillingStrategy());
  }
  registered = true;
};

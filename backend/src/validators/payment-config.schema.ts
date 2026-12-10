import { z } from 'zod';

export const paymentGatewaySchema = z.enum(['LIBELULA', 'CUCU', 'MERCADO_PAGO']);

export const billingProviderSchema = z.enum(['FACTELEC', 'LIBELULA_NATIVE', 'ARCA']);

export const paymentConfigInputSchema = z.object({
  gateway: paymentGatewaySchema,
  appkey: z.string().min(8).max(512).optional(),
  credentials: z
    .record(z.string().min(1).max(64), z.string().min(1).max(2048))
    .refine((value) => Object.keys(value).length <= 20, {
      message: 'Too many credential entries',
    })
    .optional(),
  isActive: z.boolean().default(true),
});

export const billingConfigInputSchema = z.object({
  provider: billingProviderSchema,
  isEnabled: z.boolean(),
  // ARCA guarda certificado y clave privada PEM, más largos que una appkey.
  credentials: z
    .record(
      z.string().min(1).max(64),
      z.string().min(1).max(8192)
    )
    .refine((value) => Object.keys(value).length <= 20, {
      message: 'Too many credential entries',
    })
    .optional(),
});

export type PaymentConfigInput = z.infer<typeof paymentConfigInputSchema>;
export type BillingConfigInput = z.infer<typeof billingConfigInputSchema>;

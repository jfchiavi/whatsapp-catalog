import { z } from 'zod';

export const countryCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{2}$/, 'Country code must be a 2-letter ISO code')
  .transform((value) => value.toUpperCase());

export const countrySlugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]+$/, 'Country slug must be lowercase alphanumeric with hyphens');

export const currencyCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{3}$/, 'Currency code must be a 3-letter ISO code')
  .transform((value) => value.toUpperCase());

export const localeSchema = z.string().trim().min(2).max(35);

export const timezoneSchema = z.string().trim().min(1).max(64);

export const optionalCountryCodeSchema = countryCodeSchema.optional();
export const optionalCurrencyCodeSchema = currencyCodeSchema.nullable().optional();
export const optionalLocaleSchema = localeSchema.nullable().optional();
export const optionalTimezoneSchema = timezoneSchema.nullable().optional();

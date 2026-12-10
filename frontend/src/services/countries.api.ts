import { api } from './api';
import type { CountryData } from '@/types/country';

export const fetchCountries = async (): Promise<CountryData[]> => {
  const { data } = await api.get('/countries');
  return data;
};

export const fetchCountryBySlug = async (slug: string): Promise<CountryData> => {
  const { data } = await api.get(`/countries/${encodeURIComponent(slug)}`);
  return data;
};

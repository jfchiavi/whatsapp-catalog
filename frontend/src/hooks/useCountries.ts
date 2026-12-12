import { useQuery } from '@tanstack/react-query';
import { fetchCountries, fetchCountryBySlug } from '@/services/countries.api';

export const useCountries = () => {
  return useQuery({
    queryKey: ['countries'],
    queryFn: fetchCountries,
    staleTime: 300000,
  });
};

export const useCountry = (slug?: string) => {
  return useQuery({
    queryKey: ['country', slug],
    queryFn: () => fetchCountryBySlug(slug!),
    enabled: Boolean(slug),
    retry: false,
    staleTime: 300000,
  });
};

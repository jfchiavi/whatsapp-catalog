import { useQuery } from '@tanstack/react-query';
import { fetchCountries } from '@/services/countries.api';

export const useCountries = () => {
  return useQuery({
    queryKey: ['countries'],
    queryFn: fetchCountries,
    staleTime: 300000,
  });
};

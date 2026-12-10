import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Globe } from 'lucide-react';
import { fetchCountries } from '@/services/countries.api';

/**
 * Portada de la plataforma: selector de países. Cada país abre su marketplace,
 * que solo muestra productos de tenants activos de ese país.
 */
export default function PlatformHome() {
  const { data: countries, isLoading, error } = useQuery({
    queryKey: ['countries'],
    queryFn: fetchCountries,
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold text-gray-900">Comprá en tu país</h1>
          <p className="mt-2 text-gray-600">
            Elegí un país para ver las tiendas y productos disponibles.
          </p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-10">
        {isLoading && <p className="text-center text-gray-500">Cargando países...</p>}
        {error && (
          <p className="text-center text-red-600">No se pudieron cargar los países</p>
        )}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {countries?.map((country) => (
            <Link
              key={country.code}
              to={`/${country.slug}`}
              className="group rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition hover:border-gray-900 hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-700">
                  <Globe size={20} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-gray-950 group-hover:text-black">
                    {country.name}
                  </h2>
                  <p className="text-sm text-gray-500">
                    {country.defaultCurrencyCode} · {country._count?.tenants ?? 0} tiendas
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm font-medium text-blue-600">
                Ver productos →
              </p>
            </Link>
          ))}
        </div>

        {countries?.length === 0 && (
          <p className="text-center text-gray-500">No hay países disponibles todavía.</p>
        )}
      </main>
    </div>
  );
}

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getMarketplaceProducts, type MarketplaceProduct } from '@/services/marketplace.api';
import { fetchCountryBySlug } from '@/services/countries.api';
import { useMoney } from '@/hooks/useMoney';

export default function Marketplace() {
  const { countrySlug } = useParams();
  const [searchQuery, setSearchQuery] = useState('');

  const {
    data: country,
    isLoading: countryLoading,
    error: countryError,
  } = useQuery({
    queryKey: ['country', countrySlug],
    queryFn: () => fetchCountryBySlug(countrySlug!),
    enabled: !!countrySlug,
    retry: false,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['marketplace-products', searchQuery, countrySlug],
    queryFn: () =>
      getMarketplaceProducts({ q: searchQuery || undefined, country: countrySlug }),
    enabled: !!countrySlug,
  });

  if (countrySlug && countryLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-sm text-gray-500">Cargando productos...</p>
      </div>
    );
  }

  if (countrySlug && (countryError || !country)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold text-gray-950">País no encontrado</h1>
          <p className="mt-2 text-sm text-gray-600">
            El país solicitado no existe o no está activo.
          </p>
          <Link to="/" className="mt-4 inline-block text-sm text-blue-600 underline">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center gap-3 text-sm text-gray-500">
            <Link to="/" className="hover:text-gray-900">
              Inicio
            </Link>
            {country && <span aria-hidden="true">/</span>}
            {country && <span className="font-medium text-gray-900">{country.name}</span>}
          </div>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">
            {country ? `Productos en ${country.name}` : 'Marketplace'}
          </h1>
          <p className="mt-2 text-gray-600">Encuentra productos de múltiples tiendas</p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <input
            type="text"
            placeholder="Buscar productos..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full md:w-96 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {isLoading && <p className="text-center">Cargando productos...</p>}
        {error && <p className="text-center text-red-600">Error al cargar productos</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {data?.products?.map((product) => (
            <MarketplaceProductCard key={product.id} product={product} />
          ))}
        </div>

        {data?.products?.length === 0 && (
          <p className="text-center text-gray-500">No se encontraron productos</p>
        )}
      </main>
    </div>
  );
}

function MarketplaceProductCard({ product }: { product: MarketplaceProduct }) {
  const { format } = useMoney();
  const currencyCode = product.tenant.currencyCode ?? product.tenant.country.defaultCurrencyCode;
  const locale = product.tenant.locale ?? product.tenant.country.locale;
  const storePath = `/${product.tenant.country.slug}/${product.tenant.slug}`;

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
      <Link to={`${storePath}/product/${product.id}`}>
        <img
          src={product.imageUrl || "https://picsum.photos/400/300"}
          alt={product.name}
          className="w-full h-48 object-cover"
        />
      </Link>
      <div className="p-4">
        <div className="flex items-center gap-2 mb-2">
          {product.tenant.logoUrl ? (
            <img
              src={product.tenant.logoUrl}
              alt={product.tenant.name}
              className="w-6 h-6 rounded-full"
            />
          ) : (
            <div
              className="w-6 h-6 rounded-full"
              style={{ backgroundColor: product.tenant.primaryColor }}
            />
          )}
          <Link
            to={storePath}
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            {product.tenant.name}
          </Link>
        </div>
        <Link to={`${storePath}/product/${product.id}`}>
          <h3 className="font-semibold text-gray-900 hover:text-blue-600">
            {product.name}
          </h3>
        </Link>
        {product.variants?.length > 0 && (
          <p className="mt-2 text-lg font-bold text-gray-900">
            {format(product.variants[0].price, { currencyCode, locale })}
          </p>
        )}
        {product.variants?.length > 1 && (
          <p className="text-sm text-gray-500">
            {product.variants.length} opciones disponibles
          </p>
        )}
      </div>
    </div>
  );
}

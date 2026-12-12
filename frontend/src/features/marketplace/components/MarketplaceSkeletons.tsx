export function MarketplaceGridSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-label="Cargando productos"
      role="status"
    >
      {Array.from({ length: 8 }).map((_, index) => (
        <div
          key={index}
          className="animate-pulse overflow-hidden rounded-2xl border border-black/8 bg-white"
        >
          <div className="aspect-[4/5] bg-zinc-100" />
          <div className="p-4">
            <div className="h-3 w-2/5 rounded bg-zinc-100" />
            <div className="mt-3 h-4 w-full rounded bg-zinc-100" />
            <div className="mt-2 h-4 w-3/4 rounded bg-zinc-100" />
            <div className="mt-6 h-6 w-1/2 rounded bg-zinc-100" />
            <div className="mt-4 h-3 w-1/3 rounded bg-zinc-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

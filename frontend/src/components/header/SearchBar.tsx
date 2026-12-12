import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import { useSearch } from "../../hooks/useSearch";
import { SearchDropdown } from "./SearchDropdown";

interface SearchBarProps {
  storePath?: string;
  autoFocus?: boolean;
  variant?: "default" | "catalog";
}

export const SearchBar = ({ storePath, autoFocus = false, variant = "default" }: SearchBarProps) => {
  const nav = useNavigate();
  const [searchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    query,
    setQuery,
    open,
    setOpen,
    results,
    history,
    saveHistory,
  } = useSearch(searchParams.get("q") ?? "");

  const catalogPath = storePath ? `${storePath}/catalogo` : "/catalogo";

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open, setOpen]);

  const submit = (value: string) => {
    const term = value.trim();
    if (!term) return;
    saveHistory(term);
    setQuery(term);
    setOpen(false);
    nav(`${catalogPath}?q=${encodeURIComponent(term)}`);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submit(query);
        }}
        className={`flex items-center gap-2 px-4 transition ${
          variant === "catalog"
            ? "h-12 rounded-xl border border-white/30 bg-white shadow-sm focus-within:ring-2 focus-within:ring-white/50"
            : "h-11 rounded-full border border-black/10 bg-tenant-surface/80 focus-within:border-tenant-primary focus-within:bg-white focus-within:ring-2 focus-within:ring-tenant-primary/15"
        }`}
      >
        <Search size={17} strokeWidth={1.75} className="shrink-0 text-tenant-ink/45" aria-hidden="true" />
        <input
          value={query}
          autoFocus={autoFocus}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
          aria-label="Buscar productos"
          placeholder="Buscar en la tienda..."
          className="min-w-0 flex-1 bg-transparent text-sm text-tenant-ink outline-none placeholder:text-tenant-ink/40"
        />

        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setOpen(false);
            }}
            aria-label="Limpiar búsqueda"
            className="flex size-6 shrink-0 items-center justify-center rounded-full text-tenant-ink/40 transition hover:bg-black/5 hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
          >
            <X size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </form>

      {open && (
        <div className="absolute top-full z-50 mt-2 w-full overflow-hidden rounded-2xl border border-black/10 bg-white shadow-xl shadow-black/10">
          <SearchDropdown
            query={query}
            results={results}
            history={history}
            onSelect={submit}
            onClose={() => setOpen(false)}
            storePath={storePath}
          />
        </div>
      )}
    </div>
  );
};

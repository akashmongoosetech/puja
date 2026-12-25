import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { apiRequest, type Puja, type PujaCategory } from '../services/api';
import { SeoHead } from '../components/SeoHead';
import { PujaCard } from '../components/PujaCard';

const PAGE_SIZE = 9;

export function PujasPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [pujas, setPujas] = useState<Puja[]>([]);
  const [categories, setCategories] = useState<PujaCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || 'all';
  const mode = searchParams.get('mode') || 'all';
  const sort = searchParams.get('sort') || 'popularity';

  function updateParam(key: string, val: string) {
    const next = new URLSearchParams(searchParams);
    if (!val || val === 'all') next.delete(key);
    else next.set(key, val);
    setSearchParams(next, { replace: true });
    setPage(1);
  }

  useEffect(() => {
    apiRequest<PujaCategory[]>('/api/v1/categories').then(setCategories);
  }, []);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    if (category !== 'all') qs.set('category', category);
    if (mode !== 'all') qs.set('mode', mode);
    if (sort) qs.set('sort', sort);
    apiRequest<{ items: Puja[] }>(`/api/v1/pujas?${qs.toString()}`)
      .then((res) => setPujas(res.items))
      .finally(() => setLoading(false));
  }, [search, category, mode, sort]);

  const catNameBySlug = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.slug, c.name])),
    [categories]
  );

  const totalPages = Math.max(1, Math.ceil(pujas.length / PAGE_SIZE));
  const paged = pujas.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      <SeoHead
        title="All Pujas in Ujjain — Online & Offline Catalog | Mahakal Seva"
        description="Browse Mangal Dosh Puja, Bhat Puja, Pitra Dosh Puja, Kaal Sarp Dosh Puja, Rudrabhishek, and Mahamrityunjaya Jaap in Ujjain."
      />

      <div className="max-w-[1200px] mx-auto px-6 py-12 space-y-8">
        <div className="border-b border-[#E4DCCD] pb-8 space-y-2">
          <p className="text-xs font-medium text-[#C2560A]">Complete Catalog</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#221F1D]">
            All Pujas in Ujjain
          </h1>
          <p className="text-sm text-[#5F564D] max-w-2xl">
            Every ritual lists transparent packages, traditional samagri, procedure, and live availability for online or in-person booking.
          </p>
        </div>

        {/* Search & Controls */}
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#7A7065] absolute left-3 top-1/2 -translate-y-1/2" />
              <label htmlFor="puja-search" className="sr-only">Search pujas</label>
              <input
                id="puja-search"
                type="search"
                value={search}
                onChange={(e) => updateParam('search', e.target.value)}
                placeholder="Search Mangal Dosh, Bhat, Rudrabhishek..."
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-[#E4DCCD] rounded-md focus:outline-none focus:border-[#C2560A]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex p-1 bg-[#F4EFE6] border border-[#E4DCCD] rounded-md" role="group" aria-label="Booking mode filter">
                {(['all', 'online', 'offline'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateParam('mode', m)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      mode === m ? 'bg-white text-[#221F1D] shadow-sm' : 'text-[#5F564D] hover:text-[#221F1D]'
                    }`}
                  >
                    {m === 'all' ? 'All Modes' : m === 'online' ? 'Online' : 'Offline'}
                  </button>
                ))}
              </div>

              <label htmlFor="sort-select" className="sr-only">Sort pujas</label>
              <select
                id="sort-select"
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-white border border-[#E4DCCD] rounded-md text-[#221F1D] focus:outline-none focus:border-[#C2560A]"
              >
                <option value="popularity">Most popular</option>
                <option value="price_asc">Price: Low to high</option>
                <option value="price_desc">Price: High to low</option>
              </select>
            </div>
          </div>

          {/* Category filter tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => updateParam('category', 'all')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                category === 'all'
                  ? 'bg-[#6E1D31] text-white border-[#6E1D31]'
                  : 'bg-white text-[#5F564D] border-[#E4DCCD] hover:text-[#221F1D]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateParam('category', cat.slug)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                  category === cat.slug
                    ? 'bg-[#6E1D31] text-white border-[#6E1D31]'
                    : 'bg-white text-[#5F564D] border-[#E4DCCD] hover:text-[#221F1D]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-[#5F564D] tabular-nums">
          Showing {paged.length} of {pujas.length} rituals
        </p>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-[380px] rounded-lg bg-[#F4EFE6] animate-pulse" />
            ))}
          </div>
        ) : paged.length === 0 ? (
          <div className="py-16 text-center bg-white border border-[#E4DCCD] rounded-lg space-y-3">
            <h2 className="font-display text-2xl font-semibold text-[#221F1D]">No matching pujas found</h2>
            <p className="text-sm text-[#5F564D]">Try clearing your search or switching category filters.</p>
            <button
              type="button"
              onClick={() => {
                setSearchParams({}, { replace: true });
                setPage(1);
              }}
              className="px-4 py-2 text-xs font-medium bg-[#C2560A] text-white rounded-md"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paged.map((puja) => (
              <PujaCard key={puja.id} puja={puja} categoryName={catNameBySlug[puja.categorySlug]} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-6">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3.5 py-2 text-xs font-medium bg-white border border-[#E4DCCD] rounded-md disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs font-mono tabular-nums text-[#5F564D] px-3">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3.5 py-2 text-xs font-medium bg-white border border-[#E4DCCD] rounded-md disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </>
  );
}

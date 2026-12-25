import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest, type GalleryItem } from '../services/api';
import { SeoHead } from '../components/SeoHead';
import { SafeImage } from '../components/SafeImage';

const CATEGORIES = ['All', 'Puja Photos', 'Temple Photos', 'Ritual Photos', 'Pandit Photos', 'Event Photos'];

export function GalleryPage() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [cat, setCat] = useState('All');
  const [active, setActive] = useState<GalleryItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = cat === 'All' ? '' : `?category=${encodeURIComponent(cat)}`;
    apiRequest<GalleryItem[]>(`/api/v1/gallery${qs}`)
      .then(setItems)
      .finally(() => setLoading(false));
  }, [cat]);

  return (
    <>
      <SeoHead
        title="Sacred Gallery — Ujjain Pujas & Ram Ghat | Mahakal Seva"
        description="Explore photographs of Vedic rituals, havan ceremonies, and twilight ghats in Ujjain."
      />
      <div className="max-w-[1200px] mx-auto px-6 py-12 space-y-8">
        <div className="border-b border-[#E4DCCD] pb-8 space-y-2">
          <p className="text-xs font-medium text-[#C2560A]">Visual Archive</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#221F1D]">Ujjain & Ritual Gallery</h1>
          <p className="text-sm text-[#5F564D] max-w-2xl">
            Moments from traditional Vedic arrangements, havan ceremonies, and the serene Shipra River steps. Private devotee ceremonies are never shared without consent.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                cat === c
                  ? 'bg-[#6E1D31] text-white border-[#6E1D31]'
                  : 'bg-white text-[#5F564D] border-[#E4DCCD] hover:text-[#221F1D]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => <div key={i} className="aspect-[4/3] bg-[#F4EFE6] rounded-lg animate-pulse" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(item)}
                className="group text-left bg-white border border-[#E4DCCD] rounded-lg overflow-hidden hover:border-[#C2560A]/60 transition-colors"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#F4EFE6]">
                  <SafeImage
                    src={item.url}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-4 space-y-1">
                  <p className="text-[11px] text-[#7A7065]">{item.category}</p>
                  <h2 className="font-display text-xl font-semibold text-[#221F1D]">{item.title}</h2>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={active.title}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setActive(null)}
        >
          <div
            className="max-w-4xl w-full bg-white rounded-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black max-h-[75vh] flex items-center justify-center">
              <SafeImage src={active.url} alt={active.title} className="w-full max-h-[75vh] object-contain" />
              <button
                type="button"
                onClick={() => setActive(null)}
                aria-label="Close lightbox"
                className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#7A7065]">{active.category}</p>
              <h3 className="font-display text-2xl font-semibold text-[#221F1D] mt-0.5">{active.title}</h3>
              <p className="text-sm text-[#5F564D] mt-1">{active.caption}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

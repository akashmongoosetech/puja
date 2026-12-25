import { Link } from 'react-router-dom';
import { ArrowRight, Heart } from 'lucide-react';
import type { Puja } from '../services/api';
import { SafeImage } from './SafeImage';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/bookingLogic';

interface PujaCardProps {
  puja: Puja;
  categoryName?: string;
}

export function PujaCard({ puja, categoryName }: PujaCardProps) {
  const { currency, user, wishlistSlugs, toggleWishlist } = useAuth();
  const saved = wishlistSlugs.includes(puja.slug);

  const modes = [puja.onlineAvailable ? 'Online' : null, puja.offlineAvailable ? 'Offline' : null]
    .filter(Boolean)
    .join(' / ');

  return (
    <article className="group bg-white border border-[#E4DCCD] rounded-lg overflow-hidden flex flex-col transition-colors duration-150 hover:border-[#C2560A]/50">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F4EFE6]">
        <Link to={`/pujas/${puja.slug}`} className="block w-full h-full">
          <SafeImage
            src={puja.imageUrl}
            alt={puja.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>
        {user?.role === 'USER' && (
          <button
            type="button"
            onClick={() => toggleWishlist(puja.slug)}
            aria-label={saved ? `Remove ${puja.name} from saved pujas` : `Save ${puja.name}`}
            className="absolute top-3 right-3 p-2 rounded-full bg-white/90 hover:bg-white text-[#6E1D31] border border-[#E4DCCD] transition-colors"
          >
            <Heart className="w-4 h-4" fill={saved ? '#6E1D31' : 'none'} />
          </button>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="text-xs text-[#5F564D] flex items-center gap-1.5 flex-wrap">
          {categoryName && <span>{categoryName}</span>}
          {categoryName && <span aria-hidden="true">·</span>}
          <span>{puja.duration}</span>
          <span aria-hidden="true">·</span>
          <span>{modes}</span>
        </div>

        <h3 className="mt-2 font-display text-2xl font-semibold text-[#221F1D] leading-tight">
          <Link to={`/pujas/${puja.slug}`} className="hover:text-[#6E1D31] transition-colors">
            {puja.name}
          </Link>
        </h3>

        <p className="mt-2 text-sm text-[#5F564D] leading-relaxed line-clamp-2 flex-1">
          {puja.shortIntro}
        </p>

        <div className="mt-5 pt-4 border-t border-[#E4DCCD] flex items-center justify-between gap-3">
          <div>
            <span className="block text-[11px] text-[#7A7065]">Starting from</span>
            <span className="font-mono text-base font-medium text-[#221F1D] tabular-nums">
              {formatCurrency(puja.startingPriceInr, currency)}
            </span>
          </div>
          <Link
            to={`/pujas/${puja.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C2560A] hover:text-[#6E1D31] transition-colors whitespace-nowrap shrink-0"
          >
            View Details
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}

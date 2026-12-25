import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar as CalendarIcon, ArrowRight } from 'lucide-react';
import { apiRequest, type FestivalEvent } from '../services/api';
import { SeoHead } from '../components/SeoHead';
import { formatShortDate } from '../utils/bookingLogic';

export function CalendarPage() {
  const [events, setEvents] = useState<FestivalEvent[]>([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<FestivalEvent[]>('/api/v1/calendar')
      .then(setEvents)
      .finally(() => setLoading(false));
  }, []);

  const categories = ['All', 'Festival', 'Muhurat', 'Ekadashi', 'Amavasya', 'Purnima'];
  const visible = filter === 'All' ? events : events.filter((e) => e.category === filter);

  return (
    <>
      <SeoHead
        title="Festival & Muhurat Calendar — Ujjain Puja Dates | Mahakal Seva"
        description="Upcoming Hindu festivals, Ekadashi, Amavasya, and verified auspicious muhurat windows for booking pujas in Ujjain."
      />
      <div className="max-w-[1040px] mx-auto px-6 py-12 space-y-10">
        <div className="border-b border-[#E4DCCD] pb-8 space-y-2">
          <p className="text-xs font-medium text-[#C2560A]">Panchang Schedule</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#221F1D]">
            Festival & Muhurat Calendar
          </h1>
          <p className="text-sm text-[#5F564D] max-w-2xl">
            Verified auspicious dates and timings maintained by our Ujjain coordinating desk (Asia/Kolkata IST). Please confirm exact personal muhurat with your priest.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                filter === cat
                  ? 'bg-[#6E1D31] text-white border-[#6E1D31]'
                  : 'bg-white text-[#5F564D] border-[#E4DCCD] hover:text-[#221F1D]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => <div key={i} className="h-28 bg-[#F4EFE6] rounded-lg animate-pulse" />)}
          </div>
        ) : visible.length === 0 ? (
          <div className="py-12 text-center bg-white border border-[#E4DCCD] rounded-lg text-sm text-[#5F564D]">
            No events listed under {filter} right now.
          </div>
        ) : (
          <div className="divide-y divide-[#E4DCCD] border border-[#E4DCCD] rounded-lg bg-white overflow-hidden">
            {visible.map((ev) => (
              <div key={ev.id} className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-1.5">
                  <div className="text-xs text-[#5F564D] flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#6E1D31] font-medium">
                      <CalendarIcon className="w-3.5 h-3.5" />
                      {formatShortDate(ev.date)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ev.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ev.tithi}</span>
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-[#221F1D]">{ev.title}</h2>
                  <p className="text-sm text-[#5F564D] max-w-2xl leading-relaxed">{ev.description}</p>
                  <p className="text-xs font-mono text-[#7A7065]">Muhurat Window: {ev.muhuratWindow}</p>
                </div>

                {ev.bookingOpen && ev.recommendedPujaSlugs.length > 0 && (
                  <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                    {ev.recommendedPujaSlugs.slice(0, 2).map((slug) => (
                      <Link
                        key={slug}
                        to={`/booking/${slug}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#C2560A] hover:text-[#6E1D31] whitespace-nowrap"
                      >
                        Book {slug.replace(/-/g, ' ')}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

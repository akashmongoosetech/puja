import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, type Pandit } from '../services/api';
import { SeoHead } from '../components/SeoHead';
import { SafeImage } from '../components/SafeImage';

export function PanditsPage() {
  const [pandits, setPandits] = useState<Pandit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<Pandit[]>('/api/v1/pandits').then(setPandits).finally(() => setLoading(false));
  }, []);

  return (
    <>
      <SeoHead
        title="Our Vedic Pandits in Ujjain | Mahakal Seva"
        description="Meet experienced, verified Vedic scholars in Ujjain conducting authentic online and offline Hindu pujas."
      />
      <div className="max-w-[1200px] mx-auto px-6 py-12 space-y-10">
        <div className="border-b border-[#E4DCCD] pb-8 space-y-2">
          <p className="text-xs font-medium text-[#C2560A]">Vedic Scholars</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#221F1D]">Our Experienced Pandits</h1>
          <p className="text-sm text-[#5F564D] max-w-2xl">
            Every booking is personally assigned by our admin team to an Acharya matched to your ritual specialization, availability, and preferred language.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((i) => <div key={i} className="h-64 bg-[#F4EFE6] rounded-lg animate-pulse" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {pandits.map((p) => (
              <article key={p.id} className="bg-white border border-[#E4DCCD] rounded-lg overflow-hidden flex flex-col sm:flex-row">
                <div className="sm:w-48 shrink-0 bg-[#F4EFE6] min-h-[200px]">
                  <SafeImage src={p.avatarUrl} alt={p.fullName} className="w-full h-full object-cover" />
                </div>
                <div className="p-6 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="text-xs text-[#5F564D]">
                      {p.title} · {p.experienceYears} years experience · <span className="font-mono tabular-nums">{p.completedCount}</span> rituals
                    </div>
                    <h2 className="font-display text-2xl font-semibold text-[#221F1D]">{p.fullName}</h2>
                    <p className="text-sm text-[#5F564D] leading-relaxed">{p.bio}</p>
                  </div>
                  <div className="pt-3 border-t border-[#E4DCCD] text-xs text-[#4A433B] space-y-1">
                    <p><strong>Specializations:</strong> {p.specializations.join(', ')}</p>
                    <p><strong>Languages:</strong> {p.languages.join(', ')}</p>
                    <p><strong>Service Areas:</strong> {p.serviceAreas.join(', ')}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="p-8 bg-[#F4EFE6] border border-[#E4DCCD] rounded-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Need a specific language scholar?</h2>
            <p className="text-sm text-[#5F564D]">Mention Hindi, Sanskrit, English, Marathi, or Gujarati during booking.</p>
          </div>
          <Link to="/pujas" className="px-5 py-2.5 text-sm font-medium bg-[#C2560A] text-white rounded-md whitespace-nowrap">
            Book a Puja
          </Link>
        </div>
      </div>
    </>
  );
}

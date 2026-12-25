import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Heart, Video, MapPin, Clock } from 'lucide-react';
import { apiRequest, type Puja, type Testimonial } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';
import { SafeImage } from '../components/SafeImage';
import { PujaCard } from '../components/PujaCard';
import { formatCurrency } from '../utils/bookingLogic';

export function PujaDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { currency, user, wishlistSlugs, toggleWishlist } = useAuth();
  const [puja, setPuja] = useState<Puja | null>(null);
  const [related, setRelated] = useState<Puja[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    apiRequest<{ puja: Puja; related: Puja[]; testimonials: Testimonial[] }>(`/api/v1/pujas/${slug}`)
      .then((res) => {
        setPuja(res.puja);
        setRelated(res.related);
        setTestimonials(res.testimonials);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Puja not found.'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="h-[360px] bg-[#F4EFE6] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error || !puja) {
    return (
      <div className="max-w-[800px] mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-[#221F1D]">Puja not found</h1>
        <p className="text-sm text-[#5F564D]">{error || 'This ritual may have been unpublished.'}</p>
        <Link to="/pujas" className="inline-flex items-center gap-2 text-sm font-medium text-[#C2560A]">
          <ArrowLeft className="w-4 h-4" />
          Back to all pujas
        </Link>
      </div>
    );
  }

  const saved = wishlistSlugs.includes(puja.slug);

  return (
    <>
      <SeoHead
        title={puja.seoTitle}
        description={puja.seoDescription}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: puja.name,
          description: puja.shortIntro,
          areaServed: puja.onlineAvailable ? 'Worldwide' : 'Ujjain, India',
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: puja.startingPriceInr,
          },
        }}
      />

      <div className="max-w-[1200px] mx-auto px-6 py-10 space-y-14">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-[#5F564D] flex items-center gap-2">
          <Link to="/" className="hover:text-[#221F1D]">Home</Link>
          <span>/</span>
          <Link to="/pujas" className="hover:text-[#221F1D]">All Pujas</Link>
          <span>/</span>
          <span className="text-[#221F1D]">{puja.name}</span>
        </nav>

        {/* Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 rounded-lg overflow-hidden border border-[#E4DCCD] min-h-[320px] bg-[#F4EFE6]">
            <SafeImage src={puja.imageUrl} alt={puja.name} className="w-full h-full object-cover" />
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              {puja.hindiName && <p className="text-sm text-[#6E1D31] font-medium">{puja.hindiName}</p>}
              <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#221F1D] leading-tight">
                {puja.name}
              </h1>
              <p className="text-base text-[#5F564D] leading-relaxed">{puja.shortIntro}</p>

              <div className="pt-2 space-y-2 text-sm text-[#3E3832]">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#C2560A]" />
                  <span>Duration: {puja.duration}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Video className="w-4 h-4 text-[#C2560A]" />
                  <span>Online Video Call: {puja.onlineAvailable ? 'Available worldwide' : 'Offline only'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#6E1D31]" />
                  <span>Offline Ujjain: {puja.offlineAvailable ? 'Available' : 'Online only'}</span>
                </div>
              </div>
            </div>

            <div className="p-6 bg-white border border-[#E4DCCD] rounded-lg space-y-4">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-xs text-[#5F564D]">Starting from</span>
                <span className="font-mono text-2xl font-medium text-[#221F1D] tabular-nums">
                  {formatCurrency(puja.startingPriceInr, currency)}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  to={`/booking/${puja.slug}`}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#C2560A] hover:bg-[#A64706] text-white rounded-md transition-colors"
                >
                  Book This Puja
                  <ArrowRight className="w-4 h-4" />
                </Link>
                {user?.role === 'USER' && (
                  <button
                    type="button"
                    onClick={() => toggleWishlist(puja.slug)}
                    aria-label={saved ? 'Remove from saved pujas' : 'Save puja'}
                    className="p-3 border border-[#E4DCCD] rounded-md text-[#6E1D31] hover:bg-[#F4EFE6] transition-colors"
                  >
                    <Heart className="w-4 h-4" fill={saved ? '#6E1D31' : 'none'} />
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#7A7065]">
                Verified IST time slots · Live status tracking · Transparent pricing
              </p>
            </div>
          </div>
        </div>

        {/* Disclaimer Notice */}
        {puja.disclaimer && (
          <div className="p-5 bg-[#F4EFE6] border border-[#DED5C5] rounded-md text-xs text-[#4A433B] leading-relaxed">
            <strong className="font-semibold text-[#221F1D]">Please note: </strong>
            {puja.disclaimer}
          </div>
        )}

        {/* Packages Matrix */}
        <section className="space-y-6">
          <h2 className="font-display text-3xl font-semibold text-[#221F1D]">Available Packages</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {puja.packages.map((pkg) => (
              <div key={pkg.id} className="bg-white border border-[#E4DCCD] rounded-lg p-6 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-[#221F1D]">{pkg.name}</h3>
                    <p className="text-xs text-[#5F564D] mt-0.5">{pkg.audience}</p>
                  </div>
                  <div className="font-mono text-2xl font-medium text-[#6E1D31] tabular-nums">
                    {formatCurrency(pkg.priceInr, currency)}
                  </div>
                  <p className="text-xs text-[#5F564D]">
                    Up to {pkg.maxParticipants} participants · {pkg.duration}
                  </p>
                  <ul className="space-y-2 pt-3 border-t border-[#E4DCCD] text-sm text-[#3E3832]">
                    {pkg.inclusions.map((inc) => (
                      <li key={inc} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#C2560A] shrink-0 mt-0.5" />
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  to={`/booking/${puja.slug}?package=${pkg.id}`}
                  className="text-center px-4 py-2.5 text-sm font-medium border border-[#C2560A] text-[#C2560A] hover:bg-[#C2560A] hover:text-white rounded-md transition-colors"
                >
                  Select {pkg.name}
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Detailed Ritual Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 pt-4 border-t border-[#E4DCCD]">
          <div className="lg:col-span-2 space-y-10">
            <section className="space-y-3">
              <h2 className="font-display text-3xl font-semibold text-[#221F1D]">About This Ritual</h2>
              <p className="text-sm text-[#4A433B] leading-relaxed">{puja.description}</p>
            </section>
            <section className="space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Religious Significance & Purpose</h2>
              <p className="text-sm text-[#4A433B] leading-relaxed">{puja.significance}</p>
              <p className="text-sm text-[#4A433B] leading-relaxed">{puja.purpose}</p>
              <p className="text-sm text-[#5F564D] pt-1">
                <strong className="font-medium text-[#221F1D]">Who can perform: </strong>
                {puja.whoCanPerform}
              </p>
            </section>
            <section className="space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Traditional Procedure</h2>
              <ol className="space-y-2 text-sm text-[#4A433B]">
                {puja.procedure.map((step, i) => (
                  <li key={step} className="flex items-start gap-3">
                    <span className="font-mono text-xs text-[#C2560A] tabular-nums pt-0.5">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <aside className="space-y-8">
            <section className="space-y-3 p-6 bg-white border border-[#E4DCCD] rounded-lg">
              <h2 className="font-display text-xl font-semibold text-[#221F1D]">Puja Samagri Included</h2>
              <ul className="space-y-1.5 text-sm text-[#5F564D]">
                {puja.samagri.map((item) => (
                  <li key={item}>· {item}</li>
                ))}
              </ul>
            </section>
            <section className="space-y-3 p-6 bg-[#F4EFE6] border border-[#E4DCCD] rounded-lg">
              <h2 className="font-display text-xl font-semibold text-[#221F1D]">Venue & Timing</h2>
              <p className="text-xs text-[#4A433B] leading-relaxed">{puja.venueInfo}</p>
              <p className="text-xs text-[#5F564D] pt-2">
                Daily slots (IST): {puja.timeSlots.join(', ')}
              </p>
            </section>
          </aside>
        </div>

        {/* Testimonials */}
        {testimonials.length > 0 && (
          <section className="pt-8 border-t border-[#E4DCCD] space-y-6">
            <h2 className="font-display text-3xl font-semibold text-[#221F1D]">Devotee Reflections</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {testimonials.map((t) => (
                <blockquote key={t.id} className="space-y-2 p-6 bg-white border border-[#E4DCCD] rounded-lg">
                  <p className="text-sm text-[#3E3832] leading-relaxed">“{t.comment}”</p>
                  <footer className="text-xs text-[#5F564D]">
                    <strong className="text-[#221F1D]">{t.name}</strong> · {t.city}
                  </footer>
                </blockquote>
              ))}
            </div>
          </section>
        )}

        {/* FAQs */}
        {puja.faqs.length > 0 && (
          <section className="pt-8 border-t border-[#E4DCCD] space-y-4">
            <h2 className="font-display text-3xl font-semibold text-[#221F1D]">Common Questions</h2>
            <div className="divide-y divide-[#E4DCCD] border-y border-[#E4DCCD]">
              {puja.faqs.map((f) => (
                <div key={f.question} className="py-4">
                  <h3 className="text-sm font-semibold text-[#221F1D]">{f.question}</h3>
                  <p className="mt-1 text-sm text-[#5F564D]">{f.answer}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Related Pujas */}
        {related.length > 0 && (
          <section className="pt-8 border-t border-[#E4DCCD] space-y-6">
            <h2 className="font-display text-3xl font-semibold text-[#221F1D]">Related Rituals</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((r) => (
                <PujaCard key={r.id} puja={r} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

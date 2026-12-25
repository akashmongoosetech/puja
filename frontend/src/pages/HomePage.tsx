import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Video, MapPin } from 'lucide-react';
import { apiRequest, type Puja, type PujaCategory, type Pandit, type FestivalEvent, type Testimonial, type FaqItem } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';
import { SafeImage } from '../components/SafeImage';
import { PujaCard } from '../components/PujaCard';
import { formatShortDate } from '../utils/bookingLogic';

const HERO_IMG = '/src/assets/images/hero_ujjain_mahakal_1798178019976.jpg';
const AARTI_IMG = '/src/assets/images/ujjain_ram_ghat_aarti_1798178023481.jpg';
const PANDIT_IMG = '/src/assets/images/puja_live_online_1798178020864.jpg';

export function HomePage() {
  const { settings } = useAuth();
  const [featured, setFeatured] = useState<Puja[]>([]);
  const [categories, setCategories] = useState<PujaCategory[]>([]);
  const [pandits, setPandits] = useState<Pandit[]>([]);
  const [festivals, setFestivals] = useState<FestivalEvent[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<{ items: Puja[] }>('/api/v1/pujas?featured=true'),
      apiRequest<PujaCategory[]>('/api/v1/categories'),
      apiRequest<Pandit[]>('/api/v1/pandits'),
      apiRequest<FestivalEvent[]>('/api/v1/calendar'),
      apiRequest<Testimonial[]>('/api/v1/testimonials'),
      apiRequest<FaqItem[]>('/api/v1/faqs'),
    ])
      .then(([p, c, pa, f, t, fq]) => {
        setFeatured(p.items.slice(0, 6));
        setCategories(c);
        setPandits(pa.slice(0, 4));
        setFestivals(f.slice(0, 3));
        setTestimonials(t.slice(0, 3));
        setFaqs(fq.slice(0, 5));
        if (fq[0]) setOpenFaq(fq[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  const catNameBySlug = Object.fromEntries(categories.map((c) => [c.slug, c.name]));

  return (
    <>
      <SeoHead
        title="Mahakal Seva — Book Authentic Hindu Pujas in Ujjain"
        description="Book authentic Vedic Hindu pujas in Ujjain with experienced pandits for live online video participation or in-person rituals near the Shipra River."
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'Mahakal Seva',
          description: 'Independent Vedic puja coordination platform in Ujjain, Madhya Pradesh.',
          address: {
            '@type': 'PostalAddress',
            addressLocality: 'Ujjain',
            addressRegion: 'Madhya Pradesh',
            addressCountry: 'IN',
          },
        }}
      />

      {/* Hero Section */}
      <section className="relative w-full min-h-[540px] lg:min-h-[600px] flex items-end overflow-hidden bg-[#1D1916]">
        <SafeImage
          src={HERO_IMG}
          alt="Evening earthen lamps reflecting along the Shipra River temple ghats in Ujjain"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/25"
          aria-hidden="true"
        />
        <div className="relative z-10 w-full max-w-[1200px] mx-auto px-6 py-16 md:py-24">
          <div className="max-w-2xl space-y-5">
            <p className="text-xs font-medium tracking-wider text-[#E6C66A]">
              Ujjain, Madhya Pradesh · Online & In-Person Vedic Rituals
            </p>
            <h1 className="font-display text-[clamp(2.5rem,4.8vw,4rem)] font-semibold leading-[1.06] text-white">
              {settings?.heroTitle || 'Book Authentic Hindu Pujas in Ujjain'}
            </h1>
            <p className="text-base md:text-lg text-[#EDE6DA] leading-relaxed max-w-xl">
              {settings?.heroSubtitle ||
                'Connect with experienced Vedic pandits for live online video Sankalp from anywhere in the world, or in-person rituals along the sacred Shipra River.'}
            </p>
            <div className="pt-3 flex flex-wrap items-center gap-4">
              <Link
                to="/pujas?mode=online"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#C2560A] hover:bg-[#A64706] rounded-md transition-colors whitespace-nowrap"
              >
                Book Online Puja
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/pujas?mode=offline"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white border border-white/50 hover:bg-white/10 rounded-md transition-colors whitespace-nowrap"
              >
                Book Offline Puja
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Key Pillars Row */}
      <section className="border-b border-[#E4DCCD] bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-8 grid grid-cols-2 md:grid-cols-4 gap-8">
          {[
            { num: '22+', label: 'Traditional Vedic Pujas', sub: 'Dosh nivaran, pitru & Shiva rites' },
            { num: 'IST', label: 'Transparent Scheduling', sub: 'Live Asia/Kolkata slot availability' },
            { num: '5-Step', label: 'Live Booking Tracking', sub: 'Confirmed to Completed updates' },
            { num: '100%', label: 'Independent & Honest', sub: 'No misleading temple claims' },
          ].map((item) => (
            <div key={item.label}>
              <div className="font-mono text-2xl font-medium text-[#6E1D31] tabular-nums">{item.num}</div>
              <div className="mt-1 text-sm font-semibold text-[#221F1D]">{item.label}</div>
              <div className="text-xs text-[#5F564D] mt-0.5">{item.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Popular Pujas */}
      <section className="max-w-[1200px] mx-auto px-6 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium text-[#C2560A]">Curated Ujjain Rituals</p>
            <h2 className="mt-1 font-display text-3xl md:text-4xl font-semibold text-[#221F1D]">
              Most Requested Pujas
            </h2>
          </div>
          <Link
            to="/pujas"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6E1D31] hover:text-[#C2560A] transition-colors whitespace-nowrap"
          >
            Explore all pujas
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[380px] rounded-lg bg-[#F4EFE6] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featured.map((puja) => (
              <PujaCard key={puja.id} puja={puja} categoryName={catNameBySlug[puja.categorySlug]} />
            ))}
          </div>
        )}
      </section>

      {/* Online vs Offline Experience Split */}
      <section className="bg-[#F4EFE6] border-y border-[#E4DCCD]">
        <div className="max-w-[1200px] mx-auto px-6 py-20 grid grid-cols-1 lg:grid-cols-2 gap-12 items-stretch">
          <div className="flex flex-col justify-center space-y-8">
            <div>
              <p className="text-xs font-medium text-[#6E1D31]">Flexible Participation</p>
              <h2 className="mt-1 font-display text-3xl md:text-4xl font-semibold text-[#221F1D]">
                Join from Home or Visit Ujjain in Person
              </h2>
            </div>

            <div className="space-y-6">
              <div className="pb-6 border-b border-[#DED5C5]">
                <div className="flex items-center gap-2 text-base font-semibold text-[#221F1D]">
                  <Video className="w-4 h-4 text-[#C2560A]" />
                  Online Puja via Live Video Call
                </div>
                <p className="mt-2 text-sm text-[#5F564D] leading-relaxed">
                  Designed for devotees residing in other cities or abroad. Share your Gotra and family details once, join your assigned pandit on a live video link for Sankalp, and track completion photos in your portal.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-base font-semibold text-[#221F1D]">
                  <MapPin className="w-4 h-4 text-[#6E1D31]" />
                  Offline Puja in Ujjain
                </div>
                <p className="mt-2 text-sm text-[#5F564D] leading-relaxed">
                  Visit designated calm ritual courtyards or the Ram Ghat riverfront. Full samagri, fresh flowers, and Vedic scholars are prepared prior to your arrival.
                </p>
              </div>
            </div>

            <div>
              <Link
                to="/pujas"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#C2560A] hover:text-[#6E1D31] transition-colors"
              >
                Compare packages & available slots
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-lg overflow-hidden border border-[#E4DCCD] min-h-[340px]">
            <SafeImage
              src={PANDIT_IMG}
              alt="Senior Ujjain Vedic pandit preparing for Sankalp ceremony"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Puja Categories Directory */}
      <section className="max-w-[1200px] mx-auto px-6 py-20">
        <div className="max-w-xl mb-10">
          <p className="text-xs font-medium text-[#C2560A]">Browse by Purpose</p>
          <h2 className="mt-1 font-display text-3xl md:text-4xl font-semibold text-[#221F1D]">
            Sacred Puja Categories
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#E4DCCD]">
          {categories.map((cat, idx) => (
            <Link
              key={cat.id}
              to={`/pujas?category=${cat.slug}`}
              className="group p-7 bg-white border-r border-b border-[#E4DCCD] hover:bg-[#FDFBF7] transition-colors flex flex-col justify-between gap-4"
            >
              <div>
                <span className="font-mono text-xs text-[#7A7065] tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <h3 className="mt-2 font-display text-2xl font-semibold text-[#221F1D] group-hover:text-[#6E1D31] transition-colors">
                  {cat.name}
                </h3>
                <p className="mt-2 text-sm text-[#5F564D] leading-relaxed">{cat.description}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#C2560A]">
                View rituals
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* How Booking Works */}
      <section className="border-y border-[#E4DCCD] bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-20">
          <div className="max-w-xl mb-12">
            <p className="text-xs font-medium text-[#6E1D31]">Simple & Transparent</p>
            <h2 className="mt-1 font-display text-3xl md:text-4xl font-semibold text-[#221F1D]">
              How Puja Booking Works
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              { step: '01', title: 'Select Puja & Mode', desc: 'Choose your ritual, package tier, and Online video or In-person mode.' },
              { step: '02', title: 'Pick IST Muhurat Slot', desc: 'Check live backend availability in Asia/Kolkata time and fill Gotra details.' },
              { step: '03', title: 'Pandit Assigned', desc: 'Admin assigns an experienced scholar matched to your ritual and language.' },
              { step: '04', title: 'Track Live Status', desc: 'Follow Confirmed → Scheduled → In Progress → Completed in your portal.' },
            ].map((s) => (
              <div key={s.step} className="space-y-2">
                <span className="font-mono text-xs text-[#C2560A] tabular-nums">{s.step}.</span>
                <h3 className="font-display text-xl font-semibold text-[#221F1D]">{s.title}</h3>
                <p className="text-sm text-[#5F564D] leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Upcoming Festivals & Muhurat Preview */}
      <section className="max-w-[1200px] mx-auto px-6 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium text-[#C2560A]">Panchang & Planning</p>
            <h2 className="mt-1 font-display text-3xl md:text-4xl font-semibold text-[#221F1D]">
              Upcoming Muhurats & Festivals
            </h2>
          </div>
          <Link to="/calendar" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6E1D31] hover:text-[#C2560A]">
            View full calendar
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="divide-y divide-[#E4DCCD] border-y border-[#E4DCCD] bg-white">
          {festivals.map((f) => (
            <div key={f.id} className="py-5 px-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-[#5F564D] flex items-center gap-2">
                  <span className="font-mono tabular-nums text-[#6E1D31]">{formatShortDate(f.date)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{f.tithi}</span>
                  <span aria-hidden="true">·</span>
                  <span>{f.muhuratWindow}</span>
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#221F1D]">{f.title}</h3>
                <p className="text-sm text-[#5F564D] max-w-2xl">{f.description}</p>
              </div>
              {f.recommendedPujaSlugs[0] && (
                <Link
                  to={`/booking/${f.recommendedPujaSlugs[0]}`}
                  className="text-sm font-medium text-[#C2560A] hover:text-[#6E1D31] whitespace-nowrap shrink-0"
                >
                  Reserve slot →
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Experienced Pandits & Testimonials */}
      <section className="bg-[#F4EFE6] border-y border-[#E4DCCD]">
        <div className="max-w-[1200px] mx-auto px-6 py-20 space-y-16">
          <div>
            <div className="flex items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-medium text-[#6E1D31]">Verified Network</p>
                <h2 className="mt-1 font-display text-3xl md:text-4xl font-semibold text-[#221F1D]">
                  Experienced Vedic Pandits
                </h2>
              </div>
              <Link to="/pandits" className="text-sm font-medium text-[#6E1D31] hover:text-[#C2560A] whitespace-nowrap">
                Meet all pandits →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {pandits.map((p) => (
                <div key={p.id} className="bg-white border border-[#E4DCCD] rounded-lg overflow-hidden">
                  <div className="aspect-[4/3] bg-[#EAE2D6]">
                    <SafeImage src={p.avatarUrl} alt={p.fullName} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4 space-y-1">
                    <h3 className="font-display text-xl font-semibold text-[#221F1D]">{p.fullName}</h3>
                    <p className="text-xs text-[#5F564D]">{p.title} · {p.experienceYears} yrs</p>
                    <p className="text-xs text-[#7A7065] pt-1">{p.languages.join(', ')}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-8 border-t border-[#DED5C5]">
            <div className="flex items-end justify-between gap-4 mb-8">
              <h2 className="font-display text-3xl font-semibold text-[#221F1D]">Devotee Experiences</h2>
              <Link to="/testimonials" className="text-sm font-medium text-[#6E1D31] hover:text-[#C2560A]">
                Read more →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {testimonials.map((t) => (
                <blockquote key={t.id} className="space-y-4">
                  <p className="text-sm text-[#35302B] leading-relaxed">“{t.comment}”</p>
                  <footer className="text-xs text-[#5F564D]">
                    <strong className="text-[#221F1D] font-medium">{t.name}</strong> · {t.city} · {t.pujaName}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="max-w-[900px] mx-auto px-6 py-20">
        <div className="text-center mb-10">
          <p className="text-xs font-medium text-[#C2560A]">Helpful Answers</p>
          <h2 className="mt-1 font-display text-3xl md:text-4xl font-semibold text-[#221F1D]">
            Frequently Asked Questions
          </h2>
        </div>
        <div className="divide-y divide-[#E4DCCD] border-y border-[#E4DCCD]">
          {faqs.map((faq) => {
            const expanded = openFaq === faq.id;
            return (
              <div key={faq.id} className="py-4">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenFaq(expanded ? null : faq.id)}
                  className="w-full flex items-center justify-between gap-4 text-left font-medium text-[#221F1D] py-1"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#5F564D] shrink-0 transition-transform duration-150 ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expanded && <p className="mt-2 text-sm text-[#5F564D] leading-relaxed pr-8">{faq.answer}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {/* Closing CTA Banner */}
      <section className="max-w-[1200px] mx-auto px-6">
        <div className="relative rounded-lg overflow-hidden min-h-[280px] flex items-center bg-[#221F1D]">
          <SafeImage
            src={AARTI_IMG}
            alt="Evening Aarti along Ram Ghat steps in Ujjain"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/30" />
          <div className="relative z-10 px-8 md:px-14 py-12 max-w-xl space-y-4">
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-white">
              Plan Your Family’s Ujjain Puja with Calm Clarity
            </h2>
            <p className="text-sm text-[#EDE6DA] leading-relaxed">
              Save family Gotra profiles once, select your preferred date in IST, and receive pandit details directly in your portal.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/pujas"
                className="px-6 py-2.5 text-sm font-medium bg-[#C2560A] hover:bg-[#A64706] text-white rounded-md transition-colors"
              >
                Browse All Pujas
              </Link>
              <Link
                to="/contact"
                className="px-6 py-2.5 text-sm font-medium border border-white/50 hover:bg-white/10 text-white rounded-md transition-colors"
              >
                Ask Our Team
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

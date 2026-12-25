import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { apiRequest, type Testimonial } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';
import { formatShortDate } from '../utils/bookingLogic';

export function TestimonialsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Testimonial[]>([]);
  const [name, setName] = useState(user ? `${user.firstName} ${user.lastName}` : '');
  const [city, setCity] = useState('');
  const [pujaName, setPujaName] = useState('Mangal Dosh Puja');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<Testimonial[]>('/api/v1/testimonials').then(setItems);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setErr(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/v1/testimonials', {
        method: 'POST',
        body: JSON.stringify({ name, city, pujaName, rating, comment }),
      });
      setStatus(res.message);
      setCity('');
      setComment('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Submission failed.');
    }
  }

  return (
    <>
      <SeoHead
        title="Devotee Testimonials | Mahakal Seva"
        description="Read verified reflections from families who performed online and offline pujas in Ujjain."
      />
      <div className="max-w-[1040px] mx-auto px-6 py-12 space-y-12">
        <div className="border-b border-[#E4DCCD] pb-8 space-y-2">
          <p className="text-xs font-medium text-[#C2560A]">Community Reflections</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#221F1D]">Devotee Experiences</h1>
          <p className="text-sm text-[#5F564D] max-w-2xl">
            Every submitted review is moderated by our admin desk before publication.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {items.map((t) => (
            <article key={t.id} className="bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-0.5 text-[#B89328]" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <p className="text-sm text-[#35302B] leading-relaxed">“{t.comment}”</p>
              </div>
              <div className="pt-3 border-t border-[#E4DCCD] text-xs text-[#5F564D] flex items-center justify-between gap-2">
                <span>
                  <strong className="text-[#221F1D] font-medium">{t.name}</strong> · {t.city} · {t.pujaName}
                </span>
                <span className="font-mono tabular-nums shrink-0">{formatShortDate(t.createdAt)}</span>
              </div>
            </article>
          ))}
        </div>

        <section className="p-8 bg-white border border-[#E4DCCD] rounded-lg space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Share Your Experience</h2>
          {!user ? (
            <p className="text-sm text-[#5F564D]">
              Please{' '}
              <Link to="/login" className="text-[#C2560A] underline underline-offset-4">
                sign in
              </Link>{' '}
              with your devotee account to submit a review.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5F564D] mb-1">Your name</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F564D] mb-1">City & Country</label>
                <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Pune" className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F564D] mb-1">Puja performed</label>
                <input required value={pujaName} onChange={(e) => setPujaName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F564D] mb-1">Rating</label>
                <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]">
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5F564D] mb-1">Your reflection</label>
                <textarea required rows={3} value={comment} onChange={(e) => setComment(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
              <div className="sm:col-span-2 flex items-center gap-4">
                <button type="submit" className="px-5 py-2.5 text-sm font-medium bg-[#C2560A] text-white rounded-md">
                  Submit for approval
                </button>
                {status && <p className="text-xs text-emerald-700">{status}</p>}
                {err && <p className="text-xs text-rose-700">{err}</p>}
              </div>
            </form>
          )}
        </section>
      </div>
    </>
  );
}

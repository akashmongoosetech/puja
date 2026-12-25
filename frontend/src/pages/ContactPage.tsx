import { useState } from 'react';
import { Phone, Mail, MapPin, Clock } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';

export function ContactPage() {
  const { settings } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [subject, setSubject] = useState('Puja Booking Question');
  const [preferredContact, setPreferredContact] = useState<'email' | 'phone' | 'whatsapp'>('whatsapp');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setDone(null);
    setErr(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/v1/contacts', {
        method: 'POST',
        body: JSON.stringify({ name, email, mobile, subject, message, preferredContact }),
      });
      setDone(res.message);
      setName('');
      setEmail('');
      setMobile('');
      setMessage('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to send inquiry.');
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <SeoHead
        title="Contact Mahakal Seva — Ujjain Puja Assistance"
        description="Reach our Ujjain puja coordination desk for online video puja guidance, muhurat scheduling, or in-person ritual questions."
      />
      <div className="max-w-[1100px] mx-auto px-6 py-12 space-y-10">
        <div className="border-b border-[#E4DCCD] pb-8 space-y-2">
          <p className="text-xs font-medium text-[#C2560A]">Support Desk</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#221F1D]">Contact Us</h1>
          <p className="text-sm text-[#5F564D] max-w-2xl">
            Speak with our Ujjain coordination team regarding ritual procedures, international live video timings, or existing bookings.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-6 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#C2560A] shrink-0 mt-1" />
              <div>
                <h2 className="font-semibold text-[#221F1D]">Ujjain Coordination Desk</h2>
                <p className="text-[#5F564D] mt-1">{settings?.address || '24 Ram Ghat Road, Ujjain, MP 456006'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#C2560A] shrink-0 mt-1" />
              <div>
                <h2 className="font-semibold text-[#221F1D]">Phone & WhatsApp</h2>
                <p className="text-[#5F564D] mt-1 font-mono tabular-nums">{settings?.phone || '+91 734 255 0108'}</p>
                <p className="text-[#5F564D] font-mono tabular-nums">WhatsApp: {settings?.whatsapp || '+91 98260 55108'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#C2560A] shrink-0 mt-1" />
              <div>
                <h2 className="font-semibold text-[#221F1D]">Email</h2>
                <p className="text-[#5F564D] mt-1">{settings?.email || 'seva@mahakalseva.example'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#C2560A] shrink-0 mt-1" />
              <div>
                <h2 className="font-semibold text-[#221F1D]">Service Hours</h2>
                <p className="text-[#5F564D] mt-1">{settings?.serviceHours || 'Daily, 6:00 AM – 8:30 PM IST'}</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white border border-[#E4DCCD] rounded-lg p-8 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Send an Inquiry</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="c-name" className="block text-xs font-medium text-[#5F564D] mb-1">Full name *</label>
                <input id="c-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
              <div>
                <label htmlFor="c-email" className="block text-xs font-medium text-[#5F564D] mb-1">Email *</label>
                <input id="c-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
              <div>
                <label htmlFor="c-mobile" className="block text-xs font-medium text-[#5F564D] mb-1">Mobile / WhatsApp</label>
                <input id="c-mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
              <div>
                <label htmlFor="c-pref" className="block text-xs font-medium text-[#5F564D] mb-1">Preferred contact</label>
                <select id="c-pref" value={preferredContact} onChange={(e) => setPreferredContact(e.target.value as 'email' | 'phone' | 'whatsapp')} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]">
                  <option value="whatsapp">WhatsApp</option>
                  <option value="phone">Phone call</option>
                  <option value="email">Email</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="c-subject" className="block text-xs font-medium text-[#5F564D] mb-1">Subject</label>
              <input id="c-subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
            </div>
            <div>
              <label htmlFor="c-message" className="block text-xs font-medium text-[#5F564D] mb-1">Message *</label>
              <textarea id="c-message" required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
            </div>
            {done && <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-md">{done}</p>}
            {err && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-md">{err}</p>}
            <button type="submit" disabled={sending} className="px-6 py-2.5 text-sm font-medium bg-[#C2560A] hover:bg-[#A64706] disabled:opacity-50 text-white rounded-md transition-colors">
              {sending ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}

import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { PujaChatbot } from './PujaChatbot';

export function Layout({ children }: { children: ReactNode }) {
  const { user, settings, currency, setCurrency, language, setLanguage } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newsEmail, setNewsEmail] = useState('');
  const [newsMsg, setNewsMsg] = useState<string | null>(null);
  const [newsErr, setNewsErr] = useState<string | null>(null);
  const location = useLocation();

  const portalPath = user?.role === 'ADMIN' ? '/admin/dashboard' : user ? '/user/dashboard' : '/login';
  const portalLabel = user?.role === 'ADMIN' ? 'Admin' : user ? 'Portal' : language === 'hi' ? 'साइन इन' : 'Sign in';

  const navItems = [
    { to: '/pujas', label: language === 'hi' ? 'पूजाएं' : 'Pujas' },
    { to: '/calendar', label: language === 'hi' ? 'मुहूर्त' : 'Calendar' },
    { to: '/pandits', label: language === 'hi' ? 'पंडित' : 'Pandits' },
    { to: '/gallery', label: language === 'hi' ? 'गैलरी' : 'Gallery' },
  ];

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    setNewsMsg(null);
    setNewsErr(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/v1/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsEmail }),
      });
      setNewsMsg(res.message);
      setNewsEmail('');
    } catch (err) {
      setNewsErr(err instanceof Error ? err.message : 'Unable to subscribe.');
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF7] text-[#221F1D]">
      {/* 3-zone Top Bar with Book Puja & matching Sign in button aligned side by side on the right */}
      <header className="sticky top-0 z-40 h-16 bg-[#FDFBF7]/95 backdrop-blur-sm border-b border-[#E4DCCD]">
        <div className="max-w-[1200px] mx-auto h-full px-6 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-2xl font-semibold tracking-tight text-[#6E1D31] whitespace-nowrap shrink-0"
          >
            Mahakal Seva
          </Link>

          <nav aria-label="Main Navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5F564D]">
            {navItems.map((item) => {
              const active = location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(item.to + '/'));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    active ? 'text-[#221F1D] underline underline-offset-8 decoration-[#C2560A]' : 'hover:text-[#221F1D]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <Link
              to="/pujas"
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#C2560A] hover:bg-[#A64706] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              {language === 'hi' ? 'पूजा बुक करें' : 'Book Puja'}
            </Link>
            <Link
              to={portalPath}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#C2560A] hover:bg-[#A64706] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              {portalLabel}
            </Link>
          </div>

          <button
            type="button"
            className="md:hidden p-2 -mr-2 text-[#221F1D]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileOpen && (
          <div className="md:hidden bg-[#FDFBF7] border-b border-[#E4DCCD] px-6 py-4 space-y-3 shadow-sm">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-base font-medium text-[#221F1D] border-b border-[#E4DCCD]/60 last:border-b-0"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <Link to="/about" onClick={() => setMobileOpen(false)} className="text-sm text-[#5F564D] py-1">
                About Us
              </Link>
              <Link to="/testimonials" onClick={() => setMobileOpen(false)} className="text-sm text-[#5F564D] py-1">
                Testimonials
              </Link>
              <Link to="/contact" onClick={() => setMobileOpen(false)} className="text-sm text-[#5F564D] py-1">
                Contact & Support
              </Link>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <Link
                  to="/pujas"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-4 py-3 text-sm font-medium text-white bg-[#C2560A] hover:bg-[#A64706] rounded-md transition-colors"
                >
                  {language === 'hi' ? 'पूजा बुक करें' : 'Book Puja'}
                </Link>
                <Link
                  to={portalPath}
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-4 py-3 text-sm font-medium text-white bg-[#C2560A] hover:bg-[#A64706] rounded-md transition-colors"
                >
                  {portalLabel}
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#221F1D] text-[#EDE6DA] mt-20">
        <div className="max-w-[1200px] mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-4 gap-12">
          <div className="md:col-span-1 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">Mahakal Seva</h2>
            <p className="text-sm text-[#CFC6B8] leading-relaxed">
              {settings?.tagline || 'Authentic Vedic Puja Arrangements in Ujjain, Madhya Pradesh.'}
            </p>
            <div className="flex items-center gap-4 pt-2 text-xs text-[#CFC6B8]">
              <button
                type="button"
                onClick={() => setCurrency(currency === 'INR' ? 'USD' : 'INR')}
                className="underline underline-offset-4 hover:text-white transition-colors"
              >
                Currency: {currency}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
                className="underline underline-offset-4 hover:text-white transition-colors"
              >
                {language === 'en' ? 'हिन्दी' : 'English'}
              </button>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#D4AF37]">Sacred Services</h3>
            <ul className="space-y-2 text-[#CFC6B8]">
              <li><Link to="/pujas" className="hover:text-white transition-colors">All Pujas</Link></li>
              <li><Link to="/pujas/mangal-dosh-puja" className="hover:text-white transition-colors">Mangal Dosh Puja</Link></li>
              <li><Link to="/pujas/bhat-puja" className="hover:text-white transition-colors">Bhat Puja</Link></li>
              <li><Link to="/pujas/pitra-dosh-puja" className="hover:text-white transition-colors">Pitra Dosh Puja</Link></li>
              <li><Link to="/pujas/kaal-sarp-dosh-puja" className="hover:text-white transition-colors">Kaal Sarp Dosh Puja</Link></li>
            </ul>
          </div>

          <div className="space-y-3 text-sm">
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#D4AF37]">Explore & Help</h3>
            <ul className="space-y-2 text-[#CFC6B8]">
              <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
              <li><Link to="/calendar" className="hover:text-white transition-colors">Festival & Muhurat Calendar</Link></li>
              <li><Link to="/pandits" className="hover:text-white transition-colors">Our Pandits</Link></li>
              <li><Link to="/gallery" className="hover:text-white transition-colors">Photo Gallery</Link></li>
              <li><Link to="/testimonials" className="hover:text-white transition-colors">Devotee Experiences</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact Us</Link></li>
            </ul>
          </div>

          <div className="space-y-3 text-sm">
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#D4AF37]">Muhurat Updates</h3>
            <p className="text-[#CFC6B8] text-xs leading-relaxed">
              Receive verified upcoming festival and Ekadashi dates in Ujjain.
            </p>
            <form onSubmit={handleSubscribe} className="flex flex-col gap-2">
              <label htmlFor="newsletter-email" className="sr-only">Email address</label>
              <input
                id="newsletter-email"
                type="email"
                required
                value={newsEmail}
                onChange={(e) => setNewsEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 text-sm bg-[#2E2A27] border border-[#443E39] rounded-md text-white placeholder-[#9C9285] focus:outline-none focus:border-[#D96816]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#C2560A] hover:bg-[#A64706] text-white rounded-md transition-colors"
              >
                Subscribe
              </button>
              {newsMsg && <p className="text-xs text-emerald-300">{newsMsg}</p>}
              {newsErr && <p className="text-xs text-rose-300">{newsErr}</p>}
            </form>
            <p className="text-xs text-[#A89E90] pt-1">
              {settings?.phone || '+91 734 255 0108'} · {settings?.email || 'seva@mahakalseva.example'}
            </p>
          </div>
        </div>

        <div className="border-t border-[#36312D]">
          <div className="max-w-[1200px] mx-auto px-6 pt-6 pb-20 md:pb-6 md:pr-40 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-[#A89E90]">
            <p className="max-w-3xl leading-relaxed">
              {settings?.disclaimer ||
                'Mahakal Seva is an independent private platform coordinating Vedic pandits for personal pujas in Ujjain. Not officially affiliated with Shri Mahakaleshwar Temple Management Committee.'}
            </p>
            <p className="whitespace-nowrap shrink-0">© {new Date().getFullYear()} Mahakal Seva</p>
          </div>
        </div>
      </footer>

      <PujaChatbot />
    </div>
  );
}

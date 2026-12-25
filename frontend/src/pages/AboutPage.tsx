import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';
import { SafeImage } from '../components/SafeImage';

export function AboutPage() {
  const { settings } = useAuth();

  return (
    <>
      <SeoHead
        title="About Mahakal Seva — Our Mission & Ujjain Heritage"
        description="Learn how Mahakal Seva coordinates authentic Vedic pujas with independent experienced pandits in Ujjain."
      />
      <div className="max-w-[1040px] mx-auto px-6 py-12 space-y-14">
        <div className="border-b border-[#E4DCCD] pb-8 space-y-3">
          <p className="text-xs font-medium text-[#C2560A]">About Us</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#221F1D]">
            Transparent Vedic Puja Arrangements in Ujjain
          </h1>
          <p className="text-base text-[#5F564D] max-w-2xl leading-relaxed">
            {settings?.aboutMission ||
              'To make traditional Ujjain Vedic rituals transparent, respectful, and accessible to families worldwide with honest pricing and live booking tracking.'}
          </p>
        </div>

        <div className="rounded-lg overflow-hidden border border-[#E4DCCD] aspect-[16/8] bg-[#F4EFE6]">
          <SafeImage
            src="/src/assets/images/hero_ujjain_mahakal_1798178019976.jpg"
            alt="Ujjain sandstone temples overlooking the Shipra River"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <section className="space-y-2">
            <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Our Vision</h2>
            <p className="text-sm text-[#5F564D] leading-relaxed">
              {settings?.aboutVision ||
                'A trusted spiritual platform rooted in authentic Shastric practice, clear communication, and zero misleading claims.'}
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Service Philosophy</h2>
            <p className="text-sm text-[#5F564D] leading-relaxed">
              {settings?.aboutPhilosophy ||
                'Every ritual is performed patiently with pure samagri, proper Sankalp recitation, and respectful attention to each family’s tradition.'}
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Independent Clarity</h2>
            <p className="text-sm text-[#5F564D] leading-relaxed">
              {settings?.disclaimer ||
                'We are an independent private platform coordinating experienced pandits. We never claim official temple committee affiliation or guaranteed darshan passes.'}
            </p>
          </section>
        </div>

        <div className="p-8 bg-[#F4EFE6] border border-[#E4DCCD] rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Explore our ritual catalog</h2>
            <p className="text-sm text-[#5F564D]">Compare basic, standard, and premium arrangements for online or in-person visits.</p>
          </div>
          <Link to="/pujas" className="px-6 py-2.5 text-sm font-medium bg-[#C2560A] text-white rounded-md whitespace-nowrap">
            Browse Pujas
          </Link>
        </div>
      </div>
    </>
  );
}

import { CLUBBIN_AVATARS } from '@clubbin/shared';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  Heart,
  MapPin,
  Music2,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ClubbinAvatar } from '../components/avatars/ClubbinAvatar';
import { Footer } from '../components/layout/Footer';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { api } from '../lib/api';

interface VenueCard {
  id: string;
  name: string;
  coverImageUrl: string | null;
  venueType: string;
  musicCategories: string[];
  verificationStatus: string;
  city: { name: string };
  area: { name: string };
  activePromotion: { isSponsored: boolean } | null;
}

const SOUND_IMAGE =
  'https://images.unsplash.com/photo-1571266028243-e4733b0f0bb0?auto=format&fit=crop&w=1400&q=80';
const GROUP_IMAGE =
  'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1400&q=80';

export function LandingPage() {
  const { data: venuesData } = useQuery({
    queryKey: ['landing-venues'],
    queryFn: () => api.get<{ venues: VenueCard[] }>('/locations/venues?limit=4'),
    staleTime: 60 * 1000,
  });

  const featuredVenues = venuesData?.venues ?? [];

  return (
    <div className="min-h-screen bg-[#101014] clubbin-ambient text-[#FAF8FF]">
      <PublicNavbar />

      {/* HERO SECTION */}
      <section className="relative border-hairline-b overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-16 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-7">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#17171F] border-hairline text-xs text-[#A7A5B5]">
                <span className="w-2 h-2 rounded-full bg-gradient-to-r from-[#9B6BFF] to-[#FF5E9C]" />
                <span>Pune Launch · Mumbai · Delhi · Gurgaon · Bangalore</span>
              </div>

              <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[0.98] text-[#FAF8FF]">
                Your night.
                <br />
                Your people.
              </h1>

              <p className="text-base sm:text-lg text-[#A7A5B5] max-w-xl leading-relaxed">
                Want to go clubbing tonight but your friends are busy? Swipe through compatible
                partners and open crews heading to the same music and city—for free.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/register">
                  <Button size="lg" variant="primary">
                    Find your people
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Link to="/tonight">
                  <Button size="lg" variant="secondary">
                    Explore tonight
                  </Button>
                </Link>
              </div>

              {/* Illustrated Character Strip */}
              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center -space-x-2.5">
                  {CLUBBIN_AVATARS.slice(0, 6).map((av) => (
                    <ClubbinAvatar key={av.id} avatarId={av.id} size="sm" />
                  ))}
                </div>
                <p className="text-xs text-[#A7A5B5]">
                  Illustrated identities · Zero public personal photos
                </p>
              </div>
            </div>

            {/* Interactive Illustrative Discovery Card Preview */}
            <div className="lg:col-span-6 flex justify-center">
              <div className="w-full max-w-md rounded-3xl bg-[#20202B] border border-white/12 p-6 shadow-2xl space-y-5 relative">
                <div className="flex items-center justify-between">
                  <Badge variant="demo">Illustrative sample card</Badge>
                  <span className="text-xs font-medium text-[#D7FF64]">PUNE</span>
                </div>

                <div className="flex items-center gap-4">
                  <ClubbinAvatar avatarId="coral-kabir" size="xl" rounded="2xl" />
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#FAF8FF]">
                      Aarav, 21
                    </h2>
                    <p className="text-xs text-[#A7A5B5] flex items-center gap-1 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-[#FF8066]" />
                      Koregaon Park, Pune
                    </p>
                  </div>
                </div>

                <p className="text-sm italic text-[#FAF8FF]/90">
                  &ldquo;Quiet until the music gets good.&rdquo;
                </p>

                <div className="p-3.5 rounded-2xl bg-[#17171F] border-hairline">
                  <p className="text-[10px] uppercase tracking-widest text-[#55B8FF] font-semibold">
                    A little about me
                  </p>
                  <p className="text-xs text-[#FAF8FF] mt-1">
                    &ldquo;The one who makes every plan happen at 10 PM.&rdquo;
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#9B6BFF]/15 via-[#FF5E9C]/10 to-[#FF8066]/15 border border-white/10 space-y-1">
                  <p className="text-[11px] font-semibold text-[#D7FF64] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Tonight&apos;s Plan · Saturday · 9:30 PM
                  </p>
                  <p className="text-xs text-[#A7A5B5]">
                    Koregaon Park · Looking for: One clubbing partner
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <Link to="/explore">
                    <Button variant="secondary" className="w-full">
                      <X className="w-4 h-4 text-[#FF5E9C]" />
                      PASS
                    </Button>
                  </Link>
                  <Link to="/register">
                    <Button variant="primary" className="w-full">
                      <Heart className="w-4 h-4" />
                      I&apos;M IN
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW CLUBBIN WORKS */}
      <section id="how-it-works" className="py-20 lg:py-24 border-hairline-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-4">
              <p className="text-xs uppercase tracking-widest text-[#FF5E9C] mb-3">
                How Clubbin works
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#FAF8FF] leading-tight">
                I want to go out tonight. Let&apos;s find my people.
              </h2>
              <p className="text-sm text-[#A7A5B5] mt-4 leading-relaxed">
                No dating-app small talk, no spending profiles, and no fake promises. Just fun,
                compatible people heading out tonight.
              </p>
            </div>

            <div className="lg:col-span-8 space-y-4">
              {[
                {
                  num: '01',
                  accent: 'text-[#9B6BFF]',
                  title: 'Build your playful character identity in 60 seconds',
                  desc: 'Pick a nickname, grab an illustrated character avatar, and answer a few fun personality icebreakers—never upload personal photos.',
                },
                {
                  num: '02',
                  accent: 'text-[#FF5E9C]',
                  title: 'Swipe through partners or join an open crew',
                  desc: 'Swipe right on people whose social energy and music taste match yours, or request to join a group plan already heading out.',
                },
                {
                  num: '03',
                  accent: 'text-[#D7FF64]',
                  title: 'Match, chat, and coordinate your night',
                  desc: 'Once you mutually connect or get approved by a crew host, unlock private or group chat and align on time and venue.',
                },
              ].map((step) => (
                <div
                  key={step.num}
                  className="p-6 rounded-2xl bg-[#17171F] border-hairline flex flex-col sm:flex-row gap-4 sm:gap-6"
                >
                  <span className={`font-display text-2xl font-bold ${step.accent} shrink-0`}>
                    {step.num}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-[#FAF8FF]">{step.title}</h3>
                    <p className="text-sm text-[#A7A5B5] mt-1.5 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* MUSIC & CREW MATCHING */}
      <section className="py-20 lg:py-24 border-hairline-b bg-[#17171F]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[16/10] rounded-3xl overflow-hidden border border-white/10">
                <img
                  src={SOUND_IMAGE}
                  alt="DJ performing at a nightlife venue"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 space-y-5">
              <Badge variant="violet">Sound &amp; Social Energy</Badge>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#FAF8FF]">
                Find your kind of night.
              </h2>
              <p className="text-sm text-[#A7A5B5] leading-relaxed">
                Match on music, social battery, and tonight&apos;s plan—whether you&apos;re into
                late-night techno rooms, rooftop sundowners, hip-hop nights, or commercial sets.
              </p>
              <div className="flex flex-wrap gap-2">
                {['Techno', 'House', 'Hip-hop', 'Bollywood', 'Commercial', 'EDM', 'Indie'].map(
                  (genre) => (
                    <span
                      key={genre}
                      className="px-3 py-1.5 rounded-full bg-[#20202B] border-hairline text-xs text-[#FAF8FF] inline-flex items-center gap-1.5"
                    >
                      <Music2 className="w-3 h-3 text-[#FF5E9C]" />
                      {genre}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1 space-y-5">
              <Badge variant="blue">1-to-1 &amp; Open Crews</Badge>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#FAF8FF]">
                Pair up or join the crew.
              </h2>
              <p className="text-sm text-[#A7A5B5] leading-relaxed">
                Need one reliable partner to beat solo stag hassles, or want to jump into a
                4–6 person crew heading to the same venue? Both live right inside your swipe deck.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link to="/register">
                  <Button variant="primary">Create your profile</Button>
                </Link>
                <Link to="/explore">
                  <Button variant="secondary">
                    <Users className="w-4 h-4 text-[#55B8FF]" />
                    Browse open plans
                  </Button>
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6 order-1 lg:order-2">
              <div className="aspect-[16/10] rounded-3xl overflow-hidden border border-white/10">
                <img
                  src={GROUP_IMAGE}
                  alt="People enjoying music together at a club"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED PLACES */}
      <section className="py-20 lg:py-24 border-hairline-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#FF8066] mb-2 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Featured Places
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#FAF8FF]">
                Clubs, rooftops &amp; listening rooms
              </h2>
              <p className="text-xs text-[#A7A5B5] mt-2">
                Clubbin connects people; the venue controls entry, age checks, and guest-list
                approval.
              </p>
            </div>
            <Link to="/venues">
              <Button variant="secondary" size="sm">
                Explore Featured Places
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {featuredVenues.map((venue) => (
              <Link
                key={venue.id}
                to={`/venues/${venue.id}`}
                className="group rounded-2xl bg-[#17171F] border-hairline overflow-hidden hover:border-white/25 transition-colors flex flex-col sm:flex-row"
              >
                <div className="sm:w-48 h-48 sm:h-auto shrink-0 bg-[#20202B] overflow-hidden">
                  {venue.coverImageUrl && (
                    <img
                      src={venue.coverImageUrl}
                      alt={venue.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  )}
                </div>
                <div className="p-5 flex flex-col justify-between flex-1">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs text-[#A7A5B5]">
                        {venue.city.name} · {venue.area.name}
                      </span>
                      <Badge
                        variant={venue.verificationStatus === 'VERIFIED' ? 'verified' : 'demo'}
                      >
                        {venue.verificationStatus.replace('_', ' ')}
                      </Badge>
                    </div>
                    <h3 className="text-base font-semibold text-[#FAF8FF]">{venue.name}</h3>
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {venue.musicCategories.slice(0, 3).map((cat) => (
                        <Badge key={cat} variant="violet">
                          {cat}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-[#D7FF64] mt-4 inline-flex items-center gap-1">
                    View guest-list policy &amp; plans <ArrowRight className="w-3 h-3" />
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* TRUST & SAFETY */}
      <section className="py-20 lg:py-24 border-hairline-b bg-[#17171F]/40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="w-12 h-12 rounded-2xl bg-[#20202B] border border-[#D7FF64]/30 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6 text-[#D7FF64]" />
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#FAF8FF]">
            Safe, private, and built for real nights out.
          </h2>
          <p className="text-sm text-[#A7A5B5] max-w-2xl mx-auto leading-relaxed">
            Adults 21+ only. Random illustrated characters instead of public photos, private
            matching preferences, instant block &amp; report controls, and expiring trusted-contact
            plan links.
          </p>
          <div className="pt-2">
            <Link to="/register">
              <Button size="lg" variant="primary">
                Get started free
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

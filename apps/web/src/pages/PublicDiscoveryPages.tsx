import { MUSIC_GENRES } from '@clubbin/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ClubbinAvatar } from '../components/avatars/ClubbinAvatar';
import { AppShell, CityItem } from '../components/layout/AppShell';
import { Footer } from '../components/layout/Footer';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, ApiError } from '../lib/api';

function AdaptiveLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.onboardingCompleted) {
    return <AppShell>{children}</AppShell>;
  }
  return (
    <div className="min-h-screen bg-[#101014] clubbin-ambient text-[#FAF8FF] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
      <Footer />
    </div>
  );
}

interface PlanItem {
  id: string;
  title: string;
  planDate: string;
  startTime: string;
  endTime: string | null;
  planType: 'INDIVIDUAL' | 'GROUP';
  musicGenres: string[];
  desiredParticipants: number;
  entryNotes: string;
  description: string;
  status: string;
  isDemo: boolean;
  customVenueName: string | null;
  city: { id: string; name: string };
  area: { id: string; name: string } | null;
  venue: { id: string; name: string; coverImageUrl: string | null; verificationStatus: string } | null;
  creator: {
    id: string;
    profile: {
      nickname: string;
      avatarId: string;
      socialEnergy?: string | null;
      isIdentityVerified: boolean;
    } | null;
  };
}

interface GroupItem {
  id: string;
  name: string;
  description: string;
  targetDate: string;
  startTime: string;
  preferredMusic: string[];
  desiredSize: number;
  currentSize: number;
  availableSeats: number;
  status: string;
  isDemo: boolean;
  city: { name: string };
  area: { name: string } | null;
  venue: { name: string } | null;
  owner: { id: string; profile: { nickname: string; avatarId: string } | null };
  members: {
    userId: string;
    user: { id: string; profile: { nickname: string; avatarId: string } | null };
  }[];
  joinRequests?: { id: string; status: string }[];
}

function PlansAndGroupsBrowser({ tonightOnly }: { tonightOnly: boolean }) {
  const { user, selectedCityId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [cityId, setCityId] = useState(selectedCityId || '');
  const [music, setMusic] = useState('');
  const [planType, setPlanType] = useState('');
  const [tab, setTab] = useState<'plans' | 'groups'>('plans');

  const { data: cities = [] } = useQuery({
    queryKey: ['cities'],
    queryFn: () => api.get<CityItem[]>('/locations/cities'),
  });

  const activeCityId = cityId || selectedCityId;

  const { data: plansData, isLoading: plansLoading } = useQuery({
    queryKey: ['plans', { tonightOnly, activeCityId, music, planType }],
    queryFn: () => {
      const params = new URLSearchParams();
      if (tonightOnly) params.set('tonight', 'true');
      if (activeCityId) params.set('cityId', activeCityId);
      if (music) params.set('music', music);
      if (planType) params.set('planType', planType);
      return api.get<{ plans: PlanItem[] }>(`/plans?${params.toString()}`);
    },
  });

  const { data: groupsData, isLoading: groupsLoading } = useQuery({
    queryKey: ['groups', { activeCityId, music }],
    queryFn: () => {
      const params = new URLSearchParams();
      if (activeCityId) params.set('cityId', activeCityId);
      if (music) params.set('music', music);
      return api.get<{ groups: GroupItem[] }>(`/groups?${params.toString()}`);
    },
    enabled: tab === 'groups',
  });

  const handleRequestJoin = async (groupId: string) => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await api.post(`/groups/${groupId}/join`, {
        message: 'Hey! Would love to join for this night.',
      });
      toast({ kind: 'success', title: 'Join request sent to the crew host' });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Unable to request join',
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-hairline-b pb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#FF5E9C] mb-1.5">
            {tonightOnly ? 'Tonight in your city' : 'Nightlife discovery'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#FAF8FF]">
            {tonightOnly ? "Tonight's plans" : 'Explore plans & crews'}
          </h1>
          <p className="text-sm text-[#A7A5B5] mt-1.5">
            See who is heading out tonight. Plans expire automatically after the night ends.
          </p>
        </div>

        <Link to={user ? '/create-plan' : '/register'}>
          <Button variant="primary" size="sm">
            {user ? 'Create a Plan' : 'Join to post a plan'}
          </Button>
        </Link>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="inline-flex rounded-full bg-[#17171F] border-hairline p-1 self-start">
          <button
            onClick={() => setTab('plans')}
            className={`px-4 py-1.5 text-xs font-medium rounded-full transition-colors ${
              tab === 'plans'
                ? 'bg-[#20202B] text-[#FAF8FF]'
                : 'text-[#A7A5B5] hover:text-[#FAF8FF]'
            }`}
          >
            Clubbing plans
          </button>
          <button
            onClick={() => setTab('groups')}
            className={`px-4 py-1.5 text-xs font-medium rounded-full transition-colors ${
              tab === 'groups'
                ? 'bg-[#20202B] text-[#FAF8FF]'
                : 'text-[#A7A5B5] hover:text-[#FAF8FF]'
            }`}
          >
            Open crews
          </button>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <select
            aria-label="Filter by city"
            value={activeCityId}
            onChange={(e) => setCityId(e.target.value)}
            className="h-9 px-3 rounded-xl bg-[#17171F] border border-white/10 text-xs text-[#FAF8FF]"
          >
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by music"
            value={music}
            onChange={(e) => setMusic(e.target.value)}
            className="h-9 px-3 rounded-xl bg-[#17171F] border border-white/10 text-xs text-[#FAF8FF]"
          >
            <option value="">All music genres</option>
            {MUSIC_GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          {tab === 'plans' && (
            <select
              aria-label="Filter by plan type"
              value={planType}
              onChange={(e) => setPlanType(e.target.value)}
              className="h-9 px-3 rounded-xl bg-[#17171F] border border-white/10 text-xs text-[#FAF8FF]"
            >
              <option value="">1-to-1 &amp; Crew</option>
              <option value="INDIVIDUAL">1-to-1 Partner</option>
              <option value="GROUP">Crew Plan</option>
            </select>
          )}
        </div>
      </div>

      {tab === 'plans' ? (
        plansLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-60" />
            ))}
          </div>
        ) : (plansData?.plans ?? []).length === 0 ? (
          <EmptyState
            icon={<Calendar className="w-5 h-5" />}
            title="No active plans match these filters"
            description="Try switching cities or music vibes, or post the first plan for tonight."
            action={
              <Link to={user ? '/create-plan' : '/register'}>
                <Button size="sm">Create a Plan</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {plansData!.plans.map((plan) => (
              <Link
                key={plan.id}
                to={`/plans/${plan.id}`}
                className="rounded-2xl bg-[#17171F] border-hairline hover:border-white/25 transition-colors p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={plan.planType === 'GROUP' ? 'blue' : 'violet'}>
                      {plan.planType === 'GROUP' ? 'Crew plan' : '1-to-1 partner'}
                    </Badge>
                    {plan.isDemo && <Badge variant="demo">Demo</Badge>}
                  </div>

                  <div className="flex items-center gap-3">
                    <ClubbinAvatar avatarId={plan.creator.profile?.avatarId} size="md" />
                    <div className="min-w-0">
                      <h3 className="text-base font-medium text-[#FAF8FF] leading-snug truncate">
                        {plan.title}
                      </h3>
                      <p className="text-xs text-[#A7A5B5] mt-0.5 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 text-[#FF8066] shrink-0" />
                        {plan.area ? `${plan.area.name}, ` : ''}
                        {plan.city.name}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-[#A7A5B5] line-clamp-2 leading-relaxed">
                    {plan.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {plan.musicGenres.slice(0, 3).map((g) => (
                      <Badge key={g} variant="neutral">
                        {g}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-hairline-t flex items-center justify-between text-xs text-[#A7A5B5]">
                  <span>
                    {plan.planDate.slice(0, 10)} · {plan.startTime}
                  </span>
                  <span className="text-[#D7FF64] font-medium">
                    by {plan.creator.profile?.nickname}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )
      ) : groupsLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-52" />
          ))}
        </div>
      ) : (groupsData?.groups ?? []).length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No open crews found"
          description="Start your own crew in Create a Plan to coordinate a night out."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {groupsData!.groups.map((group) => {
            const pending = group.joinRequests?.[0]?.status === 'PENDING';
            const isOwner = user?.id === group.owner.id;
            return (
              <div
                key={group.id}
                className="rounded-2xl bg-[#17171F] border-hairline p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="accent">{group.availableSeats} spots left</Badge>
                      {group.isDemo && <Badge variant="demo">Demo</Badge>}
                    </div>
                    <span className="text-xs text-[#A7A5B5]">
                      {group.targetDate.slice(0, 10)} · {group.startTime}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#FAF8FF]">{group.name}</h3>
                  <p className="text-xs text-[#A7A5B5] leading-relaxed">{group.description}</p>
                  <div className="flex items-center -space-x-2">
                    {group.members.map((m) => (
                      <ClubbinAvatar key={m.userId} avatarId={m.user.profile?.avatarId} size="xs" />
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-hairline-t flex items-center justify-between gap-3">
                  <div className="text-xs text-[#A7A5B5]">
                    Host: <span className="text-[#FAF8FF]">{group.owner.profile?.nickname}</span>
                  </div>
                  {isOwner ? (
                    <Badge variant="neutral">Your crew</Badge>
                  ) : pending ? (
                    <Badge variant="warning">Request pending</Badge>
                  ) : (
                    <Button
                      size="sm"
                      disabled={group.status !== 'OPEN'}
                      onClick={() => handleRequestJoin(group.id)}
                    >
                      {group.status === 'OPEN' ? 'Request to join' : 'Full'}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ExplorePage() {
  return (
    <AdaptiveLayout>
      <PlansAndGroupsBrowser tonightOnly={false} />
    </AdaptiveLayout>
  );
}

export function TonightPage() {
  return (
    <AdaptiveLayout>
      <PlansAndGroupsBrowser tonightOnly={true} />
    </AdaptiveLayout>
  );
}

interface VenueListItem {
  id: string;
  name: string;
  description: string;
  coverImageUrl: string | null;
  venueType: string;
  musicCategories: string[];
  operatingHours: string;
  verificationStatus: string;
  distanceKm: number | null;
  activePlanCount: number;
  activePromotion: { title: string; tagline: string; isSponsored: boolean; isFeatured: boolean } | null;
  entryPolicy: {
    minimumAge: number;
    guestlistAvailable: boolean;
    coupleEntryNote: string;
    registrationDeadline: string | null;
    requiresConfirmation: boolean;
    sourceStatus: string;
  } | null;
  city: { id: string; name: string };
  area: { id: string; name: string };
}

export function VenuesPage() {
  const { selectedCityId } = useAuth();
  const { toast } = useToast();
  const [cityId, setCityId] = useState(selectedCityId || '');
  const [music, setMusic] = useState('');
  const [q, setQ] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const { data: cities = [] } = useQuery({
    queryKey: ['cities'],
    queryFn: () => api.get<CityItem[]>('/locations/cities'),
  });

  const activeCityId = cityId || selectedCityId;

  const { data, isLoading } = useQuery({
    queryKey: ['venues', { activeCityId, music, q, coords }],
    queryFn: () => {
      const params = new URLSearchParams();
      if (activeCityId && !coords) params.set('cityId', activeCityId);
      if (music) params.set('music', music);
      if (q) params.set('q', q);
      if (coords) {
        params.set('lat', String(coords.lat));
        params.set('lng', String(coords.lng));
        params.set('radiusKm', '25');
      }
      return api.get<{ venues: VenueListItem[] }>(`/locations/venues?${params.toString()}`);
    },
  });

  const requestApproxLocation = () => {
    if (!navigator.geolocation) {
      toast({ kind: 'error', title: 'Geolocation is not supported by your browser' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast({ kind: 'success', title: 'Sorted by approximate distance within 25 km' });
      },
      () => {
        toast({
          kind: 'info',
          title: 'Location permission declined',
          description: 'Select any city manually below.',
        });
      }
    );
  };

  const venues = data?.venues ?? [];
  const promotedVenues = venues.filter((v) => v.activePromotion);
  const directoryVenues = venues.filter((v) => !v.activePromotion);

  return (
    <AdaptiveLayout>
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Editorial Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-hairline-b pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FF8066] mb-1.5 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Featured Places
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#FAF8FF]">
              Where the night moves.
            </h1>
            <p className="text-sm text-[#A7A5B5] mt-2 max-w-2xl">
              Promoted rooms, nightlife spots, and transparent guest-list policies. Clubbin
              connects people—venues always control admission, age checks, and entry rules.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={requestApproxLocation}>
              <Navigation className="w-3.5 h-3.5 text-[#55B8FF]" />
              {coords ? 'Near me active' : 'Near me'}
            </Button>
            {coords && (
              <Button variant="ghost" size="sm" onClick={() => setCoords(null)}>
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Compact Search & Filters */}
        <div className="flex flex-wrap gap-3">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search clubs, rooftops, areas..."
            className="h-10 px-4 rounded-xl bg-[#17171F] border border-white/10 text-xs text-[#FAF8FF] placeholder:text-[#737186] w-full sm:w-72 focus:outline-none focus:border-[#9B6BFF]"
          />

          <select
            value={activeCityId}
            onChange={(e) => {
              setCoords(null);
              setCityId(e.target.value);
            }}
            className="h-10 px-3 rounded-xl bg-[#17171F] border border-white/10 text-xs text-[#FAF8FF]"
          >
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={music}
            onChange={(e) => setMusic(e.target.value)}
            className="h-10 px-3 rounded-xl bg-[#17171F] border border-white/10 text-xs text-[#FAF8FF]"
          >
            <option value="">All sounds</option>
            {MUSIC_GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-80" />
            ))}
          </div>
        ) : venues.length === 0 ? (
          <EmptyState
            icon={<MapPin className="w-5 h-5" />}
            title="No places match your filter"
            description="Try another city or clear your search query."
          />
        ) : (
          <div className="space-y-10">
            {/* Sponsored & Featured Spotlights */}
            {promotedVenues.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-display text-lg font-semibold text-[#FAF8FF]">
                  Promoted &amp; Featured Spotlights
                </h2>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {promotedVenues.map((venue) => (
                    <Link
                      key={venue.id}
                      to={`/venues/${venue.id}`}
                      className="group rounded-3xl bg-[#20202B] border border-white/12 hover:border-[#FF5E9C]/40 overflow-hidden flex flex-col transition-all shadow-xl"
                    >
                      <div className="aspect-[16/9] bg-[#17171F] relative overflow-hidden">
                        {venue.coverImageUrl && (
                          <img
                            src={venue.coverImageUrl}
                            alt={venue.name}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#101014] via-transparent to-transparent" />
                        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                          <Badge variant={venue.activePromotion?.isSponsored ? 'pink' : 'coral'}>
                            {venue.activePromotion?.isSponsored ? 'Sponsored' : 'Featured'}
                          </Badge>
                          <Badge
                            variant={
                              venue.verificationStatus === 'VERIFIED' ? 'verified' : 'demo'
                            }
                          >
                            {venue.verificationStatus.replace('_', ' ')}
                          </Badge>
                        </div>
                        <div className="absolute bottom-3 left-4 right-4">
                          <p className="text-xs text-[#D7FF64] font-medium">
                            {venue.activePromotion?.title}
                          </p>
                          <h3 className="font-display text-xl font-bold text-[#FAF8FF]">
                            {venue.name}
                          </h3>
                        </div>
                      </div>

                      <div className="p-5 space-y-3">
                        <p className="text-xs text-[#A7A5B5] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#FF8066]" />
                          {venue.area.name}, {venue.city.name} · {venue.operatingHours}
                        </p>
                        <p className="text-sm text-[#FAF8FF]/90 leading-relaxed">
                          {venue.activePromotion?.tagline || venue.description}
                        </p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {venue.musicCategories.map((cat) => (
                            <Badge key={cat} variant="violet">
                              {cat}
                            </Badge>
                          ))}
                          {venue.entryPolicy?.guestlistAvailable && (
                            <Badge variant="accent">Guest-list info available</Badge>
                          )}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Venue Directory */}
            <section className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#FAF8FF]">
                Nightlife Directory
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {directoryVenues.map((venue) => (
                  <Link
                    key={venue.id}
                    to={`/venues/${venue.id}`}
                    className="group rounded-2xl bg-[#17171F] border-hairline hover:border-white/25 overflow-hidden flex flex-col transition-colors"
                  >
                    <div className="aspect-[16/10] bg-[#20202B] relative overflow-hidden">
                      {venue.coverImageUrl && (
                        <img
                          src={venue.coverImageUrl}
                          alt={venue.name}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      )}
                      <div className="absolute top-3 left-3">
                        <Badge
                          variant={
                            venue.verificationStatus === 'VERIFIED' ? 'verified' : 'demo'
                          }
                        >
                          {venue.verificationStatus.replace('_', ' ')}
                        </Badge>
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex items-center justify-between text-xs text-[#A7A5B5] mb-1">
                          <span>
                            {venue.area.name}, {venue.city.name}
                          </span>
                          {venue.distanceKm !== null && <span>{venue.distanceKm} km</span>}
                        </div>
                        <h3 className="text-base font-semibold text-[#FAF8FF]">{venue.name}</h3>
                        <p className="text-xs text-[#A7A5B5] mt-1.5 line-clamp-2 leading-relaxed">
                          {venue.description}
                        </p>
                      </div>
                      <div className="pt-3 border-hairline-t flex items-center justify-between text-xs">
                        <span className="text-[#A7A5B5] truncate">
                          {venue.musicCategories.slice(0, 3).join(' · ')}
                        </span>
                        <span className="text-[#D7FF64] shrink-0 ml-2">
                          {venue.activePlanCount} active plans
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </AdaptiveLayout>
  );
}

export function VenueDetailPage() {
  const { id } = useParams();
  const { data: venue, isLoading } = useQuery({
    queryKey: ['venue', id],
    queryFn: () =>
      api.get<{
        id: string;
        name: string;
        address: string;
        description: string;
        coverImageUrl: string | null;
        venueType: string;
        musicCategories: string[];
        operatingHours: string;
        entryInfo: string;
        websiteUrl: string | null;
        officialGuestlistUrl: string | null;
        verificationStatus: string;
        city: { name: string };
        area: { name: string };
        entryPolicy: {
          minimumAge: number;
          dressCode: string;
          stagEntryNote: string;
          coupleEntryNote: string;
          guestlistAvailable: boolean;
          registrationDeadline: string | null;
          requiresConfirmation: boolean;
          disclaimer: string;
          sourceStatus: string;
        } | null;
        plans: PlanItem[];
      }>(`/locations/venues/${id}`),
    enabled: Boolean(id),
  });

  return (
    <AdaptiveLayout>
      {isLoading ? (
        <Skeleton className="h-96" />
      ) : !venue ? (
        <EmptyState title="Place not found" description="This venue listing does not exist." />
      ) : (
        <div className="max-w-5xl mx-auto space-y-8">
          <Link
            to="/venues"
            className="inline-flex items-center gap-1.5 text-xs text-[#A7A5B5] hover:text-[#FAF8FF]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Featured Places
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-5">
              <div className="aspect-[16/9] rounded-3xl overflow-hidden border border-white/10 bg-[#17171F]">
                {venue.coverImageUrl && (
                  <img
                    src={venue.coverImageUrl}
                    alt={venue.name}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={venue.verificationStatus === 'VERIFIED' ? 'verified' : 'demo'}>
                    Policy: {venue.verificationStatus.replace('_', ' ')}
                  </Badge>
                  <Badge variant="violet">{venue.venueType.replace('_', ' ')}</Badge>
                </div>
                <h1 className="font-display text-3xl font-bold text-[#FAF8FF]">{venue.name}</h1>
                <p className="text-sm text-[#A7A5B5] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#FF8066]" />
                  {venue.address}
                </p>
                <p className="text-sm text-[#FAF8FF]/90 leading-relaxed pt-1">{venue.description}</p>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-2xl bg-[#17171F] border-hairline p-5 space-y-4">
                <h2 className="text-sm font-semibold text-[#FAF8FF]">
                  Guest-List &amp; Entry Policies
                </h2>
                <div className="space-y-2.5 text-xs text-[#A7A5B5]">
                  <p className="flex items-start gap-2">
                    <Clock className="w-4 h-4 text-[#55B8FF] shrink-0 mt-0.5" />
                    <span>{venue.operatingHours}</span>
                  </p>
                  <p className="leading-relaxed">{venue.entryInfo}</p>

                  {venue.entryPolicy && (
                    <div className="pt-3 border-hairline-t space-y-2">
                      <p>
                        <strong className="text-[#FAF8FF]">Guest list:</strong>{' '}
                        {venue.entryPolicy.guestlistAvailable
                          ? 'Available (subject to venue registration & approval)'
                          : 'Not confirmed / door entry'}
                      </p>
                      {venue.entryPolicy.registrationDeadline && (
                        <p>
                          <strong className="text-[#FAF8FF]">Registration deadline:</strong>{' '}
                          {venue.entryPolicy.registrationDeadline}
                        </p>
                      )}
                      <p>
                        <strong className="text-[#FAF8FF]">Confirmation required:</strong>{' '}
                        {venue.entryPolicy.requiresConfirmation ? 'Yes, by venue' : 'Door check'}
                      </p>
                      <p>
                        <strong className="text-[#FAF8FF]">Minimum age:</strong>{' '}
                        {venue.entryPolicy.minimumAge}+
                      </p>
                      <p>
                        <strong className="text-[#FAF8FF]">Couple / Group eligibility:</strong>{' '}
                        {venue.entryPolicy.coupleEntryNote}
                      </p>
                      <p className="text-[11px] text-[#737186] pt-2 border-hairline-t">
                        Clubbin connects people; the venue controls entry.{' '}
                        {venue.entryPolicy.disclaimer}
                      </p>
                    </div>
                  )}
                </div>

                {venue.officialGuestlistUrl && (
                  <a
                    href={venue.officialGuestlistUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-[#D7FF64] hover:underline"
                  >
                    Official venue guest-list link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="rounded-2xl bg-[#17171F] border-hairline p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#FAF8FF]">
                    People planning to go ({venue.plans.length})
                  </h2>
                  <Link to="/create-plan">
                    <Button size="sm" variant="secondary">
                      Create Plan
                    </Button>
                  </Link>
                </div>

                {venue.plans.length === 0 ? (
                  <p className="text-xs text-[#737186]">
                    No active plans posted for this place yet. Start one!
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {venue.plans.map((p) => (
                      <Link
                        key={p.id}
                        to={`/plans/${p.id}`}
                        className="flex items-center gap-3 p-3 rounded-xl bg-[#20202B] hover:bg-[#282836] transition-colors"
                      >
                        <ClubbinAvatar avatarId={p.creator.profile?.avatarId} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#FAF8FF] truncate">{p.title}</p>
                          <p className="text-[11px] text-[#A7A5B5] mt-0.5">
                            {p.planDate.slice(0, 10)} · {p.startTime} · {p.creator.profile?.nickname}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdaptiveLayout>
  );
}

export function PlanDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const { data: plan, isLoading } = useQuery({
    queryKey: ['plan', id],
    queryFn: () => api.get<PlanItem>(`/plans/${id}`),
    enabled: Boolean(id),
  });

  const handleShareTrusted = async () => {
    try {
      const res = await api.post<{ shareUrl: string }>(`/plans/${id}/share-trusted`, {});
      setShareUrl(res.shareUrl);
      await navigator.clipboard?.writeText(res.shareUrl).catch(() => {});
      toast({ kind: 'success', title: 'Trusted-contact safety link generated & copied' });
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Unable to create safety link',
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  };

  const handleReportPlan = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await api.post('/safety/report', {
        targetType: 'PLAN',
        targetPlanId: id,
        reason: 'SAFETY_CONCERN',
        details: 'Reported via plan detail page for moderation review.',
      });
      toast({ kind: 'success', title: 'Report submitted to moderation' });
    } catch {
      toast({ kind: 'error', title: 'Could not submit report' });
    }
  };

  return (
    <AdaptiveLayout>
      {isLoading ? (
        <Skeleton className="h-72" />
      ) : !plan ? (
        <EmptyState title="Plan not found" description="This clubbing plan may have expired or been cancelled." />
      ) : (
        <div className="max-w-3xl mx-auto space-y-6">
          <Link
            to="/discover"
            className="inline-flex items-center gap-1.5 text-xs text-[#A7A5B5] hover:text-[#FAF8FF]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to discovery
          </Link>

          <div className="rounded-3xl bg-[#17171F] border border-white/10 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Badge variant="violet">{plan.planType}</Badge>
                <Badge variant={plan.status === 'ACTIVE' ? 'accent' : 'warning'}>
                  {plan.status}
                </Badge>
                {plan.isDemo && <Badge variant="demo">Demo</Badge>}
              </div>
              <span className="text-xs text-[#A7A5B5]">
                {plan.planDate.slice(0, 10)} · {plan.startTime} IST
              </span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF8FF]">
                {plan.title}
              </h1>
              <p className="text-sm text-[#A7A5B5] mt-2 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#FF8066]" />
                {plan.city.name}
                {plan.area ? ` · ${plan.area.name}` : ''}
                {plan.venue
                  ? ` · ${plan.venue.name}`
                  : plan.customVenueName
                    ? ` · ${plan.customVenueName}`
                    : ''}
              </p>
            </div>

            <p className="text-sm text-[#FAF8FF]/90 leading-relaxed">{plan.description}</p>

            <div className="flex flex-wrap gap-2">
              {plan.musicGenres.map((g) => (
                <Badge key={g} variant="pink">
                  {g}
                </Badge>
              ))}
            </div>

            {plan.entryNotes && (
              <div className="p-4 rounded-2xl bg-[#20202B] text-xs text-[#A7A5B5]">
                <strong className="text-[#FAF8FF]">Note: </strong>
                {plan.entryNotes}
              </div>
            )}

            <div className="pt-4 border-hairline-t flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <ClubbinAvatar avatarId={plan.creator.profile?.avatarId} size="md" />
                <div>
                  <p className="text-sm font-medium text-[#FAF8FF] flex items-center gap-1.5">
                    {plan.creator.profile?.nickname}
                    {plan.creator.profile?.isIdentityVerified && (
                      <ShieldCheck className="w-3.5 h-3.5 text-[#D7FF64]" />
                    )}
                  </p>
                  <p className="text-xs text-[#737186]">Plan organizer</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {user ? (
                  <>
                    <Button variant="secondary" size="sm" onClick={handleShareTrusted}>
                      <Share2 className="w-3.5 h-3.5" />
                      Safety link
                    </Button>
                    <Link to="/discover">
                      <Button size="sm">Swipe in {plan.city.name}</Button>
                    </Link>
                    <Button variant="ghost" size="sm" onClick={handleReportPlan}>
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Report
                    </Button>
                  </>
                ) : (
                  <Link to="/register">
                    <Button size="sm">Sign up to connect</Button>
                  </Link>
                )}
              </div>
            </div>

            {shareUrl && (
              <div className="p-3.5 rounded-xl bg-[#20202B] border border-[#D7FF64]/30 text-xs space-y-1">
                <p className="text-[#D7FF64] font-medium">
                  Expiring safety share link (auto-expires when this plan ends):
                </p>
                <p className="text-[#FAF8FF] break-all">{shareUrl}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </AdaptiveLayout>
  );
}

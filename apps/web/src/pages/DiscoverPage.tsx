import { GENDERS, MUSIC_GENRES, SOCIAL_ENERGY_OPTIONS } from '@clubbin/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AnimatePresence,
  motion,
  PanInfo,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import {
  Ban,
  Calendar,
  Clock,
  Flag,
  Heart,
  MapPin,
  MessageSquare,
  Music2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClubbinAvatar } from '../components/avatars/ClubbinAvatar';
import { AppShell, CityItem } from '../components/layout/AppShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { EmptyState, Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, ApiError } from '../lib/api';

interface Candidate {
  id: string;
  nickname: string;
  age: number | null;
  gender: string | null;
  bio: string;
  avatarId: string;
  socialEnergy: string | null;
  personalityAnswers: { questionId: string; prompt: string; answer: string }[];
  city: { id: string; name: string };
  areas: { id: string; name: string }[];
  musicPreferences: string[];
  nightlifePreferences: string[];
  interests: string[];
  lookingFor: string[];
  isIdentityVerified: boolean;
  isDemo: boolean;
  activePlan: {
    id: string;
    title: string;
    planDate: string;
    startTime: string;
    planType: string;
    venueName: string | null;
    areaName: string | null;
  } | null;
  compatibility: {
    score: number;
  };
}

interface GroupCardItem {
  id: string;
  name: string;
  description: string;
  targetDate: string;
  startTime: string;
  preferredMusic: string[];
  desiredSize: number;
  currentSize: number;
  availableSeats: number;
  requiresApproval: boolean;
  memberRequirements: string;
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

function SwipeCard({
  candidate,
  isTop,
  onSwipe,
  onBlock,
  onReport,
}: {
  candidate: Candidate;
  isTop: boolean;
  onSwipe: (direction: 'LIKE' | 'PASS') => void;
  onBlock: () => void;
  onReport: () => void;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-14, 14]);
  const likeOpacity = useTransform(x, [30, 120], [0, 1]);
  const nopeOpacity = useTransform(x, [-120, -30], [1, 0]);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (!isTop) return;
    if (info.offset.x > 105 || info.velocity.x > 450) {
      onSwipe('LIKE');
    } else if (info.offset.x < -105 || info.velocity.x < -450) {
      onSwipe('PASS');
    }
  };

  return (
    <motion.div
      style={isTop ? { x, rotate } : undefined}
      drag={isTop ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={handleDragEnd}
      initial={{ scale: 0.96, opacity: 0, y: 12 }}
      animate={{ scale: isTop ? 1 : 0.95, opacity: isTop ? 1 : 0.55, y: isTop ? 0 : 12 }}
      exit={{ x: 320, opacity: 0, transition: { duration: 0.2 } }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className={`absolute inset-0 rounded-3xl bg-[#20202B] border border-white/12 shadow-2xl overflow-hidden flex flex-col justify-between select-none ${
        isTop ? 'z-20 cursor-grab active:cursor-grabbing' : 'z-10 pointer-events-none'
      }`}
    >
      {/* Drag Stamps */}
      {isTop && (
        <>
          <motion.div
            style={{ opacity: likeOpacity }}
            className="pointer-events-none absolute top-6 left-6 z-30 px-4 py-1.5 rounded-xl border-2 border-[#D7FF64] bg-[#101014]/85 text-[#D7FF64] font-display font-bold tracking-wider text-lg -rotate-12"
          >
            I&apos;M IN
          </motion.div>
          <motion.div
            style={{ opacity: nopeOpacity }}
            className="pointer-events-none absolute top-6 right-6 z-30 px-4 py-1.5 rounded-xl border-2 border-[#FF5E9C] bg-[#101014]/85 text-[#FF5E9C] font-display font-bold tracking-wider text-lg rotate-12"
          >
            PASS
          </motion.div>
        </>
      )}

      {/* Card Header with Vibrant Character Avatar */}
      <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Badge variant="violet">
              {candidate.lookingFor.includes('INDIVIDUAL_PARTNER')
                ? '1-to-1 Partner'
                : 'Crew Member'}
            </Badge>
            {candidate.isDemo && <Badge variant="demo">Demo</Badge>}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReport();
              }}
              className="p-1.5 rounded-full text-[#737186] hover:text-[#FF8066] hover:bg-white/5"
              title="Report user"
              aria-label="Report user"
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onBlock();
              }}
              className="p-1.5 rounded-full text-[#737186] hover:text-[#FF5E9C] hover:bg-white/5"
              title="Block user"
              aria-label="Block user"
            >
              <Ban className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Avatar + Core Identity */}
        <div className="flex items-center gap-4">
          <ClubbinAvatar avatarId={candidate.avatarId} size="xl" rounded="2xl" />
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold text-[#FAF8FF] flex items-center gap-1.5 flex-wrap">
              <span>{candidate.nickname}</span>
              {candidate.age && <span className="text-[#A7A5B5] font-medium">, {candidate.age}</span>}
              {candidate.isIdentityVerified && (
                <ShieldCheck className="w-4 h-4 text-[#D7FF64]" />
              )}
            </h2>
            <p className="text-xs text-[#A7A5B5] flex items-center gap-1 mt-1">
              <MapPin className="w-3.5 h-3.5 text-[#FF8066]" />
              {candidate.areas[0]?.name ? `${candidate.areas[0].name}, ` : ''}
              {candidate.city.name}
            </p>
            {candidate.gender && (
              <p className="text-[11px] text-[#737186] mt-0.5 capitalize">
                {candidate.gender.toLowerCase().replace(/_/g, ' ')}
              </p>
            )}
          </div>
        </div>

        {candidate.bio && (
          <p className="text-sm text-[#FAF8FF]/95 leading-relaxed italic">
            &ldquo;{candidate.bio}&rdquo;
          </p>
        )}

        {/* Social Energy & Personality Icebreakers */}
        {(candidate.socialEnergy || candidate.personalityAnswers.length > 0) && (
          <div className="space-y-2.5">
            {candidate.socialEnergy && (
              <div className="p-3 rounded-2xl bg-[#17171F] border-hairline">
                <p className="text-[10px] uppercase tracking-widest text-[#55B8FF] font-semibold">
                  Social Energy
                </p>
                <p className="text-xs text-[#FAF8FF] mt-1">{candidate.socialEnergy}</p>
              </div>
            )}
            {candidate.personalityAnswers
              .filter((p) => p.questionId !== 'social_energy')
              .slice(0, 2)
              .map((qa) => (
                <div key={qa.questionId} className="p-3 rounded-2xl bg-[#17171F] border-hairline">
                  <p className="text-[11px] text-[#A7A5B5]">{qa.prompt}</p>
                  <p className="text-xs font-medium text-[#FAF8FF] mt-1">{qa.answer}</p>
                </div>
              ))}
          </div>
        )}

        {/* Music & Interests */}
        <div className="flex flex-wrap gap-1.5">
          {candidate.musicPreferences.slice(0, 4).map((m) => (
            <span
              key={m}
              className="px-2.5 py-1 rounded-full bg-[#9B6BFF]/15 border border-[#9B6BFF]/25 text-[11px] text-[#FAF8FF] inline-flex items-center gap-1"
            >
              <Music2 className="w-3 h-3 text-[#FF5E9C]" />
              {m}
            </span>
          ))}
          {candidate.interests.slice(0, 3).map((int) => (
            <span
              key={int}
              className="px-2.5 py-1 rounded-full bg-[#17171F] border border-white/10 text-[11px] text-[#A7A5B5]"
            >
              {int}
            </span>
          ))}
        </div>

        {/* Active Plan Strip */}
        {candidate.activePlan && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#9B6BFF]/15 via-[#FF5E9C]/10 to-[#FF8066]/15 border border-white/12">
            <div className="flex items-center justify-between text-[11px] text-[#D7FF64] font-semibold uppercase tracking-wider">
              <span>Current Plan</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {candidate.activePlan.planDate} · {candidate.activePlan.startTime}
              </span>
            </div>
            <p className="text-sm font-medium text-[#FAF8FF] mt-1">
              {candidate.activePlan.title}
            </p>
            <p className="text-xs text-[#A7A5B5] mt-0.5">
              {candidate.activePlan.venueName || candidate.activePlan.areaName || candidate.city.name}
              {' · '}Looking for:{' '}
              {candidate.activePlan.planType === 'GROUP' ? 'Group crew' : 'One clubbing partner'}
            </p>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      {isTop && (
        <div className="p-4 pt-3 border-hairline-t bg-[#17171F]/80 grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => onSwipe('PASS')}
            className="border-white/10 hover:border-[#FF5E9C]/40"
          >
            <X className="w-4 h-4 text-[#FF5E9C]" />
            <span>PASS</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={() => onSwipe('LIKE')}
          >
            <Heart className="w-4 h-4" />
            <span>I&apos;M IN</span>
          </Button>
        </div>
      )}
    </motion.div>
  );
}

export function DiscoverPage() {
  const { user, selectedCityId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [feedType, setFeedType] = useState<'partners' | 'groups'>('partners');
  const [cityId, setCityId] = useState(selectedCityId || user?.profile?.cityId || '');
  const [areaId, setAreaId] = useState('');
  const [music, setMusic] = useState('');
  const [date, setDate] = useState('');
  const [timeWindow, setTimeWindow] = useState<'ANY' | 'EARLY' | 'PEAK' | 'LATE'>('ANY');
  const [partnerGender, setPartnerGender] = useState('');
  const [socialEnergy, setSocialEnergy] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [passedGroupIds, setPassedGroupIds] = useState<string[]>([]);
  const [matchPopup, setMatchPopup] = useState<{
    nickname: string;
    avatarId: string;
    conversationId?: string;
  } | null>(null);

  const { data: cities = [] } = useQuery({
    queryKey: ['cities'],
    queryFn: () => api.get<CityItem[]>('/locations/cities'),
  });

  const activeCityId = cityId || selectedCityId || user?.profile?.cityId || '';
  const activeCity = cities.find((c) => c.id === activeCityId);

  const { data, isLoading, refetch } = useQuery({
    queryKey: [
      'discover',
      { activeCityId, areaId, music, date, timeWindow, partnerGender, socialEnergy },
    ],
    queryFn: () => {
      const params = new URLSearchParams();
      if (activeCityId) params.set('cityId', activeCityId);
      if (areaId) params.set('areaId', areaId);
      if (music) params.set('music', music);
      if (date) params.set('date', date);
      if (timeWindow !== 'ANY') params.set('timeWindow', timeWindow);
      if (partnerGender) params.set('partnerGender', partnerGender);
      if (socialEnergy) params.set('socialEnergy', socialEnergy);
      return api.get<{ candidates: Candidate[] }>(`/matchmaking/discover?${params.toString()}`);
    },
    enabled: Boolean(user?.onboardingCompleted),
  });

  const { data: groupsData, isLoading: groupsLoading } = useQuery({
    queryKey: ['discover-groups', { activeCityId, areaId, music, date }],
    queryFn: () => {
      const params = new URLSearchParams();
      if (activeCityId) params.set('cityId', activeCityId);
      if (areaId) params.set('areaId', areaId);
      if (music) params.set('music', music);
      if (date) params.set('date', date);
      return api.get<{ groups: GroupCardItem[] }>(`/groups?${params.toString()}`);
    },
    enabled: Boolean(user?.onboardingCompleted),
  });

  const { data: featuredVenuesData } = useQuery({
    queryKey: ['contextual-featured-place', activeCityId],
    queryFn: () =>
      api.get<{
        venues: {
          id: string;
          name: string;
          coverImageUrl: string | null;
          area: { name: string };
          activePromotion: { title: string; isSponsored: boolean } | null;
        }[];
      }>(`/locations/venues?cityId=${activeCityId}&limit=1`),
    enabled: Boolean(activeCityId),
  });

  const candidates = data?.candidates ?? [];
  const openGroups = (groupsData?.groups ?? []).filter(
    (g) =>
      g.status === 'OPEN' &&
      g.owner.id !== user?.id &&
      !passedGroupIds.includes(g.id) &&
      !g.members.some((m) => m.userId === user?.id)
  );

  const handleSwipe = async (cand: Candidate, direction: 'LIKE' | 'PASS') => {
    try {
      const res = await api.post<{ matched: boolean; conversationId?: string }>(
        '/matchmaking/swipe',
        { targetUserId: cand.id, direction }
      );
      queryClient.invalidateQueries({ queryKey: ['discover'] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      if (res.matched) {
        setMatchPopup({
          nickname: cand.nickname,
          avatarId: cand.avatarId,
          conversationId: res.conversationId,
        });
      } else if (direction === 'LIKE') {
        toast({ kind: 'success', title: `Liked ${cand.nickname}` });
      }
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Action failed',
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  };

  const handleJoinGroup = async (group: GroupCardItem) => {
    try {
      const res = await api.post<{ autoAccepted?: boolean; conversationId?: string }>(
        `/groups/${group.id}/join`,
        { message: 'Hey! Would love to join your crew for the night.' }
      );
      toast({
        kind: 'success',
        title: res.autoAccepted ? `Joined ${group.name}!` : 'Join request sent to host',
      });
      queryClient.invalidateQueries({ queryKey: ['discover-groups'] });
      queryClient.invalidateQueries({ queryKey: ['my-groups'] });
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Unable to request join',
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  };

  const handleBlock = async (cand: Candidate) => {
    await api.post('/safety/block', { userId: cand.id, reason: 'Blocked from discovery' });
    toast({ kind: 'info', title: `${cand.nickname} blocked` });
    refetch();
  };

  const handleReport = async (cand: Candidate) => {
    await api.post('/safety/report', {
      targetType: 'USER',
      targetUserId: cand.id,
      reason: 'SAFETY_CONCERN',
      details: 'Reported via discovery card.',
    });
    toast({ kind: 'success', title: 'Report submitted for review' });
  };

  const featuredVenue = featuredVenuesData?.venues?.[0];

  const rightPanel = (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#17171F] border-hairline p-4 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D7FF64]">
          Want to lead tonight?
        </p>
        <p className="text-xs text-[#A7A5B5] leading-relaxed">
          Post a quick 1-to-1 partner plan or start a crew for tonight so people in{' '}
          {activeCity?.name || 'your city'} find you first.
        </p>
        <Link to="/create-plan" className="block">
          <Button size="sm" variant="lime" className="w-full">
            Create a plan
          </Button>
        </Link>
      </div>

      {featuredVenue && (
        <Link
          to={`/venues/${featuredVenue.id}`}
          className="block rounded-2xl bg-[#17171F] border-hairline overflow-hidden hover:border-white/20 transition-colors"
        >
          {featuredVenue.coverImageUrl && (
            <div className="h-28 bg-[#20202B] relative">
              <img
                src={featuredVenue.coverImageUrl}
                alt={featuredVenue.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-2 left-2">
                <Badge variant="pink">
                  {featuredVenue.activePromotion?.isSponsored ? 'Sponsored' : 'Featured Place'}
                </Badge>
              </div>
            </div>
          )}
          <div className="p-3.5">
            <p className="text-xs font-medium text-[#FAF8FF]">{featuredVenue.name}</p>
            <p className="text-[11px] text-[#A7A5B5] mt-0.5">{featuredVenue.area.name}</p>
          </div>
        </Link>
      )}
    </div>
  );

  return (
    <AppShell rightPanel={rightPanel}>
      <div className="max-w-lg mx-auto space-y-4">
        {/* Compact Mode Switcher & Filter Button */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-full bg-[#17171F] border-hairline p-1">
            <button
              type="button"
              onClick={() => setFeedType('partners')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                feedType === 'partners'
                  ? 'bg-gradient-to-r from-[#9B6BFF] to-[#FF5E9C] text-[#FAF8FF]'
                  : 'text-[#A7A5B5] hover:text-[#FAF8FF]'
              }`}
            >
              People ({candidates.length})
            </button>
            <button
              type="button"
              onClick={() => setFeedType('groups')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                feedType === 'groups'
                  ? 'bg-gradient-to-r from-[#55B8FF] to-[#9B6BFF] text-[#FAF8FF]'
                  : 'text-[#A7A5B5] hover:text-[#FAF8FF]'
              }`}
            >
              Open Crews ({openGroups.length})
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setFiltersOpen((o) => !o)}
            className="rounded-full"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#D7FF64]" />
            <span>Filters</span>
          </Button>
        </div>

        {/* Compact Collapsible Filters (Zero budget/spending filters) */}
        <AnimatePresence>
          {filtersOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-2xl bg-[#17171F] border-hairline p-4 grid grid-cols-2 gap-3 mb-2">
                <div>
                  <label className="block text-[11px] text-[#A7A5B5] mb-1">City</label>
                  <select
                    value={activeCityId}
                    onChange={(e) => {
                      setCityId(e.target.value);
                      setAreaId('');
                    }}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#101014] border border-white/10 text-xs text-[#FAF8FF]"
                  >
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[#A7A5B5] mb-1">Area</label>
                  <select
                    value={areaId}
                    onChange={(e) => setAreaId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#101014] border border-white/10 text-xs text-[#FAF8FF]"
                  >
                    <option value="">All areas</option>
                    {(activeCity?.areas ?? []).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[#A7A5B5] mb-1">Music vibe</label>
                  <select
                    value={music}
                    onChange={(e) => setMusic(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#101014] border border-white/10 text-xs text-[#FAF8FF]"
                  >
                    <option value="">All music</option>
                    {MUSIC_GENRES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[#A7A5B5] mb-1">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#101014] border border-white/10 text-xs text-[#FAF8FF]"
                  />
                </div>

                {feedType === 'partners' && (
                  <>
                    <div>
                      <label className="block text-[11px] text-[#A7A5B5] mb-1">Time</label>
                      <select
                        value={timeWindow}
                        onChange={(e) =>
                          setTimeWindow(e.target.value as 'ANY' | 'EARLY' | 'PEAK' | 'LATE')
                        }
                        className="w-full h-9 px-2.5 rounded-xl bg-[#101014] border border-white/10 text-xs text-[#FAF8FF]"
                      >
                        <option value="ANY">Any time</option>
                        <option value="EARLY">Early (5–9 PM)</option>
                        <option value="PEAK">Peak (9–11 PM)</option>
                        <option value="LATE">Late (11 PM+)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#A7A5B5] mb-1">
                        Partner preference
                      </label>
                      <select
                        value={partnerGender}
                        onChange={(e) => setPartnerGender(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-xl bg-[#101014] border border-white/10 text-xs text-[#FAF8FF]"
                      >
                        <option value="">From profile</option>
                        {GENDERS.map((g) => (
                          <option key={g} value={g}>
                            {g.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-2">
                      <label className="block text-[11px] text-[#A7A5B5] mb-1">
                        Social energy
                      </label>
                      <select
                        value={socialEnergy}
                        onChange={(e) => setSocialEnergy(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-xl bg-[#101014] border border-white/10 text-xs text-[#FAF8FF]"
                      >
                        <option value="">Any energy</option>
                        {SOCIAL_ENERGY_OPTIONS.map((se) => (
                          <option key={se} value={se}>
                            {se}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div className="col-span-2 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setAreaId('');
                      setMusic('');
                      setDate('');
                      setTimeWindow('ANY');
                      setPartnerGender('');
                      setSocialEnergy('');
                    }}
                  >
                    Reset filters
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* SWIPE STACK: INDIVIDUAL PARTNERS */}
        {feedType === 'partners' ? (
          isLoading ? (
            <Skeleton className="h-[560px] rounded-3xl" />
          ) : candidates.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="w-6 h-6 text-[#FF5E9C]" />}
              title="You've seen everyone nearby"
              description="Check out Open Crews to join a group tonight, or post your own clubbing plan so people can find you."
              action={
                <div className="flex flex-wrap justify-center gap-2.5">
                  <Button size="sm" variant="secondary" onClick={() => setFeedType('groups')}>
                    Browse Open Crews
                  </Button>
                  <Link to="/create-plan">
                    <Button size="sm" variant="primary">
                      Create a Plan
                    </Button>
                  </Link>
                </div>
              }
            />
          ) : (
            <div className="relative h-[570px] sm:h-[600px] w-full">
              <AnimatePresence>
                {candidates
                  .slice(0, 2)
                  .reverse()
                  .map((cand, idx, arr) => {
                    const isTop = idx === arr.length - 1;
                    return (
                      <SwipeCard
                        key={cand.id}
                        candidate={cand}
                        isTop={isTop}
                        onSwipe={(dir) => handleSwipe(cand, dir)}
                        onBlock={() => handleBlock(cand)}
                        onReport={() => handleReport(cand)}
                      />
                    );
                  })}
              </AnimatePresence>
            </div>
          )
        ) : /* SWIPE / JOIN CARDS: OPEN CREWS (GROUP PLANS) */ groupsLoading ? (
          <Skeleton className="h-[520px] rounded-3xl" />
        ) : openGroups.length === 0 ? (
          <EmptyState
            icon={<Users className="w-6 h-6 text-[#55B8FF]" />}
            title="No open crews right now"
            description="Start your own crew in a few seconds and invite compatible people to join your night."
            action={
              <Link to="/create-plan">
                <Button size="sm">Build a Crew</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {openGroups.map((group) => {
              const requested = group.joinRequests?.[0]?.status === 'PENDING';
              return (
                <motion.div
                  key={group.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-3xl bg-[#20202B] border border-white/12 p-6 space-y-5 shadow-xl"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="blue">Open Crew</Badge>
                      <Badge variant="accent">{group.availableSeats} spots left</Badge>
                      {group.isDemo && <Badge variant="demo">Demo</Badge>}
                    </div>
                    <span className="text-xs text-[#A7A5B5] inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#FF8066]" />
                      {group.targetDate.slice(0, 10)} · {group.startTime}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#FAF8FF]">
                      {group.name}
                    </h2>
                    <p className="text-xs text-[#A7A5B5] mt-1 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#FF8066]" />
                      {group.venue?.name || group.area?.name || group.city.name} ·{' '}
                      {group.city.name}
                    </p>
                  </div>

                  <p className="text-sm text-[#FAF8FF]/90 leading-relaxed">{group.description}</p>

                  {/* Stacked Illustrated Avatars of Current Crew Members */}
                  <div className="p-3.5 rounded-2xl bg-[#17171F] border-hairline flex items-center justify-between gap-3">
                    <div className="flex items-center -space-x-2.5">
                      {group.members.map((m) => (
                        <ClubbinAvatar
                          key={m.userId}
                          avatarId={m.user.profile?.avatarId}
                          size="sm"
                        />
                      ))}
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-medium text-[#FAF8FF]">
                        {group.currentSize} of {group.desiredSize} joined
                      </p>
                      <p className="text-[11px] text-[#A7A5B5]">
                        {group.requiresApproval ? 'Host approves requests' : 'Instant join open'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {group.preferredMusic.map((m) => (
                      <Badge key={m} variant="violet">
                        {m}
                      </Badge>
                    ))}
                  </div>

                  {group.memberRequirements && (
                    <p className="text-xs text-[#A7A5B5]">Note: {group.memberRequirements}</p>
                  )}

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => setPassedGroupIds((prev) => [...prev, group.id])}
                    >
                      <X className="w-4 h-4 text-[#FF5E9C]" />
                      Skip
                    </Button>
                    {requested ? (
                      <Button variant="outline" size="md" disabled>
                        Request Pending
                      </Button>
                    ) : (
                      <Button variant="primary" size="md" onClick={() => handleJoinGroup(group)}>
                        <UserPlus className="w-4 h-4" />
                        {group.requiresApproval ? 'Request to Join' : 'Join Crew'}
                      </Button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mutual Match Celebration Modal */}
      <Modal
        open={Boolean(matchPopup)}
        onClose={() => setMatchPopup(null)}
        title="It's a match!"
      >
        <AnimatePresence>
          {matchPopup && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center space-y-5 py-3"
            >
              <div className="flex items-center justify-center gap-4">
                <ClubbinAvatar avatarId={user?.profile?.avatarId} size="xl" rounded="full" />
                <span className="w-8 h-8 rounded-full bg-gradient-to-r from-[#9B6BFF] to-[#FF5E9C] flex items-center justify-center">
                  <Heart className="w-4 h-4 text-[#FAF8FF]" />
                </span>
                <ClubbinAvatar avatarId={matchPopup.avatarId} size="xl" rounded="full" />
              </div>

              <div>
                <h3 className="font-display text-2xl font-bold text-[#FAF8FF]">
                  You &amp; {matchPopup.nickname} are in!
                </h3>
                <p className="text-sm text-[#A7A5B5] mt-1.5">
                  Private chat is unlocked—coordinate where and when you&apos;re meeting tonight.
                </p>
              </div>

              <div className="flex justify-center gap-3 pt-1">
                <Button variant="secondary" onClick={() => setMatchPopup(null)}>
                  Keep swiping
                </Button>
                <Link
                  to={
                    matchPopup.conversationId ? `/chat/${matchPopup.conversationId}` : '/chat'
                  }
                >
                  <Button variant="primary">
                    <MessageSquare className="w-4 h-4" />
                    Start chatting
                  </Button>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Modal>
    </AppShell>
  );
}

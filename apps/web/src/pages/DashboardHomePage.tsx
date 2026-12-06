import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Calendar, Compass, Flame, MapPin, PlusSquare, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell, CityItem } from '../components/layout/AppShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';

export function DashboardHomePage() {
  const { user, selectedCityId } = useAuth();
  const cityId = selectedCityId || user?.profile?.cityId || '';

  const { data: cities = [] } = useQuery({
    queryKey: ['cities'],
    queryFn: () => api.get<CityItem[]>('/locations/cities'),
  });

  const activeCity = cities.find((c) => c.id === cityId);

  const { data: discoverData, isLoading: recLoading } = useQuery({
    queryKey: ['home-discover', cityId],
    queryFn: () =>
      api.get<{
        candidates: {
          id: string;
          nickname: string;
          age: number | null;
          avatarUrl: string | null;
          musicPreferences: string[];
          compatibility: { score: number };
          activePlan: { title: string; startTime: string } | null;
        }[];
      }>(`/matchmaking/discover?cityId=${cityId}&limit=4`),
    enabled: Boolean(cityId && user?.onboardingCompleted),
  });

  const { data: plansData } = useQuery({
    queryKey: ['home-plans', cityId],
    queryFn: () =>
      api.get<{
        plans: {
          id: string;
          title: string;
          planDate: string;
          startTime: string;
          planType: string;
          area: { name: string } | null;
          venue: { name: string } | null;
        }[];
      }>(`/plans?cityId=${cityId}&limit=4`),
    enabled: Boolean(cityId),
  });

  const { data: groupsData } = useQuery({
    queryKey: ['home-groups', cityId],
    queryFn: () =>
      api.get<{
        groups: {
          id: string;
          name: string;
          availableSeats: number;
          targetDate: string;
          preferredMusic: string[];
        }[];
      }>(`/groups?cityId=${cityId}&limit=3`),
    enabled: Boolean(cityId),
  });

  const { data: venuesData } = useQuery({
    queryKey: ['home-venues', cityId],
    queryFn: () =>
      api.get<{
        venues: {
          id: string;
          name: string;
          coverImageUrl: string | null;
          area: { name: string };
          activePlanCount: number;
        }[];
      }>(`/locations/venues?cityId=${cityId}&limit=3`),
    enabled: Boolean(cityId),
  });

  const { data: matches = [] } = useQuery({
    queryKey: ['matches'],
    queryFn: () =>
      api.get<{ matchId: string; conversationId: string | null; partner: { nickname: string } }[]>(
        '/matchmaking/matches'
      ),
  });

  const rightPanel = (
    <div className="space-y-6">
      <div className="rounded-lg bg-[#111317] border-hairline p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-medium uppercase tracking-wider text-[#92969F]">
            Match activity
          </h3>
          <Link to="/matches" className="text-xs text-[#D7FF64] hover:underline">
            All
          </Link>
        </div>
        {matches.length === 0 ? (
          <p className="text-xs text-[#626873]">
            Start liking profiles in Discover to unlock private chat.
          </p>
        ) : (
          <div className="space-y-2">
            {matches.slice(0, 4).map((m) => (
              <Link
                key={m.matchId}
                to={m.conversationId ? `/chat/${m.conversationId}` : '/matches'}
                className="flex items-center justify-between p-2.5 rounded-md bg-[#171A1F] hover:bg-[#1D2128] text-xs"
              >
                <span className="font-medium text-[#F5F5F3]">{m.partner.nickname}</span>
                <span className="text-[#D7FF64]">Message</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-lg bg-[#111317] border-hairline p-4 space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-[#92969F]">
          Relevant venues
        </h3>
        <div className="space-y-2.5">
          {(venuesData?.venues ?? []).map((v) => (
            <Link
              key={v.id}
              to={`/venues/${v.id}`}
              className="block p-2.5 rounded-md bg-[#171A1F] hover:bg-[#1D2128]"
            >
              <p className="text-xs font-medium text-[#F5F5F3]">{v.name}</p>
              <p className="text-[11px] text-[#92969F] mt-0.5">
                {v.area.name} · {v.activePlanCount} active plans
              </p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <AppShell rightPanel={rightPanel}>
      <div className="space-y-8">
        {/* Greeting + Quick Action */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-hairline-b pb-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#D7FF64]">
              {activeCity?.name || 'Pune'} Tonight
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
              Hey {user?.profile?.nickname || 'there'}, ready for tonight?
            </h1>
            <p className="text-sm text-[#92969F] mt-1">
              Coordinate plans, discover compatible people, or join an open crew.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link to="/discover">
              <Button variant="outline" size="sm">
                <Compass className="w-3.5 h-3.5" />
                Discover
              </Button>
            </Link>
            <Link to="/create-plan">
              <Button variant="primary" size="sm">
                <PlusSquare className="w-3.5 h-3.5" />
                Create a plan
              </Button>
            </Link>
          </div>
        </div>

        {/* Trending Nightlife Areas */}
        {activeCity && (
          <section className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-wider text-[#92969F]">
              Trending nightlife areas in {activeCity.name}
            </h2>
            <div className="flex flex-wrap gap-2">
              {activeCity.areas.map((area) => (
                <Link
                  key={area.id}
                  to="/explore"
                  className={`px-3 py-1.5 rounded-md text-xs border transition-colors inline-flex items-center gap-1.5 ${
                    area.isTrending
                      ? 'bg-[#171A1F] border-[#D7FF64]/30 text-[#F5F5F3]'
                      : 'bg-[#111317] border-white/10 text-[#92969F]'
                  }`}
                >
                  <MapPin className="w-3 h-3 text-[#D7FF64]" />
                  {area.name}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Recommended People */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-medium">Recommended people</h2>
            <Link to="/discover" className="text-xs text-[#D7FF64] inline-flex items-center gap-1">
              Open full deck <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {recLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-56" />
              ))}
            </div>
          ) : (discoverData?.candidates ?? []).length === 0 ? (
            <div className="p-6 rounded-lg bg-[#111317] border-hairline text-xs text-[#92969F]">
              No new profiles left in this city with your current preferences. Try adjusting your
              filters in Discover or switching cities above.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {discoverData!.candidates.map((cand) => (
                <Link
                  key={cand.id}
                  to="/discover"
                  className="rounded-lg bg-[#111317] border-hairline hover:border-white/25 overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] bg-[#171A1F] relative overflow-hidden">
                    {cand.avatarUrl ? (
                      <img
                        src={cand.avatarUrl}
                        alt={cand.nickname}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-lg font-medium text-[#626873]">
                        {cand.nickname.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="absolute top-2 right-2">
                      <Badge variant="accent">{cand.compatibility.score} pts</Badge>
                    </div>
                  </div>
                  <div className="p-3.5 space-y-1.5">
                    <p className="text-sm font-medium text-[#F5F5F3]">
                      {cand.nickname}
                      {cand.age ? `, ${cand.age}` : ''}
                    </p>
                    <p className="text-[11px] text-[#92969F] truncate">
                      {cand.musicPreferences.slice(0, 3).join(' · ')}
                    </p>
                    {cand.activePlan && (
                      <p className="text-[11px] text-[#D7FF64] truncate">
                        {cand.activePlan.title}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Plans & Open Groups */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-medium flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#D7FF64]" />
                Upcoming plans
              </h2>
              <Link to="/tonight" className="text-xs text-[#92969F] hover:text-[#F5F5F3]">
                View tonight
              </Link>
            </div>
            <div className="space-y-3">
              {(plansData?.plans ?? []).map((p) => (
                <Link
                  key={p.id}
                  to={`/plans/${p.id}`}
                  className="block p-4 rounded-lg bg-[#111317] border-hairline hover:border-white/20"
                >
                  <div className="flex items-center justify-between text-xs text-[#92969F] mb-1">
                    <span>{p.planType}</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {p.planDate.slice(0, 10)} · {p.startTime}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#F5F5F3]">{p.title}</p>
                  <p className="text-xs text-[#626873] mt-1">
                    {p.area?.name || activeCity?.name}
                    {p.venue ? ` · ${p.venue.name}` : ''}
                  </p>
                </Link>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-medium flex items-center gap-2">
                <Users className="w-4 h-4 text-[#D7FF64]" />
                Recommended groups
              </h2>
              <Link to="/matches" className="text-xs text-[#92969F] hover:text-[#F5F5F3]">
                Manage groups
              </Link>
            </div>
            <div className="space-y-3">
              {(groupsData?.groups ?? []).map((g) => (
                <Link
                  key={g.id}
                  to="/explore"
                  className="block p-4 rounded-lg bg-[#111317] border-hairline hover:border-white/20"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-[#F5F5F3]">{g.name}</span>
                    <Badge variant="accent">{g.availableSeats} open</Badge>
                  </div>
                  <p className="text-xs text-[#92969F]">
                    {g.targetDate.slice(0, 10)} · {g.preferredMusic.join(', ')}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}

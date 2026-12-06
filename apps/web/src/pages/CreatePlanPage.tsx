import { GENDERS, MUSIC_GENRES } from '@clubbin/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Check, Share2, Trash2, User, Users } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell, CityItem } from '../components/layout/AppShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, ApiError } from '../lib/api';

interface VenueOption {
  id: string;
  name: string;
  area: { id: string; name: string };
}

interface MyPlan {
  id: string;
  title: string;
  planDate: string;
  startTime: string;
  endTime: string | null;
  status: string;
  planType: string;
  city: { name: string };
  area: { name: string } | null;
  venue: { name: string } | null;
}

interface MyGroupSummary {
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  group: {
    id: string;
    name: string;
    targetDate: string;
    startTime: string;
    desiredSize: number;
    status: string;
    city: { name: string };
    members: { userId: string }[];
  };
}

export function CreatePlanPage() {
  const { user, selectedCityId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const istTodayStr = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [mode, setMode] = useState<'INDIVIDUAL' | 'GROUP'>('INDIVIDUAL');
  const [cityId, setCityId] = useState(selectedCityId || user?.profile?.cityId || '');
  const [areaId, setAreaId] = useState('');
  const [venueId, setVenueId] = useState('');
  const [planDate, setPlanDate] = useState(istTodayStr);
  const [startTime, setStartTime] = useState('22:00');
  const [musicGenres, setMusicGenres] = useState<string[]>(['Techno']);
  const [note, setNote] = useState('');

  // Individual-only fields
  const [title, setTitle] = useState('');
  const [preferredAgeMin, setPreferredAgeMin] = useState(21);
  const [preferredAgeMax, setPreferredAgeMax] = useState(32);
  const [preferredGenders, setPreferredGenders] = useState<string[]>([]);

  // Group-only fields
  const [groupName, setGroupName] = useState('');
  const [desiredSize, setDesiredSize] = useState(5);
  const [availableSpots, setAvailableSpots] = useState(3);
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [memberRequirements, setMemberRequirements] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const { data: cities = [] } = useQuery({
    queryKey: ['cities'],
    queryFn: () => api.get<CityItem[]>('/locations/cities'),
  });

  useEffect(() => {
    if (!cityId && cities.length > 0) {
      setCityId(cities[0].id);
    }
  }, [cities, cityId]);

  const { data: venuesData } = useQuery({
    queryKey: ['venues-for-city', cityId],
    queryFn: () => api.get<{ venues: VenueOption[] }>(`/locations/venues?cityId=${cityId}&limit=30`),
    enabled: Boolean(cityId),
  });

  const { data: myPlans = [] } = useQuery({
    queryKey: ['my-plans'],
    queryFn: () => api.get<MyPlan[]>('/plans/mine'),
  });

  const { data: myGroups = [] } = useQuery({
    queryKey: ['my-groups'],
    queryFn: () => api.get<MyGroupSummary[]>('/groups/mine'),
  });

  const currentCity = cities.find((c) => c.id === cityId);

  const toggleArr = (list: string[], setList: (v: string[]) => void, val: string) => {
    setList(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'INDIVIDUAL') {
        await api.post('/plans', {
          title: title.trim() || `${currentCity?.name || 'Tonight'} Clubbing Plan`,
          cityId,
          areaId: areaId || null,
          venueId: venueId || null,
          planDate,
          startTime,
          planType: 'INDIVIDUAL',
          musicGenres,
          desiredParticipants: 2,
          preferredAgeMin,
          preferredAgeMax,
          preferredGenders,
          description: note.trim(),
        });
        toast({ kind: 'success', title: 'Partner plan live! People nearby can discover it.' });
        setTitle('');
        setNote('');
        queryClient.invalidateQueries({ queryKey: ['my-plans'] });
      } else {
        await api.post('/groups', {
          name: groupName.trim(),
          description: note.trim(),
          cityId,
          areaId: areaId || null,
          venueId: venueId || null,
          targetDate: planDate,
          startTime,
          preferredMusic: musicGenres,
          desiredSize,
          availableSpots,
          requiresApproval,
          memberRequirements: memberRequirements.trim(),
        });
        toast({ kind: 'success', title: 'Crew plan published with group chat ready!' });
        setGroupName('');
        setNote('');
        setMemberRequirements('');
        queryClient.invalidateQueries({ queryKey: ['my-groups'] });
        queryClient.invalidateQueries({ queryKey: ['discover-groups'] });
      }
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Check plan fields',
        description: err instanceof ApiError ? err.message : 'Unable to publish plan',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelPlan = async (id: string) => {
    await api.post(`/plans/${id}/cancel`);
    toast({ kind: 'info', title: 'Plan cancelled' });
    queryClient.invalidateQueries({ queryKey: ['my-plans'] });
  };

  const handleShareTrusted = async (id: string) => {
    const res = await api.post<{ shareUrl: string }>(`/plans/${id}/share-trusted`, {});
    await navigator.clipboard?.writeText(res.shareUrl).catch(() => {});
    toast({ kind: 'success', title: 'Safety share link copied' });
  };

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto grid grid-cols-1 xl:grid-cols-12 gap-8">
        <div className="xl:col-span-7 space-y-6">
          <div>
            <span className="text-xs font-medium uppercase tracking-widest text-[#FF5E9C]">
              Create a Plan
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
              What&apos;s the plan tonight?
            </h1>
          </div>

          {/* Two Large Visual Choices */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => setMode('INDIVIDUAL')}
              className={`p-5 rounded-2xl border text-left transition-all ${
                mode === 'INDIVIDUAL'
                  ? 'bg-gradient-to-br from-[#9B6BFF]/25 to-[#FF5E9C]/15 border-[#FF5E9C] shadow-lg'
                  : 'bg-[#17171F] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-[#20202B] flex items-center justify-center mb-3">
                <User className="w-5 h-5 text-[#FF5E9C]" />
              </div>
              <p className="font-display text-sm font-bold tracking-wide text-[#FAF8FF]">
                FIND ONE CLUBBING PARTNER
              </p>
              <p className="text-xs text-[#A7A5B5] mt-1 leading-relaxed">
                I&apos;m looking for one person to go clubbing with.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('GROUP')}
              className={`p-5 rounded-2xl border text-left transition-all ${
                mode === 'GROUP'
                  ? 'bg-gradient-to-br from-[#55B8FF]/25 to-[#9B6BFF]/15 border-[#55B8FF] shadow-lg'
                  : 'bg-[#17171F] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-[#20202B] flex items-center justify-center mb-3">
                <Users className="w-5 h-5 text-[#55B8FF]" />
              </div>
              <p className="font-display text-sm font-bold tracking-wide text-[#FAF8FF]">
                BUILD A CREW
              </p>
              <p className="text-xs text-[#A7A5B5] mt-1 leading-relaxed">
                I&apos;m looking for a group of people to go clubbing with.
              </p>
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-[#17171F] border border-white/10 p-6 space-y-5"
          >
            {mode === 'INDIVIDUAL' ? (
              <Input
                label="Plan headline"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Heading to Koregaon Park for melodic techno"
              />
            ) : (
              <Input
                label="Group name"
                required
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. KP Friday Techno Crew"
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Date"
                type="date"
                required
                min={istTodayStr}
                value={planDate}
                onChange={(e) => setPlanDate(e.target.value)}
              />
              <Input
                label="Approximate time (IST)"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#A7A5B5] mb-1.5">City</label>
                <select
                  value={cityId}
                  onChange={(e) => {
                    setCityId(e.target.value);
                    setAreaId('');
                    setVenueId('');
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-[#101014] border border-white/10 text-sm text-[#FAF8FF]"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A7A5B5] mb-1.5">
                  Preferred area
                </label>
                <select
                  value={areaId}
                  onChange={(e) => setAreaId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#101014] border border-white/10 text-sm text-[#FAF8FF]"
                >
                  <option value="">Flexible</option>
                  {(currentCity?.areas ?? []).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A7A5B5] mb-1.5">
                  Venue (optional)
                </label>
                <select
                  value={venueId}
                  onChange={(e) => setVenueId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#101014] border border-white/10 text-sm text-[#FAF8FF]"
                >
                  <option value="">Open to suggestions</option>
                  {(venuesData?.venues ?? []).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A7A5B5] mb-2">
                Music / vibe
              </label>
              <div className="flex flex-wrap gap-2">
                {MUSIC_GENRES.map((g) => {
                  const active = musicGenres.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleArr(musicGenres, setMusicGenres, g)}
                      className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                        active
                          ? 'bg-[#D7FF64] border-[#D7FF64] text-[#101014] font-semibold'
                          : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>

            {mode === 'GROUP' ? (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Max group size"
                    type="number"
                    min={2}
                    max={20}
                    value={desiredSize}
                    onChange={(e) => setDesiredSize(Number(e.target.value))}
                  />
                  <Input
                    label="Available spots"
                    type="number"
                    min={1}
                    max={19}
                    value={availableSpots}
                    onChange={(e) => setAvailableSpots(Number(e.target.value))}
                  />
                </div>

                <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#20202B] border-hairline cursor-pointer text-xs">
                  <div>
                    <p className="font-medium text-[#FAF8FF]">Approve join requests manually</p>
                    <p className="text-[#A7A5B5] mt-0.5">
                      Turn off if anyone matching your group can join immediately.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={requiresApproval}
                    onChange={(e) => setRequiresApproval(e.target.checked)}
                    className="rounded border-white/20 bg-[#101014] text-[#9B6BFF]"
                  />
                </label>

                <Input
                  label="Who can join / crew note (optional)"
                  value={memberRequirements}
                  onChange={(e) => setMemberRequirements(e.target.value)}
                  placeholder="e.g. 21+ physical ID required at venue door"
                />
              </>
            ) : (
              <div className="space-y-3 pt-1">
                <p className="text-xs font-medium text-[#A7A5B5]">
                  Private matching preferences (hidden from other users)
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Min age"
                    type="number"
                    min={21}
                    max={70}
                    value={preferredAgeMin}
                    onChange={(e) => setPreferredAgeMin(Number(e.target.value))}
                  />
                  <Input
                    label="Max age"
                    type="number"
                    min={21}
                    max={80}
                    value={preferredAgeMax}
                    onChange={(e) => setPreferredAgeMax(Number(e.target.value))}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {GENDERS.map((g) => {
                    const active = preferredGenders.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => toggleArr(preferredGenders, setPreferredGenders, g)}
                        className={`px-3 py-1 rounded-full text-xs border inline-flex items-center gap-1 ${
                          active
                            ? 'bg-[#20202B] border-[#9B6BFF] text-[#FAF8FF]'
                            : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 text-[#D7FF64]" />}
                        {g.replace(/_/g, ' ')}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#A7A5B5] mb-1.5">
                {mode === 'INDIVIDUAL' ? 'Short note' : 'Group description'}
              </label>
              <textarea
                required
                minLength={6}
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Share the vibe, rough arrival time, and what kind of night you're aiming for."
                className="w-full p-3.5 rounded-xl bg-[#101014] border border-white/10 text-sm text-[#FAF8FF] placeholder:text-[#737186] focus:outline-none focus:border-[#9B6BFF]"
              />
            </div>

            <Button type="submit" loading={submitting} size="lg" className="w-full">
              {mode === 'INDIVIDUAL' ? 'Publish Partner Plan' : 'Publish Crew Plan'}
            </Button>
          </form>
        </div>

        {/* Active Plans & Crews List */}
        <div className="xl:col-span-5 space-y-5">
          <h2 className="font-display text-lg font-semibold">Your active plans</h2>
          {myPlans.length === 0 && myGroups.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#17171F] border-hairline text-xs text-[#A7A5B5]">
              No plans posted yet. Publish one to appear at the top of tonight&apos;s discovery
              deck.
            </div>
          ) : (
            <div className="space-y-3">
              {myPlans.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-2xl bg-[#17171F] border-hairline space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={p.status === 'ACTIVE' ? 'accent' : 'neutral'}>
                      {p.status}
                    </Badge>
                    <span className="text-xs text-[#A7A5B5] flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {p.planDate.slice(0, 10)} · {p.startTime}
                    </span>
                  </div>
                  <Link
                    to={`/plans/${p.id}`}
                    className="block text-sm font-medium text-[#FAF8FF] hover:text-[#FF5E9C]"
                  >
                    {p.title}
                  </Link>
                  <p className="text-xs text-[#A7A5B5]">
                    {p.city.name}
                    {p.area ? ` · ${p.area.name}` : ''}
                    {p.venue ? ` · ${p.venue.name}` : ''}
                  </p>
                  {p.status === 'ACTIVE' && (
                    <div className="pt-2 border-hairline-t flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleShareTrusted(p.id)}
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Safety link
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleCancelPlan(p.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              ))}

              {myGroups.map(({ role, group }) => (
                <div
                  key={group.id}
                  className="p-4 rounded-2xl bg-[#17171F] border-hairline space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="blue">
                      Crew · {role}
                    </Badge>
                    <Badge variant="neutral">{group.status}</Badge>
                  </div>
                  <Link
                    to="/matches"
                    className="block text-sm font-medium text-[#FAF8FF] hover:text-[#55B8FF]"
                  >
                    {group.name}
                  </Link>
                  <p className="text-xs text-[#A7A5B5]">
                    {group.city.name} · {group.targetDate.slice(0, 10)} · {group.startTime} ·{' '}
                    {group.members.length}/{group.desiredSize} joined
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

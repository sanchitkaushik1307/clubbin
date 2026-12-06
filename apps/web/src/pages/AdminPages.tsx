import { DEFAULT_MATCH_WEIGHTS, VENUE_TYPES } from '@clubbin/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AppShell, CityItem } from '../components/layout/AppShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useToast } from '../contexts/ToastContext';
import { api, ApiError } from '../lib/api';

function AdminNav() {
  const { pathname } = useLocation();
  const tabs = [
    { label: 'Overview', to: '/admin' },
    { label: 'Users', to: '/admin/users' },
    { label: 'Reports', to: '/admin/reports' },
    { label: 'Venues', to: '/admin/venues' },
    { label: 'Plans', to: '/admin/plans' },
    { label: 'Analytics & Ops', to: '/admin/analytics' },
  ];

  return (
    <div className="space-y-4 border-hairline-b pb-5">
      <div>
        <p className="text-xs uppercase tracking-widest text-[#D7FF64]">Role-Based Admin</p>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
          CLUBBIN Operations Console
        </h1>
      </div>
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const active = pathname === t.to;
          return (
            <Link
              key={t.to}
              to={t.to}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                active
                  ? 'bg-[#D7FF64] border-[#D7FF64] text-[#090A0C]'
                  : 'bg-[#111317] border-white/10 text-[#92969F] hover:text-[#F5F5F3]'
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function AdminOverviewPage() {
  const { data } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () =>
      api.get<{
        totalUsers: number;
        activeUsers: number;
        activePlans: number;
        totalMatches: number;
        activeGroups: number;
        openReports: number;
        activeSubscriptions: number;
        totalRevenueInr: number;
      }>('/admin/overview'),
  });

  const metrics = [
    { label: 'Registered users', value: data?.totalUsers ?? '—' },
    { label: 'Active users (7d)', value: data?.activeUsers ?? '—' },
    { label: 'Active clubbing plans', value: data?.activePlans ?? '—' },
    { label: 'Total matches', value: data?.totalMatches ?? '—' },
    { label: 'Active groups', value: data?.activeGroups ?? '—' },
    { label: 'Open safety reports', value: data?.openReports ?? '—' },
    { label: 'Clubbin Plus active', value: data?.activeSubscriptions ?? '—' },
    { label: 'Captured revenue', value: data ? `₹${data.totalRevenueInr}` : '—' },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        <AdminNav />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="p-5 rounded-lg bg-[#111317] border-hairline">
              <p className="text-xs text-[#92969F]">{m.label}</p>
              <p className="font-display text-2xl font-semibold text-[#F5F5F3] mt-2">{m.value}</p>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function AdminUsersPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');

  const { data: users = [] } = useQuery({
    queryKey: ['admin-users', q],
    queryFn: () =>
      api.get<
        {
          id: string;
          email: string;
          role: string;
          status: 'ACTIVE' | 'SUSPENDED';
          isDemo: boolean;
          profile: { nickname: string; city: { name: string } } | null;
          _count: { reportsAgainst: number; plans: number };
        }[]
      >(`/admin/users?q=${encodeURIComponent(q)}`),
  });

  const toggleStatus = async (id: string, current: 'ACTIVE' | 'SUSPENDED') => {
    const next = current === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await api.patch(`/admin/users/${id}/status`, { status: next });
      toast({ kind: 'success', title: `User status updated to ${next}` });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Action failed',
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <AdminNav />
        <div className="flex items-center gap-3">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by nickname or email..."
            className="h-9 px-3.5 rounded-md bg-[#111317] border border-white/10 text-xs text-[#F5F5F3] w-72"
          />
        </div>

        <div className="rounded-lg bg-[#111317] border-hairline overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-hairline-b text-[#92969F]">
              <tr>
                <th className="p-3.5">Nickname</th>
                <th className="p-3.5">Email</th>
                <th className="p-3.5">City</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Reports</th>
                <th className="p-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3.5 font-medium text-[#F5F5F3]">
                    {u.profile?.nickname || 'Incomplete'}
                  </td>
                  <td className="p-3.5 text-[#92969F]">{u.email}</td>
                  <td className="p-3.5 text-[#92969F]">{u.profile?.city.name || '—'}</td>
                  <td className="p-3.5">{u.role}</td>
                  <td className="p-3.5">
                    <Badge variant={u.status === 'ACTIVE' ? 'verified' : 'warning'}>
                      {u.status}
                    </Badge>
                  </td>
                  <td className="p-3.5">{u._count.reportsAgainst}</td>
                  <td className="p-3.5">
                    {u.role !== 'ADMIN' && (
                      <Button
                        size="sm"
                        variant={u.status === 'ACTIVE' ? 'danger' : 'outline'}
                        onClick={() => toggleStatus(u.id, u.status)}
                      >
                        {u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

export function AdminReportsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: reports = [] } = useQuery({
    queryKey: ['admin-reports'],
    queryFn: () =>
      api.get<
        {
          id: string;
          targetType: string;
          reason: string;
          details: string;
          status: string;
          createdAt: string;
          reporter: { profile: { nickname: string } | null };
          targetUser: { id: string; profile: { nickname: string } | null } | null;
        }[]
      >('/admin/reports'),
  });

  const updateReport = async (id: string, status: string) => {
    await api.patch(`/admin/reports/${id}`, { status });
    toast({ kind: 'success', title: `Report marked ${status}` });
    queryClient.invalidateQueries({ queryKey: ['admin-reports'] });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <AdminNav />
        {reports.length === 0 ? (
          <p className="text-sm text-[#92969F]">No safety reports submitted yet.</p>
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-lg bg-[#111317] border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={r.status === 'OPEN' ? 'warning' : 'neutral'}>{r.status}</Badge>
                    <span className="text-xs font-medium text-[#F5F5F3]">
                      {r.targetType} · {r.reason}
                    </span>
                  </div>
                  <p className="text-xs text-[#92969F]">{r.details}</p>
                  <p className="text-[11px] text-[#626873]">
                    Reported by {r.reporter.profile?.nickname}
                    {r.targetUser ? ` against ${r.targetUser.profile?.nickname}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateReport(r.id, 'RESOLVED')}
                  >
                    Resolve
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateReport(r.id, 'DISMISSED')}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function AdminVenuesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: cities = [] } = useQuery({
    queryKey: ['cities'],
    queryFn: () => api.get<CityItem[]>('/locations/cities'),
  });

  const { data: venuesData } = useQuery({
    queryKey: ['admin-venues'],
    queryFn: () =>
      api.get<{
        venues: {
          id: string;
          name: string;
          verificationStatus: string;
          city: { name: string };
          area: { name: string };
        }[];
      }>('/locations/venues?limit=30'),
  });

  const [name, setName] = useState('');
  const [cityId, setCityId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [venueType, setVenueType] = useState('NIGHTCLUB');

  const selectedCity = cities.find((c) => c.id === (cityId || cities[0]?.id));

  const handleCreateVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/venues', {
        name,
        cityId: selectedCity?.id,
        areaId: areaId || selectedCity?.areas[0]?.id,
        address,
        latitude: 18.536,
        longitude: 73.894,
        description,
        musicCategories: ['Techno', 'House'],
        venueType,
        operatingHours: 'Wed–Sun · 8:00 PM – 1:30 AM',
        entryInfo: 'Venue controls door policy and age checks.',
        verificationStatus: 'VERIFIED',
      });
      toast({ kind: 'success', title: 'Venue added' });
      setName('');
      setAddress('');
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['admin-venues'] });
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Unable to create venue',
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  };

  const toggleVerify = async (id: string, current: string) => {
    const next = current === 'VERIFIED' ? 'UNVERIFIED' : 'VERIFIED';
    await api.patch(`/admin/venues/${id}`, { verificationStatus: next });
    toast({ kind: 'success', title: `Venue marked ${next}` });
    queryClient.invalidateQueries({ queryKey: ['admin-venues'] });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <AdminNav />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateVenue}
            className="lg:col-span-5 rounded-lg bg-[#111317] border-hairline p-5 space-y-4 h-fit"
          >
            <h2 className="text-sm font-medium text-[#F5F5F3]">Add Venue</h2>
            <Input
              label="Venue name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#92969F] mb-1">City</label>
                <select
                  value={selectedCity?.id || ''}
                  onChange={(e) => {
                    setCityId(e.target.value);
                    setAreaId('');
                  }}
                  className="w-full h-10 px-3 rounded-md bg-[#090A0C] border border-white/10 text-xs text-[#F5F5F3]"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#92969F] mb-1">Area</label>
                <select
                  value={areaId || selectedCity?.areas[0]?.id || ''}
                  onChange={(e) => setAreaId(e.target.value)}
                  className="w-full h-10 px-3 rounded-md bg-[#090A0C] border border-white/10 text-xs text-[#F5F5F3]"
                >
                  {(selectedCity?.areas ?? []).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#92969F] mb-1">Venue type</label>
              <select
                value={venueType}
                onChange={(e) => setVenueType(e.target.value)}
                className="w-full h-10 px-3 rounded-md bg-[#090A0C] border border-white/10 text-xs text-[#F5F5F3]"
              >
                {VENUE_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Address"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <div>
              <label className="block text-xs text-[#92969F] mb-1">Description</label>
              <textarea
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-3 rounded-md bg-[#090A0C] border border-white/10 text-xs text-[#F5F5F3]"
              />
            </div>
            <Button type="submit" size="sm">
              Save venue
            </Button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {(venuesData?.venues ?? []).map((v) => (
              <div
                key={v.id}
                className="p-4 rounded-lg bg-[#111317] border-hairline flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-medium text-[#F5F5F3]">{v.name}</p>
                  <p className="text-xs text-[#92969F]">
                    {v.city.name} · {v.area.name}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={v.verificationStatus === 'VERIFIED' ? 'verified' : 'demo'}>
                    {v.verificationStatus}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleVerify(v.id, v.verificationStatus)}
                  >
                    Toggle verify
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export function AdminPlansPage() {
  const { data: plans = [] } = useQuery({
    queryKey: ['admin-plans'],
    queryFn: () =>
      api.get<
        {
          id: string;
          title: string;
          status: string;
          planDate: string;
          city: { name: string };
          creator: { email: string; profile: { nickname: string } | null };
        }[]
      >('/admin/plans'),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <AdminNav />
        <div className="rounded-lg bg-[#111317] border-hairline overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-hairline-b text-[#92969F]">
              <tr>
                <th className="p-3.5">Title</th>
                <th className="p-3.5">City</th>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Organizer</th>
                <th className="p-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {plans.map((p) => (
                <tr key={p.id}>
                  <td className="p-3.5 font-medium text-[#F5F5F3]">{p.title}</td>
                  <td className="p-3.5 text-[#92969F]">{p.city.name}</td>
                  <td className="p-3.5 text-[#92969F]">{p.planDate.slice(0, 10)}</td>
                  <td className="p-3.5 text-[#92969F]">
                    {p.creator.profile?.nickname} ({p.creator.email})
                  </td>
                  <td className="p-3.5">
                    <Badge variant={p.status === 'ACTIVE' ? 'accent' : 'neutral'}>
                      {p.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

export function AdminAnalyticsPage() {
  const { toast } = useToast();
  const [weights, setWeights] = useState({ ...DEFAULT_MATCH_WEIGHTS });

  const { data: logs = [] } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () =>
      api.get<
        {
          id: string;
          action: string;
          entityType: string;
          createdAt: string;
          admin: { email: string };
        }[]
      >('/admin/audit-logs'),
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['admin-payments'],
    queryFn: () =>
      api.get<
        {
          id: string;
          amountInr: number;
          status: string;
          razorpayOrderId: string;
          user: { email: string };
        }[]
      >('/admin/payments'),
  });

  const saveWeights = async () => {
    await api.put('/admin/match-weights', weights);
    toast({ kind: 'success', title: 'Matchmaking weights updated' });
  };

  return (
    <AppShell>
      <div className="space-y-8">
        <AdminNav />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-lg bg-[#111317] border-hairline p-5 space-y-4">
            <h2 className="text-sm font-medium text-[#F5F5F3]">
              Configurable Matchmaking Weights
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(weights).map(([k, val]) => (
                <Input
                  key={k}
                  label={k}
                  type="number"
                  value={val}
                  onChange={(e) =>
                    setWeights((prev) => ({ ...prev, [k]: Number(e.target.value) }))
                  }
                />
              ))}
            </div>
            <Button size="sm" onClick={saveWeights}>
              Save weights
            </Button>
          </div>

          <div className="rounded-lg bg-[#111317] border-hairline p-5 space-y-3">
            <h2 className="text-sm font-medium text-[#F5F5F3]">
              Payment Records ({payments.length})
            </h2>
            {payments.length === 0 ? (
              <p className="text-xs text-[#626873]">No payment transactions recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="p-3 rounded bg-[#171A1F] text-xs flex items-center justify-between"
                  >
                    <span>
                      {pay.user.email} · ₹{pay.amountInr}
                    </span>
                    <Badge variant="neutral">{pay.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-[#111317] border-hairline p-5 space-y-3">
          <h2 className="text-sm font-medium text-[#F5F5F3]">Recent Admin Audit Logs</h2>
          {logs.length === 0 ? (
            <p className="text-xs text-[#626873]">No admin actions logged yet.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {logs.map((l) => (
                <div
                  key={l.id}
                  className="p-3 rounded bg-[#171A1F] text-xs flex items-center justify-between"
                >
                  <span>
                    <strong className="text-[#D7FF64]">{l.action}</strong> ({l.entityType}) by{' '}
                    {l.admin.email}
                  </span>
                  <span className="text-[#626873]">
                    {new Date(l.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

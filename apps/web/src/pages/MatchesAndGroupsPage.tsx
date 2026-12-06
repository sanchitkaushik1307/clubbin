import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Check,
  Compass,
  Heart,
  MessageSquare,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ClubbinAvatar } from '../components/avatars/ClubbinAvatar';
import { AppShell } from '../components/layout/AppShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/Skeleton';
import { useToast } from '../contexts/ToastContext';
import { api, ApiError } from '../lib/api';

interface MatchItem {
  matchId: string;
  conversationId: string | null;
  createdAt: string;
  partner: {
    id: string;
    nickname: string;
    age: number | null;
    avatarId: string;
    city: string;
    isIdentityVerified: boolean;
    musicPreferences: string[];
    interests: string[];
    activePlan: {
      id: string;
      title: string;
      planDate: string;
      startTime: string;
      areaName: string | null;
      venueName: string | null;
    } | null;
  };
}

interface IncomingLikesResp {
  count: number;
  likes: {
    id: string;
    user: {
      id: string;
      nickname: string;
      age: number | null;
      avatarId: string;
      city: string;
      musicPreferences: string[];
    };
  }[];
}

interface MyGroupItem {
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  group: {
    id: string;
    name: string;
    description: string;
    targetDate: string;
    startTime: string;
    desiredSize: number;
    status: string;
    preferredMusic: string[];
    city: { name: string };
    area: { name: string } | null;
    conversation: { id: string } | null;
    members: {
      userId: string;
      role: string;
      user: { id: string; profile: { nickname: string; avatarId: string } | null };
    }[];
    joinRequests: {
      id: string;
      message: string;
      user: {
        id: string;
        profile: { nickname: string; avatarId: string; bio: string } | null;
      };
    }[];
  };
}

export function MatchesAndGroupsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: matches = [] } = useQuery({
    queryKey: ['matches'],
    queryFn: () => api.get<MatchItem[]>('/matchmaking/matches'),
  });

  const { data: incomingLikes } = useQuery({
    queryKey: ['incoming-likes'],
    queryFn: () => api.get<IncomingLikesResp>('/matchmaking/incoming-likes'),
  });

  const { data: myGroups = [] } = useQuery({
    queryKey: ['my-groups'],
    queryFn: () => api.get<MyGroupItem[]>('/groups/mine'),
  });

  const handleLikeBack = async (targetUserId: string) => {
    try {
      const res = await api.post<{ matched: boolean; conversationId?: string }>(
        '/matchmaking/swipe',
        { targetUserId, direction: 'LIKE' }
      );
      toast({ kind: 'success', title: 'Matched! Chat unlocked.' });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['incoming-likes'] });
      if (res.conversationId) {
        navigate(`/chat/${res.conversationId}`);
      }
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Unable to match',
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  };

  const handleUnmatch = async (matchId: string) => {
    await api.delete(`/matchmaking/matches/${matchId}`);
    toast({ kind: 'info', title: 'Connection removed' });
    queryClient.invalidateQueries({ queryKey: ['matches'] });
  };

  const handleReviewRequest = async (
    groupId: string,
    requestId: string,
    decision: 'ACCEPT' | 'REJECT'
  ) => {
    try {
      await api.post(`/groups/${groupId}/requests/${requestId}/review`, { decision });
      toast({
        kind: 'success',
        title: decision === 'ACCEPT' ? 'Member added to crew' : 'Request declined',
      });
      queryClient.invalidateQueries({ queryKey: ['my-groups'] });
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Action failed',
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  };

  const handleLeaveGroup = async (groupId: string) => {
    try {
      await api.post(`/groups/${groupId}/leave`);
      toast({ kind: 'info', title: 'Left crew' });
      queryClient.invalidateQueries({ queryKey: ['my-groups'] });
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Cannot leave crew',
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  };

  const handleCloseGroup = async (groupId: string) => {
    await api.post(`/groups/${groupId}/close`);
    toast({ kind: 'info', title: 'Crew closed' });
    queryClient.invalidateQueries({ queryKey: ['my-groups'] });
  };

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-hairline-b pb-5">
          <div>
            <span className="text-xs font-medium uppercase tracking-widest text-[#FF5E9C]">
              Connections &amp; Crews
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">Matches</h1>
          </div>
          <Link to="/create-plan">
            <Button size="sm" variant="primary">
              Create a Plan
            </Button>
          </Link>
        </div>

        {/* Incoming Likes (Always free, no paywall) */}
        {(incomingLikes?.likes ?? []).length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#D7FF64]">
              People who tapped I&apos;M IN ({incomingLikes!.count})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {incomingLikes!.likes.map((l) => (
                <div
                  key={l.id}
                  className="p-4 rounded-2xl bg-[#17171F] border border-[#FF5E9C]/25 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ClubbinAvatar avatarId={l.user.avatarId} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#FAF8FF] truncate">
                        {l.user.nickname}
                        {l.user.age ? `, ${l.user.age}` : ''}
                      </p>
                      <p className="text-xs text-[#A7A5B5] truncate">
                        {l.user.city} · {l.user.musicPreferences.slice(0, 2).join(', ')}
                      </p>
                    </div>
                  </div>
                  <Button size="sm" onClick={() => handleLikeBack(l.user.id)}>
                    <Heart className="w-3.5 h-3.5" />
                    Match
                  </Button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Active 1-to-1 Matches */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold">
            Your connections ({matches.length})
          </h2>
          {matches.length === 0 ? (
            <EmptyState
              icon={<Compass className="w-6 h-6 text-[#9B6BFF]" />}
              title="No connections yet."
              description="No connections yet. Your next night out could start with a swipe."
              action={
                <Link to="/discover">
                  <Button size="sm">Start swiping</Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {matches.map((m) => (
                <div
                  key={m.matchId}
                  className="p-5 rounded-2xl bg-[#17171F] border-hairline space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <ClubbinAvatar avatarId={m.partner.avatarId} size="lg" rounded="2xl" />
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-[#FAF8FF] truncate flex items-center gap-1.5">
                          {m.partner.nickname}
                          {m.partner.age ? `, ${m.partner.age}` : ''}
                          {m.partner.isIdentityVerified && (
                            <ShieldCheck className="w-4 h-4 text-[#D7FF64]" />
                          )}
                        </p>
                        <p className="text-xs text-[#A7A5B5] mt-0.5">
                          {m.partner.city} · Matched{' '}
                          {new Date(m.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>

                  {m.partner.interests.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.partner.interests.slice(0, 4).map((int) => (
                        <Badge key={int} variant="violet">
                          {int}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {m.partner.activePlan && (
                    <div className="p-3 rounded-xl bg-[#20202B] text-xs space-y-1">
                      <p className="text-[#D7FF64] font-medium flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {m.partner.activePlan.title}
                      </p>
                      <p className="text-[#A7A5B5]">
                        {m.partner.activePlan.planDate} · {m.partner.activePlan.startTime}
                        {m.partner.activePlan.venueName
                          ? ` · ${m.partner.activePlan.venueName}`
                          : m.partner.activePlan.areaName
                            ? ` · ${m.partner.activePlan.areaName}`
                            : ''}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-2 border-hairline-t">
                    <Link
                      to={m.conversationId ? `/chat/${m.conversationId}` : '/chat'}
                      className="flex-1"
                    >
                      <Button size="sm" variant="primary" className="w-full">
                        <MessageSquare className="w-3.5 h-3.5" />
                        Start chat
                      </Button>
                    </Link>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleUnmatch(m.matchId)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Crews / Groups */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <Users className="w-4 h-4 text-[#55B8FF]" />
              Your crews ({myGroups.length})
            </h2>
            <Link to="/create-plan" className="text-xs text-[#55B8FF] hover:underline">
              Build a crew
            </Link>
          </div>

          {myGroups.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#17171F] border-hairline text-xs text-[#A7A5B5]">
              You aren&apos;t in any crews yet. Browse Open Crews in Discovery or start your own
              in Create a Plan.
            </div>
          ) : (
            <div className="space-y-4">
              {myGroups.map(({ role, group }) => (
                <div
                  key={group.id}
                  className="rounded-2xl bg-[#17171F] border-hairline p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <Badge variant="blue">{role}</Badge>
                        <Badge variant="neutral">{group.status}</Badge>
                        <span className="text-xs text-[#A7A5B5]">
                          {group.members.length}/{group.desiredSize} members
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-[#FAF8FF]">{group.name}</h3>
                      <p className="text-xs text-[#A7A5B5] mt-1">
                        {group.city.name} · {group.targetDate.slice(0, 10)} · {group.startTime}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {group.conversation && (
                        <Link to={`/chat/${group.conversation.id}`}>
                          <Button size="sm" variant="primary">
                            <MessageSquare className="w-3.5 h-3.5" />
                            Crew chat
                          </Button>
                        </Link>
                      )}
                      {role === 'OWNER' && group.status !== 'CLOSED' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCloseGroup(group.id)}
                        >
                          Close crew
                        </Button>
                      ) : role !== 'OWNER' ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleLeaveGroup(group.id)}
                        >
                          Leave
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {/* Stacked Avatars */}
                  <div className="flex items-center gap-2">
                    <div className="flex items-center -space-x-2">
                      {group.members.map((mem) => (
                        <ClubbinAvatar
                          key={mem.userId}
                          avatarId={mem.user.profile?.avatarId}
                          size="xs"
                        />
                      ))}
                    </div>
                    <span className="text-xs text-[#A7A5B5]">
                      {group.members.map((m) => m.user.profile?.nickname).join(', ')}
                    </span>
                  </div>

                  {/* Pending Join Requests for Owner/Admin */}
                  {['OWNER', 'ADMIN'].includes(role) && group.joinRequests.length > 0 && (
                    <div className="pt-3 border-hairline-t space-y-2.5">
                      <p className="text-xs font-semibold text-[#D7FF64]">
                        Pending join requests ({group.joinRequests.length})
                      </p>
                      {group.joinRequests.map((reqItem) => (
                        <div
                          key={reqItem.id}
                          className="p-3.5 rounded-xl bg-[#20202B] border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3">
                            <ClubbinAvatar
                              avatarId={reqItem.user.profile?.avatarId}
                              size="sm"
                            />
                            <div>
                              <p className="text-xs font-medium text-[#FAF8FF]">
                                {reqItem.user.profile?.nickname}
                              </p>
                              <p className="text-xs text-[#A7A5B5] mt-0.5">
                                {reqItem.message || reqItem.user.profile?.bio}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                handleReviewRequest(group.id, reqItem.id, 'REJECT')
                              }
                            >
                              <X className="w-3.5 h-3.5" />
                              Decline
                            </Button>
                            <Button
                              size="sm"
                              variant="lime"
                              onClick={() =>
                                handleReviewRequest(group.id, reqItem.id, 'ACCEPT')
                              }
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

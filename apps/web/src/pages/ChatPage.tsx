import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Ban,
  Calendar,
  Flag,
  Info,
  MapPin,
  MessageSquare,
  Send,
  Users,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ClubbinAvatar } from '../components/avatars/ClubbinAvatar';
import { AppShell } from '../components/layout/AppShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/Skeleton';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, ApiError } from '../lib/api';
import { getSocket } from '../lib/socket';

interface ConversationSummary {
  id: string;
  type: 'DIRECT_MATCH' | 'GROUP';
  title: string;
  avatarId: string | null;
  unreadCount: number;
  lastMessage: { content: string; createdAt: string } | null;
  participants: {
    userId: string;
    nickname: string;
    avatarId: string;
    isIdentityVerified: boolean;
  }[];
  group: {
    id: string;
    name: string;
    description: string;
    targetDate: string;
    startTime: string;
    preferredMusic: string[];
    desiredSize: number;
    city: { name: string };
    area: { name: string } | null;
    venue: { name: string } | null;
  } | null;
}

interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
  sender: {
    id: string;
    profile: { nickname: string; avatarId: string } | null;
  };
}

export function ChatPage() {
  const { id: activeConvId } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [text, setText] = useState('');
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [connected, setConnected] = useState(false);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => api.get<ConversationSummary[]>('/chat'),
  });

  const { data: messages = [] } = useQuery({
    queryKey: ['messages', activeConvId],
    queryFn: () => api.get<ChatMessage[]>(`/chat/${activeConvId}/messages`),
    enabled: Boolean(activeConvId),
  });

  const activeConv = conversations.find((c) => c.id === activeConvId);

  useEffect(() => {
    const socket = getSocket();
    setConnected(socket.connected);

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  useEffect(() => {
    if (!activeConvId) return;
    const socket = getSocket();
    socket.emit('conversation:join', activeConvId);
    socket.emit('message:read', activeConvId);

    const onNewMessage = (msg: ChatMessage) => {
      if (msg.conversationId === activeConvId) {
        queryClient.setQueryData<ChatMessage[]>(['messages', activeConvId], (prev = []) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        socket.emit('message:read', activeConvId);
      }
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    };

    const onTypingUpdate = (payload: {
      conversationId: string;
      userId: string;
      isTyping: boolean;
    }) => {
      if (payload.conversationId !== activeConvId || payload.userId === user?.id) return;
      setTypingUsers((prev) =>
        payload.isTyping
          ? Array.from(new Set([...prev, payload.userId]))
          : prev.filter((id) => id !== payload.userId)
      );
    };

    socket.on('message:new', onNewMessage);
    socket.on('typing:update', onTypingUpdate);

    return () => {
      socket.emit('conversation:leave', activeConvId);
      socket.off('message:new', onNewMessage);
      socket.off('typing:update', onTypingUpdate);
    };
  }, [activeConvId, queryClient, user?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConvId || !text.trim()) return;
    const content = text.trim();
    setText('');

    const socket = getSocket();
    socket.emit('typing:stop', activeConvId);

    if (socket.connected) {
      socket.emit(
        'message:send',
        { conversationId: activeConvId, content },
        (ack?: { ok: boolean; error?: string }) => {
          if (ack && !ack.ok) {
            toast({ kind: 'error', title: ack.error || 'Failed to send message' });
          }
        }
      );
    } else {
      try {
        const msg = await api.post<ChatMessage>(`/chat/${activeConvId}/messages`, { content });
        queryClient.setQueryData<ChatMessage[]>(['messages', activeConvId], (prev = []) => [
          ...prev,
          msg,
        ]);
      } catch (err) {
        toast({
          kind: 'error',
          title: 'Failed to send',
          description: err instanceof ApiError ? err.message : undefined,
        });
      }
    }
  };

  const handleTyping = (val: string) => {
    setText(val);
    if (!activeConvId) return;
    const socket = getSocket();
    socket.emit('typing:start', activeConvId);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      socket.emit('typing:stop', activeConvId);
    }, 1500);
  };

  const handleBlockPeer = async () => {
    if (!activeConv || activeConv.type !== 'DIRECT_MATCH') return;
    const peer = activeConv.participants.find((p) => p.userId !== user?.id);
    if (!peer) return;
    await api.post('/safety/block', { userId: peer.userId, reason: 'Blocked from chat' });
    toast({ kind: 'info', title: `${peer.nickname} blocked` });
    queryClient.invalidateQueries({ queryKey: ['conversations'] });
    navigate('/chat');
  };

  const handleReportConversation = async () => {
    const lastOtherMsg = [...messages].reverse().find((m) => m.senderId !== user?.id);
    await api.post('/safety/report', {
      targetType: lastOtherMsg ? 'MESSAGE' : 'USER',
      targetMessageId: lastOtherMsg?.id ?? null,
      targetUserId: lastOtherMsg?.senderId ?? null,
      reason: 'HARASSMENT',
      details: 'Reported directly from conversation.',
    });
    toast({ kind: 'success', title: 'Report submitted to moderation' });
  };

  return (
    <AppShell>
      <div className="h-[calc(100vh-10rem)] lg:h-[calc(100vh-7rem)] rounded-2xl bg-[#17171F] border border-white/10 overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-2xl">
        {/* Conversation List */}
        <div
          className={`md:col-span-4 border-hairline-r flex flex-col ${
            activeConvId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-hairline-b flex items-center justify-between">
            <h1 className="font-display text-lg font-semibold">Messages</h1>
            <span className="text-[11px] text-[#A7A5B5] flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-[#D7FF64]' : 'bg-amber-400'
                }`}
              />
              {connected ? 'Live' : 'Connecting'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-white/5">
            {conversations.length === 0 ? (
              <div className="p-6 text-xs text-[#A7A5B5] text-center leading-relaxed">
                No conversations yet. Match with someone or join a crew to start coordinating.
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === activeConvId;
                return (
                  <Link
                    key={conv.id}
                    to={`/chat/${conv.id}`}
                    className={`flex items-center gap-3 p-4 transition-colors hover:bg-white/[0.03] ${
                      isSelected ? 'bg-[#20202B]' : ''
                    }`}
                  >
                    {conv.type === 'GROUP' ? (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#55B8FF]/30 to-[#9B6BFF]/30 border border-white/15 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4 text-[#FAF8FF]" />
                      </div>
                    ) : (
                      <ClubbinAvatar avatarId={conv.avatarId} size="sm" />
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[#FAF8FF] truncate">
                          {conv.title}
                        </span>
                        {conv.unreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-[#9B6BFF] to-[#FF5E9C] text-[#FAF8FF] text-[10px] font-semibold flex items-center justify-center">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#A7A5B5] mt-0.5 truncate">
                        {conv.lastMessage?.content || 'Say hello and align on tonight'}
                      </p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation Thread */}
        <div
          className={`md:col-span-8 flex flex-col bg-[#101014] ${
            activeConvId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeConvId ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <EmptyState
                icon={<MessageSquare className="w-5 h-5 text-[#FF5E9C]" />}
                title="Pick a conversation"
                description="Select a connection or crew chat from the left to coordinate where and when you're heading out."
              />
            </div>
          ) : (
            <>
              <div className="h-14 px-4 border-hairline-b bg-[#17171F] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Link
                    to="/chat"
                    className="md:hidden p-1 text-[#A7A5B5] hover:text-[#FAF8FF]"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </Link>
                  {activeConv?.type === 'DIRECT_MATCH' && (
                    <ClubbinAvatar avatarId={activeConv.avatarId} size="xs" />
                  )}
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[#FAF8FF] truncate">
                      {activeConv?.title || 'Conversation'}
                    </h2>
                    {typingUsers.length > 0 && (
                      <p className="text-[11px] text-[#D7FF64]">Typing...</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {activeConv?.type === 'GROUP' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setGroupInfoOpen(true)}
                    >
                      <Info className="w-3.5 h-3.5 text-[#55B8FF]" />
                      <span className="hidden sm:inline">Crew info</span>
                    </Button>
                  )}
                  {activeConv?.type === 'DIRECT_MATCH' && (
                    <Button size="sm" variant="ghost" onClick={handleBlockPeer}>
                      <Ban className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Block</span>
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={handleReportConversation}>
                    <Flag className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Report</span>
                  </Button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((m) => {
                  const mine = m.senderId === user?.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      {!mine && activeConv?.type === 'GROUP' && (
                        <span className="text-[11px] text-[#A7A5B5] mb-1 px-1">
                          {m.sender.profile?.nickname}
                        </span>
                      )}
                      <div className="flex items-end gap-2 max-w-[85%] sm:max-w-md">
                        {!mine && (
                          <ClubbinAvatar
                            avatarId={m.sender.profile?.avatarId}
                            size="xs"
                          />
                        )}
                        <div
                          className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                            mine
                              ? 'bg-gradient-to-r from-[#9B6BFF] to-[#FF5E9C] text-[#FAF8FF]'
                              : 'bg-[#20202B] text-[#FAF8FF] border border-white/10'
                          }`}
                        >
                          {m.content}
                        </div>
                      </div>
                      <span className="text-[10px] text-[#737186] mt-1 px-1">
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="p-3 border-hairline-t bg-[#17171F] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={text}
                  onChange={(e) => handleTyping(e.target.value)}
                  placeholder="Coordinate venue, timing, or meetup spot..."
                  className="flex-1 h-11 px-4 rounded-xl bg-[#101014] border border-white/10 text-sm text-[#FAF8FF] placeholder:text-[#737186] focus:outline-none focus:border-[#9B6BFF]"
                />
                <Button type="submit" size="md" disabled={!text.trim()}>
                  <Send className="w-4 h-4" />
                  <span className="sr-only">Send</span>
                </Button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Group Plan Info & Members Modal */}
      <Modal
        open={groupInfoOpen}
        onClose={() => setGroupInfoOpen(false)}
        title={activeConv?.group?.name || 'Crew Plan'}
      >
        {activeConv?.group && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-[#17171F] border-hairline space-y-2 text-xs">
              <p className="text-[#FAF8FF] text-sm">{activeConv.group.description}</p>
              <p className="text-[#A7A5B5] flex items-center gap-1.5 pt-1">
                <Calendar className="w-3.5 h-3.5 text-[#D7FF64]" />
                {activeConv.group.targetDate.slice(0, 10)} · {activeConv.group.startTime}
              </p>
              <p className="text-[#A7A5B5] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#FF8066]" />
                {activeConv.group.venue?.name || activeConv.group.area?.name || activeConv.group.city.name}{' '}
                · {activeConv.group.city.name}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {activeConv.group.preferredMusic.map((m) => (
                  <Badge key={m} variant="violet">
                    {m}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#A7A5B5]">
                Members ({activeConv.participants.length}/{activeConv.group.desiredSize})
              </p>
              <div className="space-y-2">
                {activeConv.participants.map((p) => (
                  <div
                    key={p.userId}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-[#17171F]"
                  >
                    <ClubbinAvatar avatarId={p.avatarId} size="sm" />
                    <span className="text-sm text-[#FAF8FF]">{p.nickname}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}

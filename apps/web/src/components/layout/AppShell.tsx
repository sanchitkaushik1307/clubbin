import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Bell,
  Compass,
  HeartHandshake,
  MapPin,
  MessageSquare,
  PlusSquare,
  Settings,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { ClubbinAvatar } from '../avatars/ClubbinAvatar';
import { BrandWordmark } from '../ui/BrandWordmark';

export interface CityItem {
  id: string;
  name: string;
  slug: string;
  areas: { id: string; name: string; slug: string; isTrending: boolean }[];
}

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export function AppShell({
  children,
  rightPanel,
}: {
  children: React.ReactNode;
  rightPanel?: React.ReactNode;
}) {
  const { user, selectedCityId, setSelectedCityId } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: cities = [] } = useQuery({
    queryKey: ['cities'],
    queryFn: () => api.get<CityItem[]>('/locations/cities'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      api.get<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications'),
    enabled: Boolean(user),
    refetchInterval: 45000,
  });

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    const onNewNotif = () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };
    socket.on('notification:new', onNewNotif);
    return () => {
      socket.off('notification:new', onNewNotif);
    };
  }, [user, queryClient]);

  useEffect(() => {
    if (!selectedCityId && cities.length > 0) {
      setSelectedCityId(user?.profile?.cityId || cities[0].id);
    }
  }, [cities, selectedCityId, setSelectedCityId, user?.profile?.cityId]);

  // Exactly 4 primary navigation destinations
  const primaryNav = [
    { label: 'Create a Plan', mobileLabel: 'Create', to: '/create-plan', icon: PlusSquare },
    { label: 'Messages', mobileLabel: 'Messages', to: '/chat', icon: MessageSquare },
    { label: 'Matches', mobileLabel: 'Matches', to: '/matches', icon: HeartHandshake },
    { label: 'Featured Places', mobileLabel: 'Places', to: '/venues', icon: Sparkles },
  ];

  const markAllRead = async () => {
    await api.post('/notifications/read-all');
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const isDiscoverActive =
    location.pathname === '/discover' || location.pathname === '/home';

  return (
    <div className="min-h-screen bg-[#101014] clubbin-ambient text-[#FAF8FF] flex flex-col">
      {/* Compact Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#101014]/90 backdrop-blur-md border-hairline-b px-4 lg:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="lg:hidden">
            <BrandWordmark to="/discover" size="sm" />
          </div>
          <Link
            to="/discover"
            className={`hidden lg:inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full border transition-colors ${
              isDiscoverActive
                ? 'bg-[#20202B] border-[#9B6BFF]/40 text-[#FAF8FF]'
                : 'bg-[#17171F] border-white/10 text-[#A7A5B5] hover:text-[#FAF8FF]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-[#D7FF64]" />
            <span>Tonight&apos;s Swipe Deck</span>
          </Link>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Mobile quick return to discovery */}
          {!isDiscoverActive && (
            <Link
              to="/discover"
              className="lg:hidden inline-flex items-center gap-1 text-xs px-2.5 h-8 rounded-full bg-[#20202B] border border-white/10 text-[#D7FF64]"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Swipe</span>
            </Link>
          )}

          {/* City Selector */}
          <div className="flex items-center gap-1.5 bg-[#17171F] border-hairline rounded-full px-3 h-8">
            <MapPin className="w-3.5 h-3.5 text-[#FF8066]" />
            <select
              aria-label="Select city"
              value={selectedCityId}
              onChange={(e) => setSelectedCityId(e.target.value)}
              className="bg-transparent text-xs text-[#FAF8FF] focus:outline-none cursor-pointer pr-1"
            >
              {cities.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#17171F] text-[#FAF8FF]">
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              onClick={() => setNotifOpen((o) => !o)}
              className="relative w-8 h-8 rounded-full bg-[#17171F] border-hairline flex items-center justify-center text-[#A7A5B5] hover:text-[#FAF8FF]"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {(notifData?.unreadCount ?? 0) > 0 && (
                <motion.span
                  initial={{ scale: 0.7 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-gradient-to-r from-[#FF5E9C] to-[#FF8066] text-[#FAF8FF] text-[10px] font-semibold flex items-center justify-center"
                >
                  {notifData!.unreadCount > 9 ? '9+' : notifData!.unreadCount}
                </motion.span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#20202B] border border-white/10 shadow-2xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-hairline-b flex items-center justify-between">
                  <span className="text-xs font-medium text-[#FAF8FF]">Notifications</span>
                  <button
                    onClick={markAllRead}
                    className="text-[11px] text-[#D7FF64] hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
                  {(notifData?.notifications ?? []).length === 0 ? (
                    <p className="p-4 text-xs text-[#737186] text-center">No notifications yet.</p>
                  ) : (
                    notifData!.notifications.map((n) => (
                      <Link
                        key={n.id}
                        to={n.actionUrl || '/discover'}
                        onClick={() => setNotifOpen(false)}
                        className={`block p-3.5 hover:bg-white/[0.04] transition-colors ${
                          !n.isRead ? 'bg-[#9B6BFF]/10' : ''
                        }`}
                      >
                        <p className="text-xs font-medium text-[#FAF8FF]">{n.title}</p>
                        <p className="text-xs text-[#A7A5B5] mt-0.5 line-clamp-2">{n.body}</p>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Mobile Profile Avatar Shortcut */}
          <Link to="/profile" className="lg:hidden" aria-label="My profile">
            <ClubbinAvatar avatarId={user?.profile?.avatarId} size="xs" />
          </Link>
        </div>
      </header>

      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        {/* Desktop Compact Left Sidebar (4 primary items + discreet profile/settings at bottom) */}
        <aside className="hidden lg:flex flex-col justify-between w-60 shrink-0 border-hairline-r bg-[#101014]/75 sticky top-14 h-[calc(100vh-3.5rem)] p-4">
          <div className="space-y-6">
            <div className="px-2 pt-1 flex items-center justify-between">
              <BrandWordmark to="/discover" size="lg" />
            </div>

            <nav className="space-y-1.5" aria-label="Primary navigation">
              {primaryNav.map((item) => {
                const Icon = item.icon;
                const active = location.pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all ${
                      active
                        ? 'bg-[#20202B] text-[#FAF8FF] font-medium border border-white/10 shadow-sm'
                        : 'text-[#A7A5B5] hover:text-[#FAF8FF] hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 ${
                        active ? 'text-[#FF5E9C]' : 'text-[#A7A5B5]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Discreet Profile & Settings at bottom */}
          <div className="space-y-1.5 pt-4 border-hairline-t">
            {(user?.role === 'ADMIN' || user?.role === 'MODERATOR') && (
              <Link
                to="/admin"
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs transition-colors ${
                  location.pathname.startsWith('/admin')
                    ? 'bg-[#20202B] text-[#D7FF64] font-medium'
                    : 'text-[#A7A5B5] hover:text-[#FAF8FF]'
                }`}
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Moderation console</span>
              </Link>
            )}

            <Link
              to="/profile"
              className={`flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm transition-colors ${
                location.pathname === '/profile'
                  ? 'bg-[#20202B] text-[#FAF8FF]'
                  : 'text-[#A7A5B5] hover:text-[#FAF8FF] hover:bg-white/[0.03]'
              }`}
            >
              <ClubbinAvatar avatarId={user?.profile?.avatarId} size="xs" />
              <span className="truncate font-medium">
                {user?.profile?.nickname || 'Profile'}
              </span>
            </Link>

            <Link
              to="/settings"
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs transition-colors ${
                location.pathname === '/settings'
                  ? 'bg-[#20202B] text-[#FAF8FF]'
                  : 'text-[#737186] hover:text-[#FAF8FF]'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Privacy &amp; Settings</span>
            </Link>
          </div>
        </aside>

        {/* Center Main Content */}
        <main className="flex-1 min-w-0 pb-24 lg:pb-10 px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>

        {/* Optional Desktop Right Contextual Strip */}
        {rightPanel && (
          <aside className="hidden xl:block w-80 shrink-0 border-hairline-l p-6 space-y-5">
            {rightPanel}
          </aside>
        )}
      </div>

      {/* Mobile Fixed 4-Item Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#17171F]/95 backdrop-blur-md border-hairline-t grid grid-cols-4 px-2"
      >
        {primaryNav.map((item) => {
          const Icon = item.icon;
          const active = location.pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[52px] text-[11px] transition-colors ${
                active ? 'text-[#FAF8FF] font-medium' : 'text-[#A7A5B5]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-pill"
                  className="absolute top-1 w-8 h-1 rounded-full bg-gradient-to-r from-[#9B6BFF] via-[#FF5E9C] to-[#FF8066]"
                />
              )}
              <Icon className={`w-5 h-5 ${active ? 'text-[#FF5E9C]' : ''}`} />
              <span>{item.mobileLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

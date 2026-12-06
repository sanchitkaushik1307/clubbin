import {
  CLUBBIN_AVATARS,
  getRandomAvatarId,
  MUSIC_GENRES,
  PERSONALITY_QUESTIONS,
  PersonalityAnswer,
  USER_INTERESTS,
} from '@clubbin/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, LogOut, ShieldCheck, Shuffle, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClubbinAvatar } from '../components/avatars/ClubbinAvatar';
import { AppShell } from '../components/layout/AppShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, ApiError } from '../lib/api';

export function ProfilePage() {
  const { user, refreshMe } = useAuth();
  const { toast } = useToast();

  const [nickname, setNickname] = useState(user?.profile?.nickname || '');
  const [avatarId, setAvatarId] = useState(user?.profile?.avatarId || getRandomAvatarId());
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [music, setMusic] = useState<string[]>(user?.musicPreferences || []);
  const [interests, setInterests] = useState<string[]>(user?.interests || []);

  const initialAnswers: Record<string, string> = {};
  for (const qa of user?.profile?.personalityAnswers ?? []) {
    initialAnswers[qa.questionId] = qa.answer;
  }
  const [answersMap, setAnswersMap] = useState<Record<string, string>>(initialAnswers);
  const [saving, setSaving] = useState(false);

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const personalityAnswers: PersonalityAnswer[] = PERSONALITY_QUESTIONS.filter((q) =>
        Boolean(answersMap[q.id]?.trim())
      ).map((q) => ({
        questionId: q.id,
        prompt: q.prompt,
        answer: answersMap[q.id].trim(),
      }));

      await api.patch('/users/profile', {
        nickname: nickname.trim(),
        avatarId,
        bio: bio.trim(),
        musicPreferences: music,
        interests,
        socialEnergy: answersMap['social_energy'] || null,
        personalityAnswers,
      });
      await refreshMe();
      toast({ kind: 'success', title: 'Clubbin profile updated' });
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRequestVerification = async () => {
    await api.post('/users/verification-request');
    toast({
      kind: 'info',
      title: 'Verification request recorded',
      description: 'Identity badges are granted only after provider verification.',
    });
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="border-hairline-b pb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#FF5E9C]">Your Clubbin Card</p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">My profile</h1>
          </div>
          {user?.profile?.isIdentityVerified ? (
            <Badge variant="verified">
              <ShieldCheck className="w-3 h-3" />
              Identity Verified
            </Badge>
          ) : (
            <Button size="sm" variant="secondary" onClick={handleRequestVerification}>
              <ShieldCheck className="w-3.5 h-3.5 text-[#D7FF64]" />
              Request verification
            </Button>
          )}
        </div>

        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-[#17171F] border border-white/10 p-6 space-y-6"
        >
          {/* Illustrated Character Selector */}
          <div className="p-4 rounded-2xl bg-[#20202B] border-hairline space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <ClubbinAvatar avatarId={avatarId} size="xl" rounded="2xl" />
                <div>
                  <p className="text-sm font-semibold text-[#FAF8FF]">Illustrated character</p>
                  <p className="text-xs text-[#A7A5B5] mt-0.5">
                    Personal photo uploads are disabled to protect member privacy.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAvatarId(getRandomAvatarId())}
              >
                <Shuffle className="w-3.5 h-3.5 text-[#D7FF64]" />
                Shuffle
              </Button>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-8 gap-2.5 max-h-40 overflow-y-auto pt-1 pr-1">
              {CLUBBIN_AVATARS.map((av) => {
                const selected = av.id === avatarId;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarId(av.id)}
                    className={`p-1 rounded-2xl transition-all flex items-center justify-center ${
                      selected
                        ? 'ring-2 ring-[#D7FF64] bg-[#101014] scale-105'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <ClubbinAvatar avatarId={av.id} size="md" rounded="xl" />
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            label="Nickname on Clubbin"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
          />

          <Input
            label="One-line vibe bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Quiet until the bass hits..."
          />

          <div>
            <label className="block text-xs font-medium text-[#A7A5B5] mb-2">Music vibes</label>
            <div className="flex flex-wrap gap-2">
              {MUSIC_GENRES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => toggleItem(music, setMusic, g)}
                  className={`px-3 py-1 rounded-full text-xs border ${
                    music.includes(g)
                      ? 'bg-[#D7FF64] border-[#D7FF64] text-[#101014] font-semibold'
                      : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A7A5B5] mb-2">Interests</label>
            <div className="flex flex-wrap gap-2">
              {USER_INTERESTS.map((int) => (
                <button
                  key={int}
                  type="button"
                  onClick={() => toggleItem(interests, setInterests, int)}
                  className={`px-3 py-1 rounded-full text-xs border ${
                    interests.includes(int)
                      ? 'bg-[#9B6BFF]/25 border-[#9B6BFF] text-[#FAF8FF]'
                      : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                  }`}
                >
                  {int}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-[#A7A5B5]">
              Personality icebreakers
            </label>
            {PERSONALITY_QUESTIONS.slice(0, 4).map((q) => (
              <div key={q.id} className="p-3.5 rounded-xl bg-[#20202B] border-hairline space-y-2">
                <p className="text-xs font-medium text-[#FAF8FF]">{q.prompt}</p>
                {q.type === 'choice' && q.options ? (
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setAnswersMap((prev) => ({
                            ...prev,
                            [q.id]: prev[q.id] === opt ? '' : opt,
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] border ${
                          answersMap[q.id] === opt
                            ? 'bg-[#FF5E9C]/20 border-[#FF5E9C] text-[#FAF8FF]'
                            : 'bg-[#17171F] border-white/10 text-[#A7A5B5]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={answersMap[q.id] || ''}
                    onChange={(e) =>
                      setAnswersMap((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-lg bg-[#17171F] border border-white/10 text-xs text-[#FAF8FF]"
                  />
                )}
              </div>
            ))}
          </div>

          <Button type="submit" loading={saving}>
            Save profile
          </Button>
        </form>
      </div>
    </AppShell>
  );
}

export function SettingsPage() {
  const { user, refreshMe, logout } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [isDiscoverable, setIsDiscoverable] = useState(user?.profile?.isDiscoverable ?? true);
  const [showGenderOnProfile, setShowGenderOnProfile] = useState(
    user?.profile?.showGenderOnProfile ?? true
  );
  const [showAgeOnProfile, setShowAgeOnProfile] = useState(
    user?.profile?.showAgeOnProfile ?? true
  );
  const [allowLocationProximity, setAllowLocationProximity] = useState(
    user?.profile?.allowLocationProximity ?? false
  );
  const [trustedContactName, setTrustedContactName] = useState(
    user?.profile?.trustedContactName || ''
  );
  const [trustedContactPhone, setTrustedContactPhone] = useState(
    user?.profile?.trustedContactPhone || ''
  );
  const [emailNotifications, setEmailNotifications] = useState(
    user?.preferences?.emailNotifications ?? true
  );
  const [notifyOnMatch, setNotifyOnMatch] = useState(user?.preferences?.notifyOnMatch ?? true);
  const [notifyOnMessage, setNotifyOnMessage] = useState(
    user?.preferences?.notifyOnMessage ?? true
  );
  const [deleteModal, setDeleteModal] = useState(false);

  const { data: blocks = [] } = useQuery({
    queryKey: ['blocks'],
    queryFn: () =>
      api.get<{ id: string; blockedId: string; blocked: { profile: { nickname: string } | null } }[]>(
        '/safety/blocks'
      ),
  });

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.patch('/users/settings', {
      isDiscoverable,
      showGenderOnProfile,
      showAgeOnProfile,
      allowLocationProximity,
      trustedContactName: trustedContactName || null,
      trustedContactPhone: trustedContactPhone || null,
      emailNotifications,
      notifyOnMatch,
      notifyOnMessage,
    });
    await refreshMe();
    toast({ kind: 'success', title: 'Privacy & safety settings saved' });
  };

  const handleResendEmail = async () => {
    const res = await api.post<{ devVerificationToken?: string }>('/auth/resend-verification');
    toast({
      kind: 'info',
      title: res.devVerificationToken ? 'Dev token issued' : 'Verification email sent',
      description: res.devVerificationToken
        ? `Verify via /verify-email?token=${res.devVerificationToken}`
        : undefined,
    });
  };

  const handleUnblock = async (blockedId: string) => {
    await api.delete(`/safety/block/${blockedId}`);
    queryClient.invalidateQueries({ queryKey: ['blocks'] });
    toast({ kind: 'info', title: 'User unblocked' });
  };

  const handleExportData = async () => {
    const data = await api.get<unknown>('/users/data-export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clubbin-data-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    await api.delete('/users/account');
    await logout();
    toast({ kind: 'info', title: 'Account deleted and anonymized' });
    navigate('/');
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="border-hairline-b pb-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#55B8FF]">Account &amp; Safety</p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
              Privacy &amp; Settings
            </h1>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
          >
            <LogOut className="w-3.5 h-3.5" />
            Log out
          </Button>
        </div>

        <div className="rounded-2xl bg-[#17171F] border-hairline p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#FAF8FF]">{user?.email}</p>
            <p className="text-xs text-[#A7A5B5] mt-0.5">
              {user?.emailVerified ? 'Email verified (kept private)' : 'Email verification pending'}
            </p>
          </div>
          {user?.emailVerified ? (
            <Badge variant="verified">Verified</Badge>
          ) : (
            <Button size="sm" variant="secondary" onClick={handleResendEmail}>
              Resend verification
            </Button>
          )}
        </div>

        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl bg-[#17171F] border-hairline p-6 space-y-5"
        >
          <h2 className="text-sm font-semibold text-[#FAF8FF]">Visibility &amp; Safety</h2>
          <div className="space-y-3 text-xs text-[#FAF8FF]">
            {[
              {
                label: 'Show my profile in Discovery swipe deck',
                checked: isDiscoverable,
                set: setIsDiscoverable,
              },
              {
                label: 'Display gender on my discovery card',
                checked: showGenderOnProfile,
                set: setShowGenderOnProfile,
              },
              {
                label: 'Display age on my discovery card',
                checked: showAgeOnProfile,
                set: setShowAgeOnProfile,
              },
              {
                label: 'Allow approximate distance ranking (coordinates never exposed)',
                checked: allowLocationProximity,
                set: setAllowLocationProximity,
              },
              {
                label: 'Receive email notifications',
                checked: emailNotifications,
                set: setEmailNotifications,
              },
              {
                label: 'Notify on new match',
                checked: notifyOnMatch,
                set: setNotifyOnMatch,
              },
              {
                label: 'Notify on new message',
                checked: notifyOnMessage,
                set: setNotifyOnMessage,
              },
            ].map((item) => (
              <label key={item.label} className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="rounded border-white/20 bg-[#101014] text-[#9B6BFF]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="pt-4 border-hairline-t grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Trusted contact name"
              value={trustedContactName}
              onChange={(e) => setTrustedContactName(e.target.value)}
              placeholder="Optional friend/family contact"
            />
            <Input
              label="Trusted contact phone"
              value={trustedContactPhone}
              onChange={(e) => setTrustedContactPhone(e.target.value)}
              placeholder="+91..."
            />
          </div>

          <Button type="submit">Save settings</Button>
        </form>

        <div className="rounded-2xl bg-[#17171F] border-hairline p-6 space-y-3">
          <h2 className="text-sm font-semibold text-[#FAF8FF]">Blocked users ({blocks.length})</h2>
          {blocks.length === 0 ? (
            <p className="text-xs text-[#737186]">You have not blocked anyone.</p>
          ) : (
            <div className="space-y-2">
              {blocks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#20202B] text-xs"
                >
                  <span>{b.blocked.profile?.nickname || 'Blocked account'}</span>
                  <Button size="sm" variant="ghost" onClick={() => handleUnblock(b.blockedId)}>
                    Unblock
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#17171F] border-hairline p-6 flex flex-wrap items-center justify-between gap-4">
          <Button variant="secondary" size="sm" onClick={handleExportData}>
            <Download className="w-3.5 h-3.5" />
            Export my data (JSON)
          </Button>
          <Button variant="danger" size="sm" onClick={() => setDeleteModal(true)}>
            <Trash2 className="w-3.5 h-3.5" />
            Delete account
          </Button>
        </div>
      </div>

      <Modal
        open={deleteModal}
        onClose={() => setDeleteModal(false)}
        title="Delete CLUBBIN account?"
      >
        <div className="space-y-4 text-sm text-[#A7A5B5]">
          <p>
            This permanently anonymizes your profile, cancels active plans, and revokes all active
            sessions. This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteModal(false)}>
              Keep account
            </Button>
            <Button variant="danger" onClick={handleDeleteAccount}>
              Confirm permanent deletion
            </Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}

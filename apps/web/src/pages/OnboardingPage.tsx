import {
  CLUBBIN_AVATARS,
  GENDERS,
  getRandomAvatarId,
  LOOKING_FOR_OPTIONS,
  MUSIC_GENRES,
  PERSONALITY_QUESTIONS,
  PersonalityAnswer,
  SOCIAL_ENERGY_OPTIONS,
  USER_INTERESTS,
} from '@clubbin/shared';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, MapPin, Shuffle, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClubbinAvatar } from '../components/avatars/ClubbinAvatar';
import { CityItem } from '../components/layout/AppShell';
import { BrandWordmark } from '../components/ui/BrandWordmark';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, ApiError } from '../lib/api';

const TOTAL_STEPS = 3;

export function OnboardingPage() {
  const { user, refreshMe } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const { data: cities = [] } = useQuery({
    queryKey: ['cities'],
    queryFn: () => api.get<CityItem[]>('/locations/cities'),
  });

  // Step 1: Clubbin Identity (No photo uploads, no Google name leakage)
  const initialNick =
    user?.profile?.nickname && user.profile.nickname !== 'Night Owl'
      ? user.profile.nickname
      : '';
  const [nickname, setNickname] = useState(initialNick);
  const [avatarId, setAvatarId] = useState(user?.profile?.avatarId || getRandomAvatarId());
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<string>(user?.profile?.gender || 'PREFER_NOT_TO_SAY');
  const [showGenderOnProfile, setShowGenderOnProfile] = useState(true);

  // Step 2: Personality & Icebreakers (Skippable quiz cards)
  const [answersMap, setAnswersMap] = useState<Record<string, string>>({});
  const [interests, setInterests] = useState<string[]>(['Afterhours', 'Rooftop Sunsets']);
  const [bio, setBio] = useState('');

  // Step 3: Private Matching Preferences (Zero spending/budget fields)
  const [cityId, setCityId] = useState(user?.profile?.cityId || '');
  const [preferredAreaIds, setPreferredAreaIds] = useState<string[]>([]);
  const [musicPreferences, setMusicPreferences] = useState<string[]>(['Techno', 'House']);
  const [lookingFor, setLookingFor] = useState<string[]>(['INDIVIDUAL_PARTNER', 'JOIN_GROUP']);
  const [preferredAgeMin, setPreferredAgeMin] = useState(21);
  const [preferredAgeMax, setPreferredAgeMax] = useState(30);
  const [preferredPartnerGenders, setPreferredPartnerGenders] = useState<string[]>([]);
  const [preferredSocialEnergies, setPreferredSocialEnergies] = useState<string[]>([]);

  useEffect(() => {
    if (!cityId && cities.length > 0) {
      setCityId(cities[0].id);
      if (cities[0].areas.length > 0) {
        setPreferredAreaIds([cities[0].areas[0].id]);
      }
    }
  }, [cities, cityId]);

  const currentCity = cities.find((c) => c.id === cityId);

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  };

  const handleFinish = async () => {
    setSubmitting(true);
    try {
      const personalityAnswers: PersonalityAnswer[] = PERSONALITY_QUESTIONS.filter((q) =>
        Boolean(answersMap[q.id]?.trim())
      ).map((q) => ({
        questionId: q.id,
        prompt: q.prompt,
        answer: answersMap[q.id].trim(),
      }));

      await api.post('/users/onboarding', {
        nickname: nickname.trim(),
        ...(dateOfBirth ? { dateOfBirth } : {}),
        gender,
        showGenderOnProfile,
        bio: bio.trim(),
        avatarId,
        cityId,
        preferredAreaIds,
        musicPreferences,
        nightlifePreferences: ['Nightclubs', 'Rooftops'],
        interests,
        socialEnergy: answersMap['social_energy'] || null,
        personalityAnswers,
        lookingFor,
        preferredAgeMin,
        preferredAgeMax,
        preferredPartnerGenders,
        preferredSocialEnergies,
        isDiscoverable: true,
      });

      await refreshMe();
      toast({ kind: 'success', title: 'You are in. Welcome to Clubbin!' });
      navigate('/discover');
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Check your details',
        description: err instanceof ApiError ? err.message : 'Unable to save setup',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101014] clubbin-ambient text-[#FAF8FF] flex flex-col">
      <header className="h-16 border-hairline-b px-4 sm:px-8 flex items-center justify-between">
        <BrandWordmark to="/" size="md" />
        <div className="flex items-center gap-2 text-xs text-[#A7A5B5]">
          <Sparkles className="w-3.5 h-3.5 text-[#D7FF64]" />
          <span>
            Step {step} of {TOTAL_STEPS}
          </span>
        </div>
      </header>

      {/* Vibrant Progress Bar */}
      <div className="h-1.5 bg-[#17171F]">
        <motion.div
          className="h-full bg-gradient-to-r from-[#9B6BFF] via-[#FF5E9C] to-[#FF8066]"
          initial={false}
          animate={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-2xl rounded-2xl bg-[#17171F] border border-white/10 p-6 sm:p-8 shadow-2xl">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div>
                  <span className="text-xs font-medium uppercase tracking-widest text-[#FF5E9C]">
                    01 · Your Clubbin Identity
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
                    What&apos;s your name on Clubbin?
                  </h1>
                  <p className="text-sm text-[#A7A5B5] mt-1">
                    Pick a nickname and an illustrated nightlife character. No real-life photos or
                    formal bios needed.
                  </p>
                </div>

                {/* Illustrated Avatar Picker */}
                <div className="p-4 rounded-2xl bg-[#20202B] border-hairline space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <ClubbinAvatar avatarId={avatarId} size="xl" rounded="2xl" />
                      <div>
                        <p className="text-sm font-medium text-[#FAF8FF]">
                          Your Clubbin character
                        </p>
                        <p className="text-xs text-[#A7A5B5] mt-0.5">
                          Everyone uses an illustrated character for privacy &amp; vibe.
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
                      Shuffle character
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
                          title={`${av.label} · ${av.vibe}`}
                        >
                          <ClubbinAvatar avatarId={av.id} size="md" rounded="xl" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Display nickname"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="e.g. Aarav, Zee, NightOwl"
                  />

                  <Input
                    label="Date of birth (21+ required)"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    hint="Only your age is shown—never your birthday."
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#A7A5B5] mb-2">Gender</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {GENDERS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGender(g)}
                        className={`h-10 px-3 rounded-xl text-xs font-medium border transition-colors ${
                          gender === g
                            ? 'bg-[#20202B] border-[#9B6BFF] text-[#FAF8FF]'
                            : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                        }`}
                      >
                        {g.replace(/_/g, ' ')}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 mt-3 text-xs text-[#A7A5B5] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showGenderOnProfile}
                      onChange={(e) => setShowGenderOnProfile(e.target.checked)}
                      className="rounded border-white/20 bg-[#101014] text-[#9B6BFF]"
                    />
                    Show gender on my discovery card
                  </label>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div>
                  <span className="text-xs font-medium uppercase tracking-widest text-[#55B8FF]">
                    02 · Personality &amp; Icebreakers
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
                    Give people a feel for your energy
                  </h1>
                  <p className="text-sm text-[#A7A5B5] mt-1">
                    Pick the answers that sound like you. Skip anything you don&apos;t feel like
                    answering.
                  </p>
                </div>

                <div className="space-y-5 max-h-[54vh] overflow-y-auto pr-1">
                  {PERSONALITY_QUESTIONS.map((q) => (
                    <div
                      key={q.id}
                      className="p-4 rounded-2xl bg-[#20202B] border-hairline space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-[#FAF8FF]">{q.prompt}</p>
                        {answersMap[q.id] && (
                          <button
                            type="button"
                            onClick={() =>
                              setAnswersMap((prev) => {
                                const next = { ...prev };
                                delete next[q.id];
                                return next;
                              })
                            }
                            className="text-[11px] text-[#A7A5B5] hover:text-[#FAF8FF] shrink-0"
                          >
                            Skip
                          </button>
                        )}
                      </div>

                      {q.type === 'choice' && q.options ? (
                        <div className="flex flex-wrap gap-2">
                          {q.options.map((opt) => {
                            const selected = answersMap[q.id] === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setAnswersMap((prev) => ({
                                    ...prev,
                                    [q.id]: selected ? '' : opt,
                                  }))
                                }
                                className={`px-3 py-2 rounded-xl text-xs text-left border transition-all ${
                                  selected
                                    ? 'bg-gradient-to-r from-[#9B6BFF]/25 to-[#FF5E9C]/25 border-[#FF5E9C] text-[#FAF8FF] font-medium'
                                    : 'bg-[#17171F] border-white/10 text-[#A7A5B5] hover:text-[#FAF8FF]'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={answersMap[q.id] || ''}
                          onChange={(e) =>
                            setAnswersMap((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder={q.placeholder}
                          maxLength={160}
                          className="w-full h-10 px-3.5 rounded-xl bg-[#17171F] border border-white/10 text-xs text-[#FAF8FF] placeholder:text-[#737186] focus:outline-none focus:border-[#9B6BFF]"
                        />
                      )}
                    </div>
                  ))}

                  <div className="p-4 rounded-2xl bg-[#20202B] border-hairline space-y-3">
                    <p className="text-sm font-medium text-[#FAF8FF]">
                      A few things you&apos;re into (optional)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {USER_INTERESTS.map((int) => {
                        const active = interests.includes(int);
                        return (
                          <button
                            key={int}
                            type="button"
                            onClick={() => toggleItem(interests, setInterests, int)}
                            className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                              active
                                ? 'bg-[#D7FF64] border-[#D7FF64] text-[#101014] font-semibold'
                                : 'bg-[#17171F] border-white/10 text-[#A7A5B5]'
                            }`}
                          >
                            {int}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <Input
                    label="One-liner for your card (optional)"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="e.g. Quiet until the music gets good."
                  />
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-5"
              >
                <div>
                  <span className="text-xs font-medium uppercase tracking-widest text-[#D7FF64]">
                    03 · Private Matching Preferences
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
                    Who &amp; where are you looking for?
                  </h1>
                  <p className="text-sm text-[#A7A5B5] mt-1">
                    Your matching preferences stay completely private—never shown on your card.
                  </p>
                </div>

                {/* City & Areas */}
                <div className="space-y-3">
                  <label className="block text-xs font-medium text-[#A7A5B5]">City</label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {cities.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setCityId(c.id);
                          setPreferredAreaIds(c.areas[0] ? [c.areas[0].id] : []);
                        }}
                        className={`h-10 px-2 rounded-xl text-xs font-medium border transition-colors ${
                          cityId === c.id
                            ? 'bg-[#20202B] border-[#55B8FF] text-[#FAF8FF]'
                            : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>

                  {currentCity && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {currentCity.areas.map((a) => {
                        const active = preferredAreaIds.includes(a.id);
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => toggleItem(preferredAreaIds, setPreferredAreaIds, a.id)}
                            className={`px-3 py-1.5 rounded-full text-xs border inline-flex items-center gap-1 ${
                              active
                                ? 'bg-[#55B8FF]/20 border-[#55B8FF] text-[#FAF8FF]'
                                : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                            }`}
                          >
                            <MapPin className="w-3 h-3" />
                            {a.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Music Vibes */}
                <div>
                  <label className="block text-xs font-medium text-[#A7A5B5] mb-2">
                    Music you actually stay out for
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {MUSIC_GENRES.map((genre) => {
                      const active = musicPreferences.includes(genre);
                      return (
                        <button
                          key={genre}
                          type="button"
                          onClick={() => toggleItem(musicPreferences, setMusicPreferences, genre)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-[#D7FF64] border-[#D7FF64] text-[#101014]'
                              : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                          }`}
                        >
                          {genre}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Looking for */}
                <div>
                  <label className="block text-xs font-medium text-[#A7A5B5] mb-2">
                    Open to:
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {LOOKING_FOR_OPTIONS.map((opt) => {
                      const active = lookingFor.includes(opt);
                      const labels: Record<string, string> = {
                        INDIVIDUAL_PARTNER: '1-to-1 Partner',
                        JOIN_GROUP: 'Joining a Crew',
                        CREATE_GROUP: 'Building a Crew',
                      };
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleItem(lookingFor, setLookingFor, opt)}
                          className={`p-3 rounded-xl text-xs font-medium border flex items-center justify-between ${
                            active
                              ? 'bg-[#20202B] border-[#9B6BFF] text-[#FAF8FF]'
                              : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                          }`}
                        >
                          <span>{labels[opt]}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[#D7FF64]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Private Age & Gender */}
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Preferred min age"
                    type="number"
                    min={21}
                    max={70}
                    value={preferredAgeMin}
                    onChange={(e) => setPreferredAgeMin(Number(e.target.value))}
                  />
                  <Input
                    label="Preferred max age"
                    type="number"
                    min={21}
                    max={80}
                    value={preferredAgeMax}
                    onChange={(e) => setPreferredAgeMax(Number(e.target.value))}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#A7A5B5] mb-2">
                    Preferred partner gender (leave empty for everyone)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {GENDERS.map((g) => {
                      const active = preferredPartnerGenders.includes(g);
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() =>
                            toggleItem(preferredPartnerGenders, setPreferredPartnerGenders, g)
                          }
                          className={`px-3 py-1.5 rounded-full text-xs border ${
                            active
                              ? 'bg-[#20202B] border-[#FF5E9C] text-[#FAF8FF]'
                              : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                          }`}
                        >
                          {g.replace(/_/g, ' ')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#A7A5B5] mb-2">
                    Preferred social energy (optional)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {SOCIAL_ENERGY_OPTIONS.map((se) => {
                      const active = preferredSocialEnergies.includes(se);
                      return (
                        <button
                          key={se}
                          type="button"
                          onClick={() =>
                            toggleItem(preferredSocialEnergies, setPreferredSocialEnergies, se)
                          }
                          className={`px-3 py-1.5 rounded-full text-xs border ${
                            active
                              ? 'bg-[#20202B] border-[#FF8066] text-[#FAF8FF]'
                              : 'bg-[#101014] border-white/10 text-[#A7A5B5]'
                          }`}
                        >
                          {se}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Footer Buttons */}
          <div className="pt-6 mt-6 border-hairline-t flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              Back
            </Button>

            {step < TOTAL_STEPS ? (
              <Button
                type="button"
                onClick={() => {
                  if (step === 1 && nickname.trim().length < 2) {
                    toast({ kind: 'error', title: 'Pick a nickname (at least 2 characters)' });
                    return;
                  }
                  setStep((s) => Math.min(TOTAL_STEPS, s + 1));
                }}
              >
                Continue
              </Button>
            ) : (
              <Button type="button" loading={submitting} onClick={handleFinish}>
                Start swiping tonight
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

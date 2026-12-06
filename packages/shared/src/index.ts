import { z } from 'zod';

// ============================================================================
// Domain Constants & Enums
// ============================================================================

export const MUSIC_GENRES = [
  'Techno',
  'EDM',
  'Bollywood',
  'Hip-hop',
  'Commercial',
  'House',
  'Punjabi',
  'Indie',
  'Afrobeat',
  'Other',
] as const;

export const NIGHTLIFE_PREFERENCES = [
  'Nightclubs',
  'Lounges',
  'Rooftops',
  'Live music',
  'Music festivals',
  'Social gatherings',
] as const;

export const USER_INTERESTS = [
  'Afterhours',
  'Vinyl Sets',
  'Rooftop Sunsets',
  'Live Gigs',
  'Street Food',
  'Spontaneous Trips',
  'Sneakers & Fit',
  'Film & Indie',
] as const;

export const SOCIAL_ENERGY_OPTIONS = [
  'Extrovert with no battery limit',
  'Introvert with main-character moments',
  'Depends on the people',
  'Quiet initially, chaotic later',
] as const;

export const GENDERS = ['WOMAN', 'MAN', 'NON_BINARY', 'PREFER_NOT_TO_SAY'] as const;
export type Gender = (typeof GENDERS)[number];

export const LOOKING_FOR_OPTIONS = [
  'INDIVIDUAL_PARTNER',
  'JOIN_GROUP',
  'CREATE_GROUP',
] as const;
export type LookingForOption = (typeof LOOKING_FOR_OPTIONS)[number];

export const VENUE_TYPES = [
  'NIGHTCLUB',
  'ROOFTOP_BAR',
  'LOUNGE',
  'LIVE_MUSIC_VENUE',
  'BREWERY',
  'FESTIVAL_GROUND',
] as const;
export type VenueType = (typeof VENUE_TYPES)[number];

export const DEFAULT_MATCH_WEIGHTS = {
  location: 30,
  dateTime: 25,
  music: 20,
  nightlife: 15,
  personality: 10,
} as const;

export type MatchWeights = {
  location: number;
  dateTime: number;
  music: number;
  nightlife: number;
  personality: number;
};

export const MINIMUM_USER_AGE = 21;
export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

// ============================================================================
// Illustrated Character Avatars (24 Distinct Nightlife Characters)
// ============================================================================

export interface ClubbinAvatarDef {
  id: string;
  label: string;
  vibe: string;
  gradientFrom: string;
  gradientTo: string;
  skin: string;
  hairColor: string;
  hairStyle: 'curly' | 'bob' | 'fade' | 'waves' | 'bun' | 'spiky' | 'locs' | 'parted';
  outfitColor: string;
  outfitStyle: 'jacket' | 'hoodie' | 'mesh' | 'turtleneck' | 'bomber' | 'vest';
  accessory: 'shades' | 'headphones' | 'hoops' | 'bucket' | 'chain' | 'none';
  accentColor: string;
}

export const CLUBBIN_AVATARS: readonly ClubbinAvatarDef[] = [
  { id: 'violet-aria', label: 'Aria', vibe: 'Afterhours', gradientFrom: '#9B6BFF', gradientTo: '#FF5E9C', skin: '#E0AC8B', hairColor: '#1E1B2E', hairStyle: 'waves', outfitColor: '#1B1926', outfitStyle: 'jacket', accessory: 'shades', accentColor: '#D7FF64' },
  { id: 'coral-kabir', label: 'Kabir', vibe: 'Selectors', gradientFrom: '#FF8066', gradientTo: '#FF5E9C', skin: '#C68B59', hairColor: '#17141D', hairStyle: 'fade', outfitColor: '#251E35', outfitStyle: 'bomber', accessory: 'headphones', accentColor: '#55B8FF' },
  { id: 'lime-zoya', label: 'Zoya', vibe: 'Basshead', gradientFrom: '#D7FF64', gradientTo: '#55B8FF', skin: '#D49A74', hairColor: '#2E1A47', hairStyle: 'curly', outfitColor: '#161622', outfitStyle: 'mesh', accessory: 'hoops', accentColor: '#FF5E9C' },
  { id: 'blue-dev', label: 'Dev', vibe: 'Vinyl Only', gradientFrom: '#55B8FF', gradientTo: '#9B6BFF', skin: '#B87A50', hairColor: '#1A1822', hairStyle: 'parted', outfitColor: '#1C2233', outfitStyle: 'turtleneck', accessory: 'chain', accentColor: '#D7FF64' },
  { id: 'pink-nisha', label: 'Nisha', vibe: 'Rooftop Soul', gradientFrom: '#FF5E9C', gradientTo: '#FF8066', skin: '#DFA37E', hairColor: '#2A1826', hairStyle: 'bun', outfitColor: '#261828', outfitStyle: 'vest', accessory: 'shades', accentColor: '#FF8066' },
  { id: 'sunset-rohan', label: 'Rohan', vibe: 'Warehouse', gradientFrom: '#FF9E5E', gradientTo: '#9B6BFF', skin: '#9F6442', hairColor: '#141219', hairStyle: 'locs', outfitColor: '#1E1B2A', outfitStyle: 'hoodie', accessory: 'bucket', accentColor: '#D7FF64' },
  { id: 'electric-tara', label: 'Tara', vibe: 'Festival Kid', gradientFrom: '#9B6BFF', gradientTo: '#55B8FF', skin: '#EBC2A4', hairColor: '#FF5E9C', hairStyle: 'bob', outfitColor: '#171B2B', outfitStyle: 'jacket', accessory: 'headphones', accentColor: '#D7FF64' },
  { id: 'coral-ishaan', label: 'Ishaan', vibe: 'Late Crew', gradientFrom: '#FF8066', gradientTo: '#D7FF64', skin: '#C98A63', hairColor: '#1E1B24', hairStyle: 'spiky', outfitColor: '#1F1B2C', outfitStyle: 'bomber', accessory: 'none', accentColor: '#55B8FF' },
  { id: 'lavender-sana', label: 'Sana', vibe: 'Indie Nights', gradientFrom: '#B794FF', gradientTo: '#FF8066', skin: '#D89E7C', hairColor: '#1B1624', hairStyle: 'waves', outfitColor: '#231D30', outfitStyle: 'turtleneck', accessory: 'hoops', accentColor: '#D7FF64' },
  { id: 'aqua-arjun', label: 'Arjun', vibe: 'Tech House', gradientFrom: '#55B8FF', gradientTo: '#D7FF64', skin: '#B17652', hairColor: '#181820', hairStyle: 'curly', outfitColor: '#17202D', outfitStyle: 'hoodie', accessory: 'shades', accentColor: '#FF5E9C' },
  { id: 'magenta-mira', label: 'Mira', vibe: 'Disco Floor', gradientFrom: '#FF5E9C', gradientTo: '#9B6BFF', skin: '#E5B293', hairColor: '#1E1529', hairStyle: 'bob', outfitColor: '#25172E', outfitStyle: 'vest', accessory: 'hoops', accentColor: '#55B8FF' },
  { id: 'tangerine-veer', label: 'Veer', vibe: 'Sundowner', gradientFrom: '#FF7A59', gradientTo: '#FFB36B', skin: '#A66B47', hairColor: '#17141C', hairStyle: 'fade', outfitColor: '#1D1D2B', outfitStyle: 'jacket', accessory: 'shades', accentColor: '#D7FF64' },
  { id: 'indigo-kiara', label: 'Kiara', vibe: 'Main Stage', gradientFrom: '#6E7BFF', gradientTo: '#FF5E9C', skin: '#D1936D', hairColor: '#1B1926', hairStyle: 'bun', outfitColor: '#1A1C2E', outfitStyle: 'mesh', accessory: 'chain', accentColor: '#D7FF64' },
  { id: 'citrus-neel', label: 'Neel', vibe: 'Lo-Fi Lounge', gradientFrom: '#D7FF64', gradientTo: '#9B6BFF', skin: '#C5865E', hairColor: '#1B1722', hairStyle: 'parted', outfitColor: '#1D1A2B', outfitStyle: 'turtleneck', accessory: 'headphones', accentColor: '#FF8066' },
  { id: 'rose-ananya', label: 'Ananya', vibe: 'Afro Beats', gradientFrom: '#FF5E9C', gradientTo: '#55B8FF', skin: '#99603E', hairColor: '#131118', hairStyle: 'locs', outfitColor: '#211829', outfitStyle: 'bomber', accessory: 'hoops', accentColor: '#D7FF64' },
  { id: 'sky-rehan', label: 'Rehan', vibe: 'Hip-hop Cypher', gradientFrom: '#55B8FF', gradientTo: '#FF8066', skin: '#DCA280', hairColor: '#1C1924', hairStyle: 'spiky', outfitColor: '#18212C', outfitStyle: 'hoodie', accessory: 'bucket', accentColor: '#9B6BFF' },
  { id: 'orchid-diya', label: 'Diya', vibe: 'Midnight Walk', gradientFrom: '#9B6BFF', gradientTo: '#FF8066', skin: '#C2825B', hairColor: '#1A1423', hairStyle: 'curly', outfitColor: '#20192B', outfitStyle: 'jacket', accessory: 'none', accentColor: '#D7FF64' },
  { id: 'peach-siddharth', label: 'Sid', vibe: 'Crate Digger', gradientFrom: '#FF8066', gradientTo: '#55B8FF', skin: '#E4B190', hairColor: '#231D2D', hairStyle: 'parted', outfitColor: '#1F1B29', outfitStyle: 'vest', accessory: 'headphones', accentColor: '#D7FF64' },
  { id: 'neon-kavya', label: 'Kavya', vibe: 'Laser Room', gradientFrom: '#D7FF64', gradientTo: '#FF5E9C', skin: '#B77954', hairColor: '#16141F', hairStyle: 'waves', outfitColor: '#191C28', outfitStyle: 'mesh', accessory: 'shades', accentColor: '#55B8FF' },
  { id: 'cobalt-ayaan', label: 'Ayaan', vibe: 'Open Deck', gradientFrom: '#4D9FFF', gradientTo: '#9B6BFF', skin: '#955B3B', hairColor: '#131117', hairStyle: 'fade', outfitColor: '#1A1F2E', outfitStyle: 'bomber', accessory: 'chain', accentColor: '#FF8066' },
  { id: 'berry-rhea', label: 'Rhea', vibe: 'Synth Pop', gradientFrom: '#FF5E9C', gradientTo: '#D7FF64', skin: '#E7B99B', hairColor: '#55B8FF', hairStyle: 'bob', outfitColor: '#1F182C', outfitStyle: 'hoodie', accessory: 'none', accentColor: '#D7FF64' },
  { id: 'amber-nikhil', label: 'Nikhil', vibe: 'Sub Bass', gradientFrom: '#FF9A52', gradientTo: '#FF5E9C', skin: '#C88B65', hairColor: '#191622', hairStyle: 'curly', outfitColor: '#221C29', outfitStyle: 'jacket', accessory: 'bucket', accentColor: '#55B8FF' },
  { id: 'lilac-mehak', label: 'Mehak', vibe: 'All Night', gradientFrom: '#A982FF', gradientTo: '#55B8FF', skin: '#D59B76', hairColor: '#1E1729', hairStyle: 'bun', outfitColor: '#1D1B2D', outfitStyle: 'turtleneck', accessory: 'shades', accentColor: '#FF5E9C' },
  { id: 'mint-zaid', label: 'Zaid', vibe: 'First Drop', gradientFrom: '#66F0C8', gradientTo: '#9B6BFF', skin: '#AE724E', hairColor: '#15131B', hairStyle: 'spiky', outfitColor: '#171E2A', outfitStyle: 'vest', accessory: 'headphones', accentColor: '#D7FF64' },
] as const;

export const AVATAR_IDS = CLUBBIN_AVATARS.map((a) => a.id);

export function getRandomAvatarId(): string {
  const idx = Math.floor(Math.random() * CLUBBIN_AVATARS.length);
  return CLUBBIN_AVATARS[idx].id;
}

export function getAvatarDef(avatarId?: string | null): ClubbinAvatarDef {
  return CLUBBIN_AVATARS.find((a) => a.id === avatarId) ?? CLUBBIN_AVATARS[0];
}

// ============================================================================
// Personality & Icebreaker Questions
// ============================================================================

export interface PersonalityQuestionDef {
  id: string;
  prompt: string;
  type: 'choice' | 'text';
  options?: readonly string[];
  placeholder?: string;
}

export const PERSONALITY_QUESTIONS: readonly PersonalityQuestionDef[] = [
  {
    id: 'party_entrance',
    prompt: "You're entering a party where you barely know anyone. What happens next?",
    type: 'choice',
    options: [
      "I'm making friends within 10 minutes.",
      "I'll find my people and stay with them.",
      "I'm observing everything before joining in.",
      'Depends on the music and the crowd.',
    ],
  },
  {
    id: 'friends_describe',
    prompt: 'Your friends would describe you as:',
    type: 'choice',
    options: [
      'The one who makes every plan happen.',
      'The spontaneous one.',
      'The calm one who goes with the flow.',
      'The one who disappears and comes back with a new group.',
      'The one who makes everyone laugh.',
    ],
  },
  {
    id: 'ideal_weekend',
    prompt: "What's your ideal weekend?",
    type: 'choice',
    options: [
      'An unexpected road trip.',
      'A night out that turns into a story.',
      'Exploring a new café or place.',
      'Staying in with movies and food.',
      'Whatever my friends decide.',
    ],
  },
  {
    id: 'social_energy',
    prompt: 'Pick your social energy:',
    type: 'choice',
    options: SOCIAL_ENERGY_OPTIONS,
  },
  {
    id: 'green_flag',
    prompt: "What's your biggest green flag in a person?",
    type: 'choice',
    options: [
      'Good humour.',
      'Reliability.',
      'Spontaneity.',
      'Being genuinely kind.',
      'Matching energy.',
    ],
  },
  {
    id: 'group_role',
    prompt: 'Choose your personality in a group:',
    type: 'choice',
    options: [
      'The planner.',
      'The entertainer.',
      'The listener.',
      'The adventurous one.',
      'The unexpected wildcard.',
    ],
  },
  {
    id: 'talk_for_hours',
    prompt: "What's one thing you could talk about for hours?",
    type: 'text',
    placeholder: 'e.g. Underground techno sets, late-night street food, indie films...',
  },
] as const;

export const personalityAnswerSchema = z.object({
  questionId: z.string().min(1).max(60),
  prompt: z.string().min(1).max(200),
  answer: z.string().trim().min(1).max(200),
});

export type PersonalityAnswer = z.infer<typeof personalityAnswerSchema>;

// ============================================================================
// Helper Validators
// ============================================================================

export function calculateAge(dob: Date | string): number {
  const birth = typeof dob === 'string' ? new Date(dob) : dob;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export const dobSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Please enter a valid date of birth')
  .refine((val) => {
    const age = calculateAge(val);
    return age >= MINIMUM_USER_AGE && age <= 90;
  }, `You must be at least ${MINIMUM_USER_AGE} years old to join CLUBBIN`);

// ============================================================================
// Auth Schemas
// ============================================================================

export const registerSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address').toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(100, 'Password is too long')
      .regex(/[A-Z]/, 'Password must include an uppercase letter')
      .regex(/[a-z]/, 'Password must include a lowercase letter')
      .regex(/[0-9]/, 'Password must include a number'),
    confirmPassword: z.string(),
    dateOfBirth: dobSchema,
    acceptedTerms: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the Terms of Service and Privacy Policy' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, 'Invalid reset token'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

// ============================================================================
// Onboarding & Profile Schemas (No personal photo uploads, No spending/budget)
// ============================================================================

export const onboardingSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(2, 'Nickname must be at least 2 characters')
    .max(32, 'Nickname cannot exceed 32 characters'),
  dateOfBirth: dobSchema.optional(),
  gender: z.enum(GENDERS),
  showGenderOnProfile: z.boolean().default(true),
  bio: z.string().trim().max(240, 'Bio cannot exceed 240 characters').optional().default(''),
  avatarId: z
    .string()
    .refine((id) => AVATAR_IDS.includes(id), 'Choose an illustrated Clubbin avatar')
    .optional(),
  cityId: z.string().uuid('Select a valid city'),
  preferredAreaIds: z.array(z.string().uuid()).min(1, 'Select at least one area').max(8),
  approximateLat: z.number().min(-90).max(90).optional().nullable(),
  approximateLng: z.number().min(-180).max(180).optional().nullable(),
  musicPreferences: z.array(z.string()).min(1, 'Select at least one music vibe').max(10),
  nightlifePreferences: z.array(z.string()).optional().default(['Nightclubs', 'Rooftops']),
  interests: z.array(z.string()).max(8).optional().default([]),
  socialEnergy: z.string().trim().max(120).optional().nullable(),
  personalityAnswers: z.array(personalityAnswerSchema).max(10).optional().default([]),
  lookingFor: z
    .array(z.enum(LOOKING_FOR_OPTIONS))
    .min(1, 'Select at least one matching preference'),
  preferredAgeMin: z.number().int().min(MINIMUM_USER_AGE).max(70).default(21),
  preferredAgeMax: z.number().int().min(MINIMUM_USER_AGE).max(80).default(32),
  preferredPartnerGenders: z.array(z.enum(GENDERS)).default([]),
  preferredSocialEnergies: z.array(z.string()).default([]),
  isDiscoverable: z.boolean().default(true),
});

export const updateProfileSchema = onboardingSchema.partial();

export const privacySettingsSchema = z.object({
  isDiscoverable: z.boolean().optional(),
  showGenderOnProfile: z.boolean().optional(),
  showAgeOnProfile: z.boolean().optional(),
  allowLocationProximity: z.boolean().optional(),
  trustedContactName: z.string().trim().max(80).optional().nullable(),
  trustedContactPhone: z.string().trim().max(20).optional().nullable(),
  notifyOnMatch: z.boolean().optional(),
  notifyOnLike: z.boolean().optional(),
  notifyOnMessage: z.boolean().optional(),
  notifyOnGroup: z.boolean().optional(),
  notifyOnPlan: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
});

// ============================================================================
// Plans & Groups Schemas (Zero budget/spending fields)
// ============================================================================

export const createPlanSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters').max(80),
  cityId: z.string().uuid('Select a city'),
  areaId: z.string().uuid('Select an area').optional().nullable(),
  venueId: z.string().uuid().optional().nullable(),
  customVenueName: z.string().trim().max(100).optional().nullable(),
  planDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format').optional().nullable(),
  planType: z.enum(['INDIVIDUAL', 'GROUP']),
  musicGenres: z.array(z.string()).min(1, 'Pick at least one music genre'),
  desiredParticipants: z.number().int().min(1).max(20).default(2),
  preferredAgeMin: z.number().int().min(MINIMUM_USER_AGE).max(70).default(21),
  preferredAgeMax: z.number().int().min(MINIMUM_USER_AGE).max(80).default(35),
  preferredGenders: z.array(z.enum(GENDERS)).default([]),
  entryNotes: z.string().trim().max(300).optional().default(''),
  description: z.string().trim().min(6, 'Add a brief note for your plan').max(600),
});

export const createGroupSchema = z.object({
  name: z.string().trim().min(3, 'Group name must be at least 3 characters').max(60),
  description: z.string().trim().min(8, 'Describe the vibe and plan').max(500),
  cityId: z.string().uuid('Select a city'),
  areaId: z.string().uuid('Select an area').optional().nullable(),
  venueId: z.string().uuid().optional().nullable(),
  targetDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid target date'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format').optional().default('22:00'),
  preferredMusic: z.array(z.string()).min(1, 'Select at least one music style'),
  desiredSize: z.number().int().min(2).max(20),
  availableSpots: z.number().int().min(1).max(19).optional(),
  requiresApproval: z.boolean().optional().default(true),
  memberRequirements: z.string().trim().max(300).optional().default(''),
});

// ============================================================================
// Discovery, Safety, Venue & Admin Schemas
// ============================================================================

export const discoveryQuerySchema = z.object({
  cityId: z.string().uuid().optional(),
  areaId: z.string().uuid().optional(),
  date: z.string().optional(),
  timeWindow: z.enum(['ANY', 'EARLY', 'PEAK', 'LATE']).optional().default('ANY'),
  venueId: z.string().uuid().optional(),
  music: z.string().optional(),
  ageMin: z.coerce.number().int().min(MINIMUM_USER_AGE).max(80).optional(),
  ageMax: z.coerce.number().int().min(MINIMUM_USER_AGE).max(80).optional(),
  mode: z.enum(['ALL', 'INDIVIDUAL', 'GROUP']).optional().default('ALL'),
  partnerGender: z.enum(GENDERS).optional(),
  socialEnergy: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(20),
});

export const createReportSchema = z.object({
  targetType: z.enum(['USER', 'MESSAGE', 'GROUP', 'PLAN']),
  targetUserId: z.string().uuid().optional().nullable(),
  targetMessageId: z.string().uuid().optional().nullable(),
  targetGroupId: z.string().uuid().optional().nullable(),
  targetPlanId: z.string().uuid().optional().nullable(),
  reason: z.enum([
    'HARASSMENT',
    'FAKE_PROFILE',
    'SPAM_OR_SCAM',
    'INAPPROPRIATE_CONTENT',
    'SAFETY_CONCERN',
    'UNDERAGE_SUSPECTED',
    'OTHER',
  ]),
  details: z.string().trim().min(5, 'Please provide brief details').max(1000),
});

export const createVenueSchema = z.object({
  name: z.string().trim().min(2).max(100),
  cityId: z.string().uuid(),
  areaId: z.string().uuid(),
  address: z.string().trim().min(5).max(250),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  description: z.string().trim().min(10).max(1200),
  coverImageUrl: z.string().url().optional().nullable(),
  musicCategories: z.array(z.string()).min(1),
  venueType: z.enum(VENUE_TYPES),
  websiteUrl: z.string().url().optional().nullable().or(z.literal('')),
  operatingHours: z.string().trim().max(150),
  entryInfo: z.string().trim().max(400),
  officialGuestlistUrl: z.string().url().optional().nullable().or(z.literal('')),
  verificationStatus: z.enum(['VERIFIED', 'USER_SUBMITTED', 'UNVERIFIED']).default('UNVERIFIED'),
});

export const createMessageSchema = z.object({
  content: z.string().trim().min(1, 'Message cannot be empty').max(2000, 'Message is too long'),
});

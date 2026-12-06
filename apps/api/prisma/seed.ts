import 'dotenv/config';
import {
  DEFAULT_MATCH_WEIGHTS,
  MUSIC_GENRES,
  NIGHTLIFE_PREFERENCES,
  USER_INTERESTS,
} from '@clubbin/shared';
import { PrismaClient, VenueType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const CITIES = [
  {
    name: 'Pune',
    slug: 'pune',
    state: 'Maharashtra',
    latitude: 18.5204,
    longitude: 73.8567,
    sortOrder: 1,
    areas: [
      { name: 'Koregaon Park', latitude: 18.5362, longitude: 73.894, isTrending: true },
      { name: 'Baner', latitude: 18.559, longitude: 73.7868, isTrending: true },
      { name: 'Kalyani Nagar', latitude: 18.5463, longitude: 73.9033, isTrending: true },
      { name: 'Viman Nagar', latitude: 18.5679, longitude: 73.9143, isTrending: false },
      { name: 'FC Road', latitude: 18.5236, longitude: 73.8412, isTrending: false },
    ],
  },
  {
    name: 'Mumbai',
    slug: 'mumbai',
    state: 'Maharashtra',
    latitude: 19.076,
    longitude: 72.8777,
    sortOrder: 2,
    areas: [
      { name: 'Bandra West', latitude: 19.0596, longitude: 72.8295, isTrending: true },
      { name: 'Lower Parel', latitude: 18.9982, longitude: 72.8301, isTrending: true },
      { name: 'Juhu', latitude: 19.1075, longitude: 72.8263, isTrending: false },
      { name: 'Colaba', latitude: 18.9067, longitude: 72.8147, isTrending: false },
    ],
  },
  {
    name: 'Delhi',
    slug: 'delhi',
    state: 'Delhi NCR',
    latitude: 28.6139,
    longitude: 77.209,
    sortOrder: 3,
    areas: [
      { name: 'Hauz Khas', latitude: 28.5494, longitude: 77.2001, isTrending: true },
      { name: 'Chanakyapuri', latitude: 28.5973, longitude: 77.1895, isTrending: true },
      { name: 'Connaught Place', latitude: 28.6315, longitude: 77.2167, isTrending: false },
      { name: 'Saket', latitude: 28.5246, longitude: 77.2066, isTrending: false },
    ],
  },
  {
    name: 'Gurgaon',
    slug: 'gurgaon',
    state: 'Haryana',
    latitude: 28.4595,
    longitude: 77.0266,
    sortOrder: 4,
    areas: [
      { name: 'CyberHub', latitude: 28.495, longitude: 77.0895, isTrending: true },
      { name: 'Sector 29', latitude: 28.4685, longitude: 77.0631, isTrending: true },
      { name: 'Golf Course Road', latitude: 28.4426, longitude: 77.0998, isTrending: false },
    ],
  },
  {
    name: 'Bangalore',
    slug: 'bangalore',
    state: 'Karnataka',
    latitude: 12.9716,
    longitude: 77.5946,
    sortOrder: 5,
    areas: [
      { name: 'Indiranagar', latitude: 12.9784, longitude: 77.6408, isTrending: true },
      { name: 'Koramangala', latitude: 12.9352, longitude: 77.6245, isTrending: true },
      { name: 'MG Road', latitude: 12.9756, longitude: 77.6066, isTrending: false },
      { name: 'Lavelle Road', latitude: 12.9719, longitude: 77.5979, isTrending: false },
    ],
  },
];

// Authentic venue photography ONLY (users always use illustrated avatars, never photos)
const VENUE_PHOTOS = {
  club1: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1400&q=80',
  dj1: 'https://images.unsplash.com/photo-1571266028243-e4733b0f0bb0?auto=format&fit=crop&w=1400&q=80',
  rooftop1: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1400&q=80',
  crowd1: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1400&q=80',
  lounge1: 'https://images.unsplash.com/photo-1566417713940-fe7c737a9ef2?auto=format&fit=crop&w=1400&q=80',
  neon1: 'https://images.unsplash.com/photo-1545128485-c400e7702796?auto=format&fit=crop&w=1400&q=80',
};

async function main() {
  console.log('Seeding CLUBBIN PostgreSQL database...');

  await prisma.systemConfig.upsert({
    where: { key: 'matchmaking_weights' },
    create: { key: 'matchmaking_weights', value: DEFAULT_MATCH_WEIGHTS },
    update: { value: DEFAULT_MATCH_WEIGHTS },
  });

  for (const name of MUSIC_GENRES) {
    await prisma.musicGenre.upsert({
      where: { slug: slugify(name) },
      create: { name, slug: slugify(name) },
      update: {},
    });
  }

  for (const name of USER_INTERESTS) {
    await prisma.interest.upsert({
      where: { slug: slugify(name) },
      create: { name, slug: slugify(name) },
      update: {},
    });
  }

  const cityMap = new Map<string, string>();
  const areaMap = new Map<string, string>();

  for (const cityData of CITIES) {
    const city = await prisma.city.upsert({
      where: { slug: cityData.slug },
      create: {
        name: cityData.name,
        slug: cityData.slug,
        state: cityData.state,
        latitude: cityData.latitude,
        longitude: cityData.longitude,
        sortOrder: cityData.sortOrder,
      },
      update: {},
    });
    cityMap.set(cityData.slug, city.id);

    for (const areaData of cityData.areas) {
      const areaSlug = slugify(areaData.name);
      const area = await prisma.area.upsert({
        where: { cityId_slug: { cityId: city.id, slug: areaSlug } },
        create: {
          cityId: city.id,
          name: areaData.name,
          slug: areaSlug,
          latitude: areaData.latitude,
          longitude: areaData.longitude,
          isTrending: areaData.isTrending,
        },
        update: {},
      });
      areaMap.set(`${cityData.slug}:${areaSlug}`, area.id);
    }
  }

  const demoVenues = [
    {
      name: 'Koregaon Sound Room (Demo Listing)',
      slug: 'koregaon-sound-room-demo',
      citySlug: 'pune',
      areaSlug: 'koregaon-park',
      address: 'Lane 7, Koregaon Park, Pune 411001',
      latitude: 18.537,
      longitude: 73.896,
      description:
        'Demo listing representing an underground house and melodic techno room in Koregaon Park with stripped-back lighting and late weekend sets.',
      coverImageUrl: VENUE_PHOTOS.dj1,
      musicCategories: ['Techno', 'House', 'Electronic'],
      venueType: 'NIGHTCLUB' as VenueType,
      operatingHours: 'Wed–Sun · 8:30 PM – 1:30 AM',
      entryInfo:
        'Entry policies, cover charges, and age checks are managed solely by the venue door staff.',
      verificationStatus: 'UNVERIFIED' as const,
      guestlistAvailable: true,
      registrationDeadline: 'Before 9:30 PM on event night',
      featuredPromo: {
        title: 'Late House Showcase (Demo Placement)',
        tagline: 'Underground selectors & early couple/group guest-list window before 9:30 PM.',
        isFeatured: true,
        isSponsored: true,
      },
    },
    {
      name: 'Highline Terrace KP (Demo Listing)',
      slug: 'highline-terrace-kp-demo',
      citySlug: 'pune',
      areaSlug: 'kalyani-nagar',
      address: 'East Avenue, Kalyani Nagar, Pune 411006',
      latitude: 18.548,
      longitude: 73.905,
      description:
        'Demo listing for an open-air rooftop bar and sundowner deck hosting commercial, hip-hop, and weekend Bollywood nights.',
      coverImageUrl: VENUE_PHOTOS.rooftop1,
      musicCategories: ['Hip-hop', 'Commercial', 'Bollywood'],
      venueType: 'ROOFTOP_BAR' as VenueType,
      operatingHours: 'Tue–Sun · 6:00 PM – 1:30 AM',
      entryInfo:
        'Demo entry note: Cover or guest-list rules depend entirely on the evening event and venue policy.',
      verificationStatus: 'USER_SUBMITTED' as const,
      guestlistAvailable: false,
      registrationDeadline: null,
      featuredPromo: null,
    },
    {
      name: 'Baner Concrete Deck (Demo Listing)',
      slug: 'baner-concrete-deck-demo',
      citySlug: 'pune',
      areaSlug: 'baner',
      address: 'High Street, Baner, Pune 411045',
      latitude: 18.561,
      longitude: 73.788,
      description:
        'Demo listing for a high-energy warehouse-style lounge featuring EDM, Afro-house, and live percussion sets.',
      coverImageUrl: VENUE_PHOTOS.crowd1,
      musicCategories: ['EDM', 'Afrobeat', 'House'],
      venueType: 'LOUNGE' as VenueType,
      operatingHours: 'Thu–Sun · 7:30 PM – 1:30 AM',
      entryInfo: 'Venue controls stag, couple, and group cover policies at the door.',
      verificationStatus: 'UNVERIFIED' as const,
      guestlistAvailable: true,
      registrationDeadline: 'Before 9:00 PM',
      featuredPromo: {
        title: 'Saturday Afro & House Deck (Demo Placement)',
        tagline: 'Open rooftop floor with sunset warmups into club sets.',
        isFeatured: true,
        isSponsored: false,
      },
    },
    {
      name: 'Lower Parel Subterranean (Demo Listing)',
      slug: 'lower-parel-subterranean-demo',
      citySlug: 'mumbai',
      areaSlug: 'lower-parel',
      address: 'Senapati Bapat Marg, Lower Parel, Mumbai 400013',
      latitude: 18.999,
      longitude: 72.831,
      description:
        'Demo listing for a late-night Mumbai club space curated around deep techno, indie electronica, and touring selectors.',
      coverImageUrl: VENUE_PHOTOS.neon1,
      musicCategories: ['Techno', 'Indie', 'House'],
      venueType: 'NIGHTCLUB' as VenueType,
      operatingHours: 'Wed–Sun · 9:30 PM – 3:00 AM',
      entryInfo: 'Venue discretion applies. Physical valid photo ID required at entry.',
      verificationStatus: 'UNVERIFIED' as const,
      guestlistAvailable: false,
      registrationDeadline: null,
      featuredPromo: null,
    },
    {
      name: 'Bandra Vinyl Bar (Demo Listing)',
      slug: 'bandra-vinyl-bar-demo',
      citySlug: 'mumbai',
      areaSlug: 'bandra-west',
      address: '14th Road, Bandra West, Mumbai 400050',
      latitude: 19.062,
      longitude: 72.831,
      description:
        'Demo listing for an intimate listening lounge and cocktail room spinning hip-hop, R&B, and warm house.',
      coverImageUrl: VENUE_PHOTOS.lounge1,
      musicCategories: ['Hip-hop', 'Afrobeat', 'House'],
      venueType: 'LOUNGE' as VenueType,
      operatingHours: 'Daily · 7:00 PM – 1:30 AM',
      entryInfo: 'Table reservations or door entry managed directly by the venue.',
      verificationStatus: 'USER_SUBMITTED' as const,
      guestlistAvailable: false,
      registrationDeadline: null,
      featuredPromo: null,
    },
    {
      name: 'Indiranagar 100ft Room (Demo Listing)',
      slug: 'indiranagar-100ft-room-demo',
      citySlug: 'bangalore',
      areaSlug: 'indiranagar',
      address: '100 Feet Road, Indiranagar, Bengaluru 560038',
      latitude: 12.978,
      longitude: 77.641,
      description:
        'Demo listing for a rooftop brewery & late-night dance floor blending craft pours with indie, techno, and commercial sets.',
      coverImageUrl: VENUE_PHOTOS.club1,
      musicCategories: ['Indie', 'Techno', 'Commercial'],
      venueType: 'BREWERY' as VenueType,
      operatingHours: 'Daily · 5:00 PM – 1:00 AM',
      entryInfo: 'Karnataka 21+ age requirement and venue dress code apply.',
      verificationStatus: 'UNVERIFIED' as const,
      guestlistAvailable: false,
      registrationDeadline: null,
      featuredPromo: null,
    },
    {
      name: 'Hauz Khas Courtyard (Demo Listing)',
      slug: 'hauz-khas-courtyard-demo',
      citySlug: 'delhi',
      areaSlug: 'hauz-khas',
      address: 'Hauz Khas Village, New Delhi 110016',
      latitude: 28.552,
      longitude: 77.194,
      description:
        'Demo listing for a multi-level terrace and club space hosting Punjabi, Bollywood, and commercial nights.',
      coverImageUrl: VENUE_PHOTOS.rooftop1,
      musicCategories: ['Punjabi', 'Bollywood', 'Commercial'],
      venueType: 'NIGHTCLUB' as VenueType,
      operatingHours: 'Wed–Sun · 8:00 PM – 1:00 AM',
      entryInfo: 'Delhi legal drinking age 25+ applies. Venue controls guest-list & cover.',
      verificationStatus: 'UNVERIFIED' as const,
      guestlistAvailable: false,
      registrationDeadline: null,
      featuredPromo: null,
    },
    {
      name: 'CyberHub Midnight Loft (Demo Listing)',
      slug: 'cyberhub-midnight-loft-demo',
      citySlug: 'gurgaon',
      areaSlug: 'cyberhub',
      address: 'DLF CyberHub, Phase 2, Gurugram 122002',
      latitude: 28.495,
      longitude: 77.089,
      description:
        'Demo listing for a sleek Gurgaon high-energy lounge with commercial, hip-hop, and weekend EDM lineups.',
      coverImageUrl: VENUE_PHOTOS.dj1,
      musicCategories: ['EDM', 'Hip-hop', 'Commercial'],
      venueType: 'NIGHTCLUB' as VenueType,
      operatingHours: 'Daily · 6:30 PM – 2:00 AM',
      entryInfo: 'Haryana 21+/25+ venue policy depending on spirits served; door discretion applies.',
      verificationStatus: 'UNVERIFIED' as const,
      guestlistAvailable: false,
      registrationDeadline: null,
      featuredPromo: null,
    },
  ];

  const venueIds: string[] = [];
  for (const v of demoVenues) {
    const cityId = cityMap.get(v.citySlug)!;
    const areaId = areaMap.get(`${v.citySlug}:${v.areaSlug}`)!;
    const venue = await prisma.venue.upsert({
      where: { slug: v.slug },
      create: {
        name: v.name,
        slug: v.slug,
        cityId,
        areaId,
        address: v.address,
        latitude: v.latitude,
        longitude: v.longitude,
        description: v.description,
        coverImageUrl: v.coverImageUrl,
        musicCategories: v.musicCategories,
        venueType: v.venueType,
        operatingHours: v.operatingHours,
        entryInfo: v.entryInfo,
        verificationStatus: v.verificationStatus,
        isDemo: true,
        entryPolicy: {
          create: {
            minimumAge: v.citySlug === 'delhi' ? 25 : 21,
            guestlistAvailable: v.guestlistAvailable,
            registrationDeadline: v.registrationDeadline,
            requiresConfirmation: true,
            sourceStatus: v.verificationStatus,
          },
        },
      },
      update: {},
    });
    venueIds.push(venue.id);

    if (v.featuredPromo) {
      const existingPromo = await prisma.promotion.findFirst({ where: { venueId: venue.id } });
      if (!existingPromo) {
        await prisma.promotion.create({
          data: {
            venueId: venue.id,
            title: v.featuredPromo.title,
            tagline: v.featuredPromo.tagline,
            isFeatured: v.featuredPromo.isFeatured,
            isSponsored: v.featuredPromo.isSponsored,
            status: 'ACTIVE',
            startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
            endsAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
          },
        });
      }
    }
  }

  const passwordHash = await bcrypt.hash('Clubbin@123', 10);
  const adminHash = await bcrypt.hash('Admin@1234', 10);

  const puneId = cityMap.get('pune')!;

  await prisma.user.upsert({
    where: { email: 'admin@clubbin.in' },
    create: {
      email: 'admin@clubbin.in',
      passwordHash: adminHash,
      role: 'ADMIN',
      emailVerified: true,
      onboardingCompleted: true,
      dateOfBirth: new Date('1996-05-14'),
      acceptedTermsAt: new Date(),
      isDemo: true,
      profile: {
        create: {
          nickname: 'Clubbin Ops',
          gender: 'PREFER_NOT_TO_SAY',
          showGenderOnProfile: false,
          avatarId: 'blue-dev',
          bio: 'Platform moderation and operations team.',
          cityId: puneId,
          isDiscoverable: false,
        },
      },
      preferences: {
        create: {
          nightlifeStyles: ['Nightclubs'],
          lookingFor: ['INDIVIDUAL_PARTNER'],
        },
      },
    },
    update: {},
  });

  const demoProfiles = [
    {
      email: 'aarav.demo@clubbin.in',
      nickname: 'Aarav',
      avatarId: 'coral-kabir',
      gender: 'MAN' as const,
      dob: '2001-08-21',
      citySlug: 'pune',
      areaSlug: 'koregaon-park',
      socialEnergy: 'Quiet initially, chaotic later',
      bio: 'Quiet until the bass hits. Always down for melodic techno sets or spontaneous rooftop plans.',
      personalityAnswers: [
        {
          questionId: 'friends_describe',
          prompt: 'Your friends would describe you as:',
          answer: 'The one who makes every plan happen.',
        },
        {
          questionId: 'green_flag',
          prompt: "What's your biggest green flag in a person?",
          answer: 'Matching energy.',
        },
        {
          questionId: 'talk_for_hours',
          prompt: "What's one thing you could talk about for hours?",
          answer: 'Underground electronic sets & late-night street food runs.',
        },
      ],
      music: ['Techno', 'House', 'Indie'],
      nightlife: ['Nightclubs', 'Rooftops'],
      interests: ['Afterhours', 'Vinyl Sets', 'Spontaneous Trips'],
      lookingFor: ['INDIVIDUAL_PARTNER', 'JOIN_GROUP'] as ('INDIVIDUAL_PARTNER' | 'JOIN_GROUP')[],
      planTitle: 'KP Melodic Techno Night (Demo)',
      venueIndex: 0,
    },
    {
      email: 'meera.demo@clubbin.in',
      nickname: 'Meera',
      avatarId: 'violet-aria',
      gender: 'WOMAN' as const,
      dob: '2002-02-11',
      citySlug: 'pune',
      areaSlug: 'kalyani-nagar',
      socialEnergy: 'Extrovert with no battery limit',
      bio: 'Architect by day. Never turns down an Afro-house terrace or a well-curated Friday crew.',
      personalityAnswers: [
        {
          questionId: 'party_entrance',
          prompt: "You're entering a party where you barely know anyone. What happens next?",
          answer: "I'm making friends within 10 minutes.",
        },
        {
          questionId: 'ideal_weekend',
          prompt: "What's your ideal weekend?",
          answer: 'A night out that turns into a story.',
        },
      ],
      music: ['House', 'Afrobeat', 'Techno'],
      nightlife: ['Rooftops', 'Nightclubs', 'Live music'],
      interests: ['Rooftop Sunsets', 'Live Gigs', 'Sneakers & Fit'],
      lookingFor: ['INDIVIDUAL_PARTNER', 'CREATE_GROUP'] as ('INDIVIDUAL_PARTNER' | 'CREATE_GROUP')[],
      planTitle: 'Kalyani Nagar Sundowner into Club Night (Demo)',
      venueIndex: 1,
    },
    {
      email: 'kabir.demo@clubbin.in',
      nickname: 'Kabir',
      avatarId: 'aqua-arjun',
      gender: 'MAN' as const,
      dob: '2000-11-04',
      citySlug: 'pune',
      areaSlug: 'baner',
      socialEnergy: 'Depends on the people',
      bio: 'New to Pune from Bangalore. Looking for easygoing people for hip-hop & commercial nights.',
      personalityAnswers: [
        {
          questionId: 'group_role',
          prompt: 'Choose your personality in a group:',
          answer: 'The entertainer.',
        },
        {
          questionId: 'green_flag',
          prompt: "What's your biggest green flag in a person?",
          answer: 'Good humour.',
        },
      ],
      music: ['Hip-hop', 'Commercial', 'EDM'],
      nightlife: ['Nightclubs', 'Lounges'],
      interests: ['Street Food', 'Spontaneous Trips', 'Sneakers & Fit'],
      lookingFor: ['JOIN_GROUP', 'INDIVIDUAL_PARTNER'] as ('JOIN_GROUP' | 'INDIVIDUAL_PARTNER')[],
      planTitle: 'Baner High Street Weekend Night (Demo)',
      venueIndex: 2,
    },
    {
      email: 'tara.demo@clubbin.in',
      nickname: 'Tara',
      avatarId: 'electric-tara',
      gender: 'WOMAN' as const,
      dob: '2003-04-18',
      citySlug: 'pune',
      areaSlug: 'koregaon-park',
      socialEnergy: 'Introvert with main-character moments',
      bio: 'Festival regular & electronic music nerd. Down for curated groups and good floor energy.',
      personalityAnswers: [
        {
          questionId: 'party_entrance',
          prompt: "You're entering a party where you barely know anyone. What happens next?",
          answer: 'Depends on the music and the crowd.',
        },
        {
          questionId: 'talk_for_hours',
          prompt: "What's one thing you could talk about for hours?",
          answer: 'Live festival sets and indie cinema.',
        },
      ],
      music: ['Techno', 'EDM', 'House'],
      nightlife: ['Nightclubs', 'Music festivals'],
      interests: ['Afterhours', 'Live Gigs', 'Film & Indie'],
      lookingFor: ['INDIVIDUAL_PARTNER', 'JOIN_GROUP'] as ('INDIVIDUAL_PARTNER' | 'JOIN_GROUP')[],
      planTitle: 'Late Techno Set in KP (Demo)',
      venueIndex: 0,
    },
    {
      email: 'riya.demo@clubbin.in',
      nickname: 'Riya',
      avatarId: 'pink-nisha',
      gender: 'WOMAN' as const,
      dob: '2001-07-09',
      citySlug: 'mumbai',
      areaSlug: 'bandra-west',
      socialEnergy: 'Extrovert with no battery limit',
      bio: 'Bandra listening lounges and Lower Parel warehouse nights.',
      personalityAnswers: [
        {
          questionId: 'friends_describe',
          prompt: 'Your friends would describe you as:',
          answer: 'The spontaneous one.',
        },
      ],
      music: ['Hip-hop', 'House', 'Afrobeat'],
      nightlife: ['Lounges', 'Nightclubs'],
      interests: ['Vinyl Sets', 'Sneakers & Fit', 'Rooftop Sunsets'],
      lookingFor: ['INDIVIDUAL_PARTNER', 'JOIN_GROUP'] as ('INDIVIDUAL_PARTNER' | 'JOIN_GROUP')[],
      planTitle: 'Bandra Vinyl Session Tonight (Demo)',
      venueIndex: 4,
    },
    {
      email: 'dev.demo@clubbin.in',
      nickname: 'Dev',
      avatarId: 'blue-dev',
      gender: 'MAN' as const,
      dob: '1999-09-29',
      citySlug: 'bangalore',
      areaSlug: 'indiranagar',
      socialEnergy: 'Quiet initially, chaotic later',
      bio: 'Indiranagar craft pours first, then straight to the dance floor.',
      personalityAnswers: [
        {
          questionId: 'group_role',
          prompt: 'Choose your personality in a group:',
          answer: 'The adventurous one.',
        },
      ],
      music: ['Indie', 'Techno', 'House'],
      nightlife: ['Rooftops', 'Live music', 'Nightclubs'],
      interests: ['Live Gigs', 'Vinyl Sets', 'Street Food'],
      lookingFor: ['CREATE_GROUP', 'INDIVIDUAL_PARTNER'] as ('CREATE_GROUP' | 'INDIVIDUAL_PARTNER')[],
      planTitle: 'Indiranagar 100ft Friday Plan (Demo)',
      venueIndex: 5,
    },
  ];

  const createdUserIds: string[] = [];
  const genreAll = await prisma.musicGenre.findMany();
  const interestAll = await prisma.interest.findMany();
  const genreByName = new Map(genreAll.map((g) => [g.name, g.id]));
  const interestByName = new Map(interestAll.map((i) => [i.name, i.id]));

  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const istTodayStr = istNow.toISOString().slice(0, 10);
  const tonightDate = new Date(istTodayStr);
  const tomorrow = new Date(tonightDate.getTime() + 24 * 60 * 60 * 1000);
  const expiresTomorrowMorning = new Date(tonightDate.getTime() + 28 * 60 * 60 * 1000);

  for (const p of demoProfiles) {
    const cId = cityMap.get(p.citySlug)!;
    const aId = areaMap.get(`${p.citySlug}:${p.areaSlug}`)!;
    const existing = await prisma.user.findUnique({ where: { email: p.email } });
    if (existing) {
      await prisma.userProfile.updateMany({
        where: { userId: existing.id },
        data: {
          avatarId: p.avatarId,
          avatarUrl: null,
          socialEnergy: p.socialEnergy,
          personalityAnswers: p.personalityAnswers,
        },
      });
      createdUserIds.push(existing.id);
      continue;
    }

    const user = await prisma.user.create({
      data: {
        email: p.email,
        passwordHash,
        emailVerified: true,
        onboardingCompleted: true,
        dateOfBirth: new Date(p.dob),
        acceptedTermsAt: new Date(),
        isDemo: true,
        profile: {
          create: {
            nickname: p.nickname,
            gender: p.gender,
            avatarId: p.avatarId,
            avatarUrl: null,
            bio: p.bio,
            socialEnergy: p.socialEnergy,
            personalityAnswers: p.personalityAnswers,
            cityId: cId,
            isDiscoverable: true,
          },
        },
        preferences: {
          create: {
            nightlifeStyles: p.nightlife,
            lookingFor: p.lookingFor,
            preferredAgeMin: 21,
            preferredAgeMax: 35,
            budgetMinInr: 0,
            budgetMaxInr: 0,
          },
        },
        preferredAreas: {
          create: [{ areaId: aId }],
        },
        musicPreferences: {
          create: p.music
            .map((name) => genreByName.get(name))
            .filter((id): id is string => Boolean(id))
            .map((genreId) => ({ genreId })),
        },
        interests: {
          create: p.interests
            .map((name) => interestByName.get(name))
            .filter((id): id is string => Boolean(id))
            .map((interestId) => ({ interestId })),
        },
      },
    });
    createdUserIds.push(user.id);

    await prisma.clubbingPlan.create({
      data: {
        creatorId: user.id,
        title: p.planTitle,
        cityId: cId,
        areaId: aId,
        venueId: venueIds[p.venueIndex],
        planDate: p.venueIndex % 2 === 0 ? tonightDate : tomorrow,
        startTime: '22:00',
        endTime: '02:00',
        expiresAt: expiresTomorrowMorning,
        planType: p.venueIndex % 2 === 0 ? 'INDIVIDUAL' : 'GROUP',
        musicGenres: p.music,
        budgetPerPersonInr: 0,
        desiredParticipants: p.venueIndex % 2 === 0 ? 2 : 5,
        entryNotes: 'Demo plan: Venue controls door entry & guest-list rules.',
        description: p.bio,
        isDemo: true,
      },
    });
  }

  const existingGroupCount = await prisma.group.count({ where: { isDemo: true } });
  if (existingGroupCount === 0 && createdUserIds.length >= 3) {
    const meeraId = createdUserIds[1];
    const kabirId = createdUserIds[2];
    const puneKpArea = areaMap.get('pune:koregaon-park')!;

    await prisma.group.create({
      data: {
        ownerId: meeraId,
        name: 'KP Friday Techno Crew (Demo)',
        description:
          'Demo group for 4–6 people heading to Koregaon Park for melodic techno & house tonight. Good floor energy only.',
        cityId: puneId,
        areaId: puneKpArea,
        venueId: venueIds[0],
        targetDate: tonightDate,
        startTime: '21:30',
        expiresAt: expiresTomorrowMorning,
        preferredMusic: ['Techno', 'House'],
        desiredSize: 6,
        entryBudgetInr: 0,
        requiresApproval: true,
        memberRequirements: '21+ only, carry valid physical ID for venue entry.',
        isDemo: true,
        members: {
          create: [
            { userId: meeraId, role: 'OWNER' },
            { userId: kabirId, role: 'MEMBER' },
          ],
        },
        conversation: {
          create: {
            type: 'GROUP',
            members: {
              create: [{ userId: meeraId }, { userId: kabirId }],
            },
            messages: {
              create: {
                senderId: meeraId,
                content: 'Demo group chat: Welcome! Aiming to meet near Lane 7 around 9:30 PM.',
              },
            },
          },
        },
      },
    });
  }

  void NIGHTLIFE_PREFERENCES;
  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

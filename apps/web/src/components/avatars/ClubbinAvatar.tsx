import { getAvatarDef } from '@clubbin/shared';
import { clsx } from 'clsx';
import React from 'react';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const SIZE_MAP: Record<AvatarSize, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
  xl: 'w-24 h-24',
  '2xl': 'w-32 h-32',
};

export function ClubbinAvatar({
  avatarId,
  size = 'md',
  className,
  rounded = 'full',
}: {
  avatarId?: string | null;
  size?: AvatarSize;
  className?: string;
  rounded?: 'full' | '2xl' | 'xl';
}) {
  const def = getAvatarDef(avatarId);
  const gradId = `grad-${def.id}-${React.useId().replace(/:/g, '')}`;
  const roundClass =
    rounded === 'full' ? 'rounded-full' : rounded === '2xl' ? 'rounded-2xl' : 'rounded-xl';

  return (
    <div
      className={clsx(
        'relative overflow-hidden shrink-0 select-none shadow-lg ring-1 ring-white/15',
        SIZE_MAP[size],
        roundClass,
        className
      )}
      aria-label={`${def.label} illustrated avatar`}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={def.gradientFrom} />
            <stop offset="100%" stopColor={def.gradientTo} />
          </linearGradient>
        </defs>

        {/* Backdrop Gradient + Subtle Ambient Shapes */}
        <rect width="120" height="120" fill={`url(#${gradId})`} />
        <circle cx="96" cy="24" r="22" fill="#FAF8FF" fillOpacity="0.14" />
        <circle cx="20" cy="96" r="18" fill="#101014" fillOpacity="0.16" />

        {/* Back Hair Layer */}
        {def.hairStyle === 'waves' && (
          <path
            d="M28 54 C26 30, 94 30, 92 54 L96 86 C86 92, 34 92, 24 86 Z"
            fill={def.hairColor}
          />
        )}
        {def.hairStyle === 'curly' && (
          <g fill={def.hairColor}>
            <circle cx="36" cy="40" r="15" />
            <circle cx="84" cy="40" r="15" />
            <circle cx="31" cy="56" r="12" />
            <circle cx="89" cy="56" r="12" />
            <circle cx="60" cy="30" r="18" />
          </g>
        )}
        {def.hairStyle === 'bob' && (
          <path d="M30 48 C30 22, 90 22, 90 48 L92 75 L28 75 Z" fill={def.hairColor} />
        )}
        {def.hairStyle === 'locs' && (
          <g fill={def.hairColor}>
            <rect x="27" y="42" width="10" height="44" rx="5" />
            <rect x="83" y="42" width="10" height="44" rx="5" />
            <rect x="34" y="34" width="10" height="48" rx="5" />
            <rect x="76" y="34" width="10" height="48" rx="5" />
          </g>
        )}
        {def.hairStyle === 'bun' && (
          <circle cx="60" cy="22" r="13" fill={def.hairColor} />
        )}

        {/* Shoulders / Outfit */}
        <path
          d="M18 122 C20 92, 40 84, 60 84 C80 84, 100 92, 102 122 Z"
          fill={def.outfitColor}
        />
        {def.outfitStyle === 'jacket' && (
          <path d="M46 86 L55 120 M74 86 L65 120" stroke={def.accentColor} strokeWidth="3.5" strokeLinecap="round" />
        )}
        {def.outfitStyle === 'bomber' && (
          <path d="M45 86 Q60 95 75 86" stroke={def.accentColor} strokeWidth="4" fill="none" strokeLinecap="round" />
        )}
        {def.outfitStyle === 'hoodie' && (
          <path d="M41 88 Q60 100 79 88" stroke="#FAF8FF" strokeOpacity="0.28" strokeWidth="5" fill="none" strokeLinecap="round" />
        )}
        {def.outfitStyle === 'turtleneck' && (
          <rect x="49" y="79" width="22" height="12" rx="4" fill={def.outfitColor} />
        )}
        {def.outfitStyle === 'mesh' && (
          <path d="M44 92 L76 92 M40 102 L80 102" stroke={def.accentColor} strokeOpacity="0.45" strokeWidth="2" />
        )}

        {/* Neck & Face */}
        <rect x="52" y="71" width="16" height="16" rx="6" fill={def.skin} />
        <ellipse cx="60" cy="54" rx="23" ry="25" fill={def.skin} />

        {/* Ears */}
        <circle cx="36.5" cy="56" r="4.5" fill={def.skin} />
        <circle cx="83.5" cy="56" r="4.5" fill={def.skin} />

        {/* Hoops Accessory */}
        {def.accessory === 'hoops' && (
          <g fill="none" stroke={def.accentColor} strokeWidth="2.4">
            <circle cx="36" cy="63" r="4.5" />
            <circle cx="84" cy="63" r="4.5" />
          </g>
        )}

        {/* Chain Accessory */}
        {def.accessory === 'chain' && (
          <path
            d="M46 88 Q60 100 74 88"
            fill="none"
            stroke={def.accentColor}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        )}

        {/* Front Hair */}
        {def.hairStyle === 'fade' && (
          <path d="M37 46 C37 26, 83 26, 83 46 C75 38, 45 38, 37 46 Z" fill={def.hairColor} />
        )}
        {def.hairStyle === 'spiky' && (
          <path
            d="M36 46 L42 25 L52 34 L60 20 L68 34 L78 25 L84 46 C72 38, 48 38, 36 46 Z"
            fill={def.hairColor}
          />
        )}
        {def.hairStyle === 'parted' && (
          <path
            d="M36 49 C36 26, 84 26, 84 49 C74 37, 63 39, 58 43 C50 37, 41 42, 36 49 Z"
            fill={def.hairColor}
          />
        )}
        {(def.hairStyle === 'waves' || def.hairStyle === 'bob' || def.hairStyle === 'bun') && (
          <path
            d="M37 48 C38 28, 82 28, 83 48 C72 37, 48 37, 37 48 Z"
            fill={def.hairColor}
          />
        )}
        {def.hairStyle === 'curly' && (
          <path
            d="M37 45 C42 30, 78 30, 83 45 C72 39, 48 39, 37 45 Z"
            fill={def.hairColor}
          />
        )}
        {def.hairStyle === 'locs' && (
          <path d="M37 46 C42 28, 78 28, 83 46 C70 39, 50 39, 37 46 Z" fill={def.hairColor} />
        )}

        {/* Eyes & Brows */}
        <path d="M46 49 Q50 47 54 49" stroke="#181520" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M66 49 Q70 47 74 49" stroke="#181520" strokeWidth="2" fill="none" strokeLinecap="round" />
        <circle cx="50" cy="55" r="2.6" fill="#181520" />
        <circle cx="70" cy="55" r="2.6" fill="#181520" />
        <circle cx="51" cy="54" r="0.9" fill="#FAF8FF" />
        <circle cx="71" cy="54" r="0.9" fill="#FAF8FF" />

        {/* Subtle Cheek Warmth & Smile */}
        <circle cx="44" cy="62" r="3.5" fill="#FF5E9C" fillOpacity="0.22" />
        <circle cx="76" cy="62" r="3.5" fill="#FF5E9C" fillOpacity="0.22" />
        <path
          d="M53 65 Q60 71 67 65"
          fill="none"
          stroke="#181520"
          strokeWidth="2.3"
          strokeLinecap="round"
        />

        {/* Shades Accessory */}
        {def.accessory === 'shades' && (
          <g>
            <rect x="41" y="49" width="16" height="10" rx="3.5" fill="#101014" stroke={def.accentColor} strokeWidth="1.6" />
            <rect x="63" y="49" width="16" height="10" rx="3.5" fill="#101014" stroke={def.accentColor} strokeWidth="1.6" />
            <line x1="57" y1="53" x2="63" y2="53" stroke={def.accentColor} strokeWidth="1.8" />
          </g>
        )}

        {/* Headphones Accessory */}
        {def.accessory === 'headphones' && (
          <g>
            <path
              d="M34 55 C34 26, 86 26, 86 55"
              fill="none"
              stroke={def.accentColor}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect x="30" y="49" width="8" height="16" rx="4" fill="#17171F" stroke={def.accentColor} strokeWidth="1.5" />
            <rect x="82" y="49" width="8" height="16" rx="4" fill="#17171F" stroke={def.accentColor} strokeWidth="1.5" />
          </g>
        )}

        {/* Bucket Hat Accessory */}
        {def.accessory === 'bucket' && (
          <g>
            <path d="M38 38 C40 22, 80 22, 82 38 Z" fill={def.outfitColor} />
            <path d="M29 39 Q60 45 91 39" fill="none" stroke={def.accentColor} strokeWidth="4.5" strokeLinecap="round" />
          </g>
        )}
      </svg>
    </div>
  );
}

import { clsx } from 'clsx';
import React from 'react';

export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: React.ReactNode;
  variant?: 'neutral' | 'accent' | 'violet' | 'pink' | 'coral' | 'blue' | 'verified' | 'warning' | 'demo';
  className?: string;
}) {
  const styles = {
    neutral: 'bg-[#20202B] text-[#A7A5B5] border-white/10',
    accent: 'bg-[#D7FF64]/15 text-[#D7FF64] border-[#D7FF64]/30',
    violet: 'bg-[#9B6BFF]/15 text-[#C7ADFF] border-[#9B6BFF]/30',
    pink: 'bg-[#FF5E9C]/15 text-[#FF9EC3] border-[#FF5E9C]/30',
    coral: 'bg-[#FF8066]/15 text-[#FFB19F] border-[#FF8066]/30',
    blue: 'bg-[#55B8FF]/15 text-[#9BD5FF] border-[#55B8FF]/30',
    verified: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    warning: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    demo: 'bg-white/5 text-[#A7A5B5] border-white/15',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium rounded-full border tracking-wide',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

import React from 'react';
import { clsx } from 'clsx';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'lime';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  disabled,
  children,
  ...rest
}: ButtonProps) {
  const variants = {
    primary:
      'bg-gradient-to-r from-[#9B6BFF] via-[#FF5E9C] to-[#FF8066] text-[#FAF8FF] hover:opacity-95 font-medium border border-white/10 shadow-md shadow-[#9B6BFF]/20',
    lime:
      'bg-[#D7FF64] text-[#101014] hover:bg-[#C9F74B] font-semibold border border-transparent',
    secondary:
      'bg-[#20202B] text-[#FAF8FF] hover:bg-[#2A2A38] border border-white/10 font-medium',
    outline:
      'bg-transparent text-[#FAF8FF] hover:bg-white/5 border border-white/15 font-medium',
    ghost: 'bg-transparent text-[#A7A5B5] hover:text-[#FAF8FF] hover:bg-white/5 border border-transparent',
    danger:
      'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/30 font-medium',
  };

  const sizes = {
    sm: 'h-9 px-3.5 text-xs rounded-xl',
    md: 'h-10 px-4 text-sm rounded-xl',
    lg: 'h-12 px-6 text-sm rounded-xl',
  };

  return (
    <button
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9B6BFF]/70 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        variants[variant],
        sizes[size],
        className
      )}
      {...rest}
    >
      {loading && (
        <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
      )}
      {children}
    </button>
  );
}

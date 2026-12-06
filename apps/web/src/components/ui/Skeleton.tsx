import { clsx } from 'clsx';
import React from 'react';

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('animate-pulse rounded-2xl bg-[#20202B]', className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-[#17171F] border-hairline p-8 text-center flex flex-col items-center justify-center">
      {icon && (
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#9B6BFF]/20 to-[#FF5E9C]/20 border border-white/10 flex items-center justify-center text-[#FAF8FF] mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-base font-medium text-[#FAF8FF]">{title}</h3>
      <p className="text-sm text-[#A7A5B5] mt-1.5 max-w-md leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

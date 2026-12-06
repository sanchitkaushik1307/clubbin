import { Link } from 'react-router-dom';

export function BrandWordmark({
  to = '/',
  size = 'md',
  showDot = true,
}: {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  showDot?: boolean;
}) {
  const sizeClasses = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  }[size];

  const content = (
    <span
      className={`font-display font-bold tracking-tight text-[#FAF8FF] inline-flex items-center gap-1.5 ${sizeClasses}`}
    >
      <span>clubbin</span>
      {showDot && (
        <span className="inline-block w-2 h-2 rounded-full bg-gradient-to-tr from-[#9B6BFF] via-[#FF5E9C] to-[#D7FF64] translate-y-0.5" />
      )}
    </span>
  );

  if (!to) return content;
  return (
    <Link to={to} className="inline-flex items-center focus:outline-none">
      {content}
    </Link>
  );
}

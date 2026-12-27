import { Star } from 'lucide-react';

interface RatingStarsProps {
  value: number;
  count?: number;
  size?: 'sm' | 'md' | 'lg';
  showValue?: boolean;
  className?: string;
}

export function RatingStars({ value, count, size = 'sm', showValue = true, className = '' }: RatingStarsProps) {
  const clamped = Math.max(0, Math.min(5, value || 0));
  const starClass = size === 'lg' ? 'h-5 w-5' : size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  const textClass = size === 'lg' ? 'text-sm' : 'text-xs';

  const stars = (colorClass: string) =>
    Array.from({ length: 5 }, (_, i) => <Star key={i} className={`${starClass} shrink-0 ${colorClass}`} fill="currentColor" strokeWidth={0} />);

  const hasReviews = count === undefined || count > 0;

  return (
    <div
      className={`flex items-center gap-1.5 ${className}`}
      aria-label={count !== undefined ? `Rated ${clamped.toFixed(1)} out of 5 from ${count} review${count === 1 ? '' : 's'}` : `Rated ${clamped.toFixed(1)} out of 5`}
    >
      <span className="relative inline-flex">
        <span className="flex gap-0.5 text-slate-200">{stars('text-slate-200')}</span>
        <span
          className="absolute inset-y-0 left-0 flex gap-0.5 overflow-hidden"
          style={{ width: `${(clamped / 5) * 100}%` }}
          aria-hidden="true"
        >
          {stars('text-amber-400')}
        </span>
      </span>
      {hasReviews && showValue && (
        <span className={`${textClass} text-slate-500`}>
          {count !== undefined && count > 0 ? (
            <>
              <span className="font-semibold text-slate-700">{clamped.toFixed(1)}</span> ({count})
            </>
          ) : (
            'No reviews yet'
          )}
        </span>
      )}
      {count === 0 && !showValue && <span className={`${textClass} text-slate-500`}>No reviews</span>}
    </div>
  );
}

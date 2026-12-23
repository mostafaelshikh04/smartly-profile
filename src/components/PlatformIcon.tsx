import { Globe, Link2, Mail, Phone } from 'lucide-react';
import type { PlatformId } from '../types/models';
import { BRAND_MARKS } from './brandMarks';

interface PlatformIconProps {
  platform: PlatformId;
  className?: string;
}

/**
 * Renders each platform's real brand mark. Anything without a mark in
 * brandMarks.ts falls back to a neutral line icon (phone, email, website,
 * custom link).
 */
export function PlatformIcon({ platform, className = 'w-5 h-5' }: PlatformIconProps) {
  const mark = BRAND_MARKS[platform];

  if (mark) {
    return (
      <svg
        viewBox={mark.viewBox}
        className={className}
        role="img"
        aria-hidden="true"
        focusable="false"
        xmlns="http://www.w3.org/2000/svg"
      >
        {mark.gradient && (
          <defs>
            <linearGradient id={mark.gradient.id} x1="0" y1="0" x2="1" y2="1">
              {mark.gradient.stops.map((stop) => (
                <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
              ))}
            </linearGradient>
          </defs>
        )}
        {mark.paths.map((path, index) => (
          <path
            key={index}
            d={path.d}
            fill={path.fill}
            stroke={path.stroke}
            strokeWidth={path.strokeWidth}
            strokeLinejoin={path.stroke ? 'round' : undefined}
          />
        ))}
      </svg>
    );
  }

  switch (platform) {
    case 'phone':
      return <Phone className={className} aria-hidden="true" />;
    case 'email':
      return <Mail className={className} aria-hidden="true" />;
    case 'website':
      return <Globe className={className} aria-hidden="true" />;
    case 'custom':
    default:
      return <Link2 className={className} aria-hidden="true" />;
  }
}

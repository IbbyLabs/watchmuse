import type { ImgHTMLAttributes } from 'react';

/**
 * Watchmuse logomark: a play glyph with a curation sparkle on an accent tile,
 * loaded from public/favicon.svg so the header and the favicon are one file.
 */
export function Logo({ className = 'app-logo', title, ...props }: ImgHTMLAttributes<HTMLImageElement> & { title?: string }) {
  return (
    <img
      src="/favicon.svg"
      className={className}
      alt={title ?? ''}
      aria-hidden={title ? undefined : true}
      width={32}
      height={32}
      decoding="async"
      {...props}
    />
  );
}

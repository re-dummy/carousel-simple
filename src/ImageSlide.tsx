import type { JSX } from 'react';
import type { ImageSlideProps } from './types';

// Plain join: callers who pass conflicting Tailwind classes merge them themselves.
const j = (...c: Array<string | false | undefined>) => c.filter(Boolean).join(' ');

export function ImageSlide({
  heading,
  text,
  href,
  fit = 'cover',
  className,
  imageClassName,
  captionClassName,
  loading = 'lazy',
  ...img
}: ImageSlideProps): JSX.Element {
  const Box = href ? 'a' : 'div';
  return (
    <Box href={href} className={j('rcs-image-slide relative block h-full overflow-hidden', href && 'rcs-link', className)}>
      <img
        {...img}
        loading={loading}
        draggable={false}
        className={j('rcs-image block h-full w-full', fit === 'contain' ? 'object-contain' : 'object-cover', imageClassName)}
      />
      {(heading || text) && (
        <div className={j('rcs-caption absolute bottom-0 left-0 right-0 bg-linear-to-t from-black/60 to-transparent p-4 pt-10 text-white', captionClassName)}>
          {heading && <p className="rcs-heading text-lg font-semibold">{heading}</p>}
          {text && <p className="rcs-text text-sm">{text}</p>}
        </div>
      )}
    </Box>
  );
}

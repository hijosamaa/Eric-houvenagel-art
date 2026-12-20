import { useState } from 'react';
import type { Work } from '../types';
import { getFallbackSrc, getSrcSet } from '../lib/data';

interface ArtworkImageProps {
  work: Work;
  sizes: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  /** Subtle inner crop (~2%) to hide thin photographic table/edge slivers on raw oil photos */
  bleedCrop?: boolean;
  onClick?: () => void;
}

export function ArtworkImage({
  work,
  sizes,
  className = '',
  imgClassName = '',
  priority = false,
  bleedCrop = false,
  onClick,
}: ArtworkImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [useFallbackOnly, setUseFallbackOnly] = useState(false);
  const avifSrcSet = getSrcSet(work, 'avif');
  const webpSrcSet = getSrcSet(work, 'webp');
  const fallback = getFallbackSrc(work);
  const ratio = work.ratio > 0 ? work.ratio : 1;

  return (
    <div
      className={`relative overflow-hidden bg-surface-warm ${className}`}
      style={{ aspectRatio: String(ratio) }}
      onClick={onClick}
    >
      {work.lqip && !loaded && (
        <img
          src={work.lqip}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-105 object-cover blur-md transition-opacity duration-500"
        />
      )}
      <picture className="block h-full w-full">
        {!useFallbackOnly && avifSrcSet && (
          <source type="image/avif" srcSet={avifSrcSet} sizes={sizes} />
        )}
        {!useFallbackOnly && webpSrcSet && (
          <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />
        )}
        <img
          src={fallback}
          alt={`${work.title} — ${work.medium}${work.dimensions ? `, ${work.dimensions}` : ''}`}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (!useFallbackOnly) {
              setUseFallbackOnly(true);
            }
          }}
          className={`relative block h-full w-full object-cover transition-opacity duration-500 ${
            bleedCrop ? 'scale-[1.03]' : ''
          } ${loaded ? 'opacity-100' : 'opacity-0'} ${imgClassName}`}
        />
      </picture>
    </div>
  );
}

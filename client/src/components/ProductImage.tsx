import { useEffect, useState } from 'react';
import { getCategoryVisual } from '../lib/categoryVisuals';
import { categoryStockImage, stockImageFor } from '../lib/stockImages';

interface ProductImageProps {
  src?: string | null;
  alt: string;
  /** Product slug — resolves the bundled stock photo when no custom image is uploaded. */
  slug?: string | null;
  /** Category slug — picks the colour and icon for the fallback placeholder and category tiles. */
  category?: string | null;
  className?: string;
}

/**
 * Product photo priority:
 *   1. the admin-uploaded image (`src`), if present and loadable
 *   2. a bundled stock photo for the product (or category tile)
 *   3. a branded category placeholder tile
 */
export function ProductImage({
  src,
  alt,
  slug,
  category,
  className = 'h-full w-full object-cover',
}: ProductImageProps) {
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    setFailed(null);
  }, [src, slug, category]);

  const stockSrc = stockImageFor(slug) ?? (category ? categoryStockImage(category) : null);
  const uploadedSrc = src && src !== failed ? src : null;
  const fallbackStock = stockSrc && stockSrc !== failed && stockSrc !== uploadedSrc ? stockSrc : null;
  const activeSrc = uploadedSrc ?? fallbackStock;

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(activeSrc)}
        className={className}
      />
    );
  }

  const { gradient, icon: Icon } = getCategoryVisual(category);
  return (
    <div
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      data-placeholder={category || 'default'}
      className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br ${gradient} ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_28%_18%,rgba(255,255,255,0.38),transparent_48%)]"
      />
      <span
        aria-hidden="true"
        className="absolute -right-1/5 -bottom-1/4 h-3/5 w-3/5 rounded-full bg-white/10 blur-2xl"
      />
      <span className="relative grid aspect-square w-[44%] max-w-20 min-w-6 place-items-center rounded-[28%] bg-white/15 shadow-inner ring-1 ring-white/25 backdrop-blur-[2px]">
        <Icon aria-hidden="true" className="h-[54%] w-[54%] text-white drop-shadow-sm" strokeWidth={1.6} />
      </span>
    </div>
  );
}

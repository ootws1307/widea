import { LIMITS } from "@/lib/limits";

/**
 * A member's image, in the two sizes we store. Not `next/image`: its cache
 * would go on serving an image after a moderator hides the idea.
 */
export function IdeaImage({
  image,
  alt,
  sizes,
  className,
}: {
  image: { id: string; width: number; height: number };
  alt: string;
  sizes: string;
  className?: string;
}) {
  const { id, width, height } = image;
  const src = `/images/${id}`;
  const smallWidth = Math.round(width * Math.min(1, LIMITS.smallImage / Math.max(width, height)));

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      srcSet={`${src}?size=small ${smallWidth}w, ${src} ${width}w`}
      sizes={sizes}
      width={width}
      height={height}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
    />
  );
}

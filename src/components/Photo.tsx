const WIDTHS = [640, 960, 1448] as const;

export type PhotoName =
  | "family-1"
  | "family-2"
  | "family-4"
  | "family-5"
  | "family-6"
  | "family-7"
  | "family-8"
  | "family-jewish-consultation";

/**
 * One of the site photographs, served as AVIF with a WebP fallback in three
 * widths. The files are built by scripts/optimize-images.mjs.
 */
export default function Photo({
  name,
  alt,
  sizes = "100vw",
  className,
  priority = false,
}: {
  name: PhotoName;
  alt: string;
  sizes?: string;
  className?: string;
  priority?: boolean;
}) {
  const set = (ext: string) => WIDTHS.map((w) => `/images/opt/${name}-${w}.${ext} ${w}w`).join(", ");
  return (
    <picture>
      <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/images/opt/${name}-960.webp`}
        alt={alt}
        width={1448}
        height={1086}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className={className}
      />
    </picture>
  );
}

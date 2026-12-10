"use client";

import { useState } from "react";
import Image from "next/image";

type ContentImagesProps = {
  /** Same-origin upload paths or external https URLs (already validated by `parseContentImages`). */
  images: string[];
  /** Used for the images' alt text, e.g. the speciality / treatment name. */
  alt: string;
  className?: string;
};

/**
 * The Content Images of a Speciality / Treatment (`content_images`): ordered images shown INSIDE the page content.
 * Never rendered in a hero and never used as a card icon. One image keeps its natural ratio (contained, never cropped
 * or stretched); several flow in a two-column grid, in the admin's order. A broken image is dropped silently.
 */
export function ContentImages({ images, alt, className }: ContentImagesProps) {
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const visible = images.filter((src) => !failed.has(src));

  if (visible.length === 0) return null;

  return (
    <div data-content-images className={`grid gap-4 ${visible.length > 1 ? "sm:grid-cols-2" : "max-w-150"} ${className ?? ""}`}>
      {visible.map((src, index) => (
        <figure key={src} className="overflow-hidden rounded-lg bg-(--public-primary)/5">
          <Image
            src={src}
            alt={visible.length > 1 ? `${alt} (${index + 1})` : alt}
            width={0}
            height={0}
            sizes="(min-width: 768px) 600px, 90vw"
            unoptimized={src.startsWith("https://")}
            className="h-auto w-full object-contain"
            onError={() => setFailed((prev) => new Set(prev).add(src))}
          />
        </figure>
      ))}
    </div>
  );
}

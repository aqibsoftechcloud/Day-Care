"use client";

import { useState } from "react";
import Image from "next/image";
import { HERO_IMAGE } from "@/lib/hero-image";

type HeroBackgroundProps = {
  /** Same-origin upload path or external https URL (already validated by `toHeroImageSrc`). Renders nothing when empty. */
  desktopSrc: string | null | undefined;
  /** Optional dedicated mobile crop; falls back to the desktop image. */
  mobileSrc?: string | null;
  alt?: string;
  /**
   * Gradient behind the text. `light` lets the photograph read (homepage); `strong` is for pages whose text spans
   * more of the image. Both fade from the hero background colour on the left, where the text sits.
   */
  overlay?: "light" | "strong";
};

const OVERLAY_CLASS = {
  light: "from-(--color-hero-background)/75 via-(--color-hero-background)/40 to-(--color-hero-background)/10",
  strong: "from-(--color-hero-background) via-(--color-hero-background)/85 to-(--color-hero-background)/40",
} as const;

/**
 * The hero background image, shared by every hero. It always fills the hero with `object-fit: cover` at the standard
 * focal point, so any image is cropped to the standard shape and never stretched or distorted.
 *
 * External (https) images are loaded straight from their host by the visitor's browser, so they skip next/image's
 * optimiser (which only handles local files / configured hosts). A broken image is dropped instead of leaving a
 * broken-image box, falling back to the hero's background colour.
 */
export function HeroBackground({ desktopSrc, mobileSrc, alt = "", overlay = "strong" }: HeroBackgroundProps) {
  const [desktopFailed, setDesktopFailed] = useState(false);
  const [mobileFailed, setMobileFailed] = useState(false);

  if (!desktopSrc) return null;

  const isRemote = (src: string) => src.startsWith("https://");
  const mobileOwn = Boolean(mobileSrc) && !mobileFailed;
  const mobileUrl = mobileOwn ? (mobileSrc as string) : desktopSrc;
  const showDesktop = !desktopFailed;
  const showMobile = mobileOwn || !desktopFailed;

  if (!showDesktop && !showMobile) return null;

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden={alt === "" ? true : undefined}>
      {showDesktop && (
        <Image
          src={desktopSrc}
          alt={alt}
          fill
          priority
          sizes="100vw"
          unoptimized={isRemote(desktopSrc)}
          onError={() => setDesktopFailed(true)}
          style={{ objectPosition: HERO_IMAGE.objectPosition }}
          className="hidden object-cover sm:block"
        />
      )}
      {showMobile && (
        <Image
          src={mobileUrl}
          alt={alt}
          fill
          priority
          sizes="100vw"
          unoptimized={isRemote(mobileUrl)}
          onError={() => (mobileOwn ? setMobileFailed(true) : setDesktopFailed(true))}
          style={{ objectPosition: HERO_IMAGE.objectPosition }}
          className="object-cover sm:hidden"
        />
      )}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${OVERLAY_CLASS[overlay]}`} />
    </div>
  );
}

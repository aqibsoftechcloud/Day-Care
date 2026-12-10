"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Stethoscope } from "lucide-react";
import type { PublicGlobalListingCard } from "@/lib/public/treatments";

type TreatmentCompactCardProps = {
  treatment: PublicGlobalListingCard;
};

/**
 * Compact card for the nationwide `/treatments` listing only (the city
 * listing keeps using `TreatmentCard`). Same data and link as
 * `TreatmentCard`; the card icon sits in a small tile beside the text
 * instead of a large image area. Every card is the same size.
 */
export function TreatmentCompactCard({ treatment }: TreatmentCompactCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(treatment.imageUrl) && !imageFailed;

  return (
    <Link
      href={treatment.href}
      className="group flex h-full gap-4 rounded-(--public-radius-card) border border-slate-200 bg-white p-4 transition-colors hover:border-(--public-primary)/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--public-accent) focus-visible:ring-offset-2 sm:p-5"
    >
      <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-(--public-primary)/8">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- same managed local upload + onError fallback as TreatmentCard.
          <img
            src={treatment.imageUrl as string}
            alt={treatment.name}
            loading="lazy"
            className="size-full object-contain p-2"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <Stethoscope className="size-6 text-(--public-primary)/50" aria-hidden="true" />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h3 className="line-clamp-2 text-base font-bold text-slate-900">{treatment.name}</h3>

        {treatment.shortDescription && <p className="line-clamp-3 text-sm text-slate-500">{treatment.shortDescription}</p>}

        <span className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-semibold text-(--public-primary) transition-colors group-hover:text-(--public-accent)">
          Learn More
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

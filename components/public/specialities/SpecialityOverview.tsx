"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { SectionHeader } from "@/components/public/shared/SectionHeader";
import { ContentImages } from "@/components/public/shared/ContentImages";
import type { PublicSpecialityDetail } from "@/lib/public/specialities";

type SpecialityOverviewProps = {
  detail: PublicSpecialityDetail;
};

/**
 * `detail.description` is already an array of plain-text paragraphs —
 * `resolvePublicSpeciality` runs the admin's rich-text HTML through
 * `splitHtmlToParagraphs` before this component ever sees it (this
 * project has no HTML sanitizer, so the raw Tiptap output is never
 * passed here, and never rendered with `dangerouslySetInnerHTML`). The
 * first paragraph doubles as `SectionHeader`'s supporting intro line; any
 * remaining paragraphs render as a separate readable block below it, so
 * a multi-paragraph description isn't collapsed into one line.
 *
 * The right column is the FIRST of the speciality's Content Images
 * (`content_images`); any further content images follow in a grid below the
 * text. The hero image and the card icon are separate fields and never
 * appear here. When a speciality has no content image, a plain neutral placeholder panel renders instead (never
 * a fabricated or stock image), so the two-column layout stays balanced
 * either way. Without a description the text and side panel are
 * skipped and only the content images (if any) render.
 */
export function SpecialityOverview({ detail }: SpecialityOverviewProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [firstImage, ...otherImages] = detail.contentImages;
  const showImage = Boolean(firstImage) && !imageFailed;

  if (detail.description.length === 0) {
    // No description: the content images (if any) still render, on their own, so they are never silently lost.
    return detail.contentImages.length > 0 ? (
      <section aria-label={`${detail.name} images`} className="public-container py-10 sm:py-12">
        <ContentImages images={detail.contentImages} alt={detail.name} />
      </section>
    ) : null;
  }

  const [intro, ...rest] = detail.description;

  return (
    <section aria-labelledby="speciality-overview-heading" className="public-container py-16 sm:py-20">
      <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <SectionHeader
            eyebrow="Overview"
            title={`About ${detail.name}`}
            headingId="speciality-overview-heading"
            description={intro}
          />

          {rest.length > 0 && (
            <div className="mt-6 flex flex-col gap-4">
              {rest.map((paragraph, index) => (
                <p key={index} className="text-base leading-relaxed text-slate-600">
                  {paragraph}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="relative aspect-4/3 w-full overflow-hidden rounded-(--public-radius-card) bg-(--public-primary)/5 lg:aspect-square">
          {showImage ? (
            <Image
              src={firstImage}
              alt={detail.name}
              fill
              sizes="(min-width: 1024px) 40vw, 90vw"
              unoptimized={firstImage.startsWith("https://")}
              className="object-cover"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-(--public-primary)/8 to-(--public-primary)/3">
              <ImageIcon className="size-12 text-(--public-primary)/30" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>

      {otherImages.length > 0 && <ContentImages images={otherImages} alt={detail.name} className="mt-10" />}
    </section>
  );
}

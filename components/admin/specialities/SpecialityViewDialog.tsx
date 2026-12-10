"use client";

import { DetailSheet } from "@/components/admin/DetailSheet";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/format-date";
import { toSafeEditorHtml } from "@/lib/sanitize-html";
import type { Speciality } from "@/types/speciality";

type SpecialityViewDialogProps = {
  speciality: Speciality | null;
  onClose: () => void;
};

export function SpecialityViewDialog({ speciality, onClose }: SpecialityViewDialogProps) {
  if (!speciality) return null;

  return (
    <DetailSheet
      open={!!speciality}
      onClose={onClose}
      title="Speciality Details"
      description={speciality.speciality_name}
      sections={[
        {
          heading: "Speciality Information",
          rows: [
            { label: "Speciality Name", value: speciality.speciality_name },
            { label: "Speciality Title", value: speciality.speciality_title || "—" },
            { label: "City", value: speciality.city.city_name },
            { label: "Location", value: speciality.location ? speciality.location.area : "—" },
            { label: "Hospitals", value: speciality.hospitals.length > 0 ? speciality.hospitals.map((hospital) => hospital.hospital_name).join(", ") : "—" },
            { label: "Parent Speciality", value: speciality.parent ? speciality.parent.speciality_name : "None (top-level)" },
            { label: "Keywords for Doctors", value: speciality.keywords_for_doctors || "—" },
            { label: "AI Content Generator", value: speciality.ai_content_generator ? "Enabled" : "Disabled" },
            { label: "Status", value: <StatusBadge status={speciality.status} /> },
          ],
        },
        {
          heading: "Content",
          rows: [
            {
              label: "Hero / Banner Image",
              value: speciality.hero_image ? (
                // eslint-disable-next-line @next/next/no-img-element -- small preview of a stored / external image.
                <img src={speciality.hero_image} alt="" className="max-h-16 rounded-md border border-border object-contain" />
              ) : (
                "—"
              ),
            },
            {
              label: "Content Images",
              value:
                speciality.content_images.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {speciality.content_images.map((src) => (
                      // eslint-disable-next-line @next/next/no-img-element -- small preview of a stored / external image.
                      <img key={src} src={src} alt="" className="max-h-16 rounded-md border border-border object-contain" />
                    ))}
                  </div>
                ) : (
                  "—"
                ),
            },
            {
              label: "Icon",
              value: speciality.card_icon ? (
                // eslint-disable-next-line @next/next/no-img-element -- small preview of a stored / external image.
                <img src={speciality.card_icon} alt="" className="size-12 rounded-md border border-border object-contain" />
              ) : (
                "—"
              ),
            },
            { label: "Short Description", value: speciality.short_description || "—" },
            {
              label: "Description",
              value: speciality.description ? (
                <div className="rte-content" dangerouslySetInnerHTML={{ __html: toSafeEditorHtml(speciality.description) }} />
              ) : (
                "—"
              ),
            },
          ],
        },
        {
          heading: "SEO",
          rows: [
            { label: "SEO URL", value: speciality.seo_url },
            { label: "Meta Title", value: speciality.meta_title || "—" },
            { label: "Meta Description", value: speciality.meta_description || "—" },
            { label: "Meta Keyword", value: speciality.meta_keyword || "—" },
          ],
        },
        {
          heading: "Timestamps",
          rows: [
            { label: "Created", value: formatDate(speciality.created_at) },
            { label: "Updated", value: formatDate(speciality.updated_at) },
          ],
        },
      ]}
    />
  );
}

import { SectionHeader } from "@/components/public/shared/SectionHeader";
import { HospitalCard } from "@/components/public/home/HospitalCard";
import type { PublicSpecialityDetail } from "@/lib/public/specialities";

type SpecialityHospitalProps = {
  detail: PublicSpecialityDetail;
};

/**
 * Every active hospital this speciality is offered at (`speciality_hospitals`, many-to-many) — reuses the exact
 * `HospitalCard` the homepage's Hospitals section already renders, in the same responsive grid the hospital listing
 * uses, so one hospital is a normal single grid cell and several simply flow into more cells. Renders nothing when no
 * (active) hospital is assigned.
 */
export function SpecialityHospital({ detail }: SpecialityHospitalProps) {
  if (detail.hospitals.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="speciality-hospital-heading" className="public-container py-16 sm:py-20">
      <SectionHeader
        eyebrow={detail.hospitals.length > 1 ? "Hospitals" : "Hospital"}
        title={`Where ${detail.name} is available`}
        headingId="speciality-hospital-heading"
      />

      <div className="mt-10 grid grid-cols-1 gap-5 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3">
        {detail.hospitals.map((hospital) => (
          <HospitalCard key={hospital.id} hospital={hospital} />
        ))}
      </div>
    </section>
  );
}

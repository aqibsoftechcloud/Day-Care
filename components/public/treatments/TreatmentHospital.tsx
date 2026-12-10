import { HospitalCard } from "@/components/public/home/HospitalCard";
import type { PublicTreatmentDetail } from "@/lib/public/treatments";

/**
 * Every active hospital this treatment is offered at (`treatment_hospitals`, many-to-many). Renders only
 * `HospitalCard`(s) in the exact same `grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3` layout
 * `HospitalListingPage.tsx` already uses, so one hospital is a normal single grid cell and several simply flow into
 * more cells. No standalone address or hardcoded copy beside the card(s). Renders nothing when no (active) hospital
 * is assigned.
 */
export function TreatmentHospital({
  treatmentName,
  hospitals,
}: {
  treatmentName: string;
  hospitals: PublicTreatmentDetail["hospitals"];
}) {
  if (hospitals.length === 0) return null;

  return (
    <section aria-labelledby="treatment-hospital-heading" className="public-container py-8 sm:py-10 lg:pr-125">
      <h2 id="treatment-hospital-heading" className="text-2xl font-bold text-slate-900 sm:text-[1.75rem]">
        Where {treatmentName} Is Available
      </h2>

      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {hospitals.map((h) => (
          <HospitalCard key={h.id} hospital={h} />
        ))}
      </div>
    </section>
  );
}

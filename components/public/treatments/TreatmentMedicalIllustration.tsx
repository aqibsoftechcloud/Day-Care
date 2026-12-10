import type { PublicTreatmentDetail } from "@/lib/public/treatments";
import { ContentImages } from "@/components/public/shared/ContentImages";

type TreatmentMedicalIllustrationProps = {
  detail: PublicTreatmentDetail;
};

/**
 * The treatment's Content Images (`content_images`), shown directly beneath the Overview article. This is the ONLY
 * place a treatment's content images appear: the hero uses `hero_image` and the listing cards use `card_icon`, each
 * a separate field, so changing one never changes the others. Renders nothing when there are no content images.
 */
export function TreatmentMedicalIllustration({ detail }: TreatmentMedicalIllustrationProps) {
  if (detail.contentImages.length === 0) return null;

  return (
    <section className="public-container pb-8 sm:pb-10 lg:pr-125">
      <ContentImages images={detail.contentImages} alt={detail.name} />
    </section>
  );
}

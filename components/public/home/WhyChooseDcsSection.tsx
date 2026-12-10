import { SectionHeader } from "@/components/public/shared/SectionHeader";
import { getCachedPublicHomepageIconComponents, getCachedRenderableIconsForValues } from "@/lib/public/homepage-icons";
import { applyCityToken } from "@/lib/public/homepage-settings";
import type { HomepageIconValue } from "@/types/homepage-icon-settings";
import type { HomepageSectionOf } from "@/types/homepage-settings";
import { HomepageIconGlyph } from "./HomepageIconGlyph";

type WhyChooseDcsSectionProps = {
  /** The already-resolved city id from the root resolver (`null` on the nationwide `/` homepage) — never re-derived here. Used to resolve the built-in cards' icons from Homepage Icons (global + per-city overrides). */
  currentCityId: number | null;
  cityName?: string | null;
  /** Heading, description and the cards themselves come from Homepage Management. */
  content: HomepageSectionOf<"why_choose">;
};

/**
 * Why Choose Us. The cards are CMS-managed (Admin → Homepage Management). A
 * card with an `icon_key` is one of the four built-in cards and keeps reading
 * its icon from the Homepage Icons module, so existing global and per-city
 * icon overrides keep working; a card the admin added carries its own icon.
 * Renders nothing when every card is disabled/removed.
 */
export async function WhyChooseDcsSection({ currentCityId, cityName = null, content }: WhyChooseDcsSectionProps) {
  const cards = content.cards.filter((card) => card.enabled);

  if (cards.length === 0) {
    return null;
  }

  const ownIconValues = cards.flatMap((card) => (card.icon_key === null && card.icon ? [card.icon] : []));
  const [icons, ownIcons] = await Promise.all([
    getCachedPublicHomepageIconComponents(currentCityId),
    ownIconValues.length > 0 ? getCachedRenderableIconsForValues(JSON.stringify(ownIconValues satisfies HomepageIconValue[])) : Promise.resolve([]),
  ]);

  let ownIconIndex = 0;

  return (
    <section aria-labelledby="why-dcs-heading" className="public-container py-16 sm:py-20 lg:py-24">
      <SectionHeader
        eyebrow={applyCityToken(content.eyebrow, cityName)}
        title={applyCityToken(content.title, cityName)}
        headingId="why-dcs-heading"
        description={applyCityToken(content.description, cityName) || undefined}
        align="center"
      />

      <div className="mt-10 grid grid-cols-1 gap-5 sm:mt-12 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const icon = card.icon_key !== null ? icons[card.icon_key] : card.icon ? ownIcons[ownIconIndex++] : undefined;
          return (
            <div
              key={card.id}
              className="flex flex-col gap-4 rounded-(--public-radius-card) border border-slate-200 bg-white p-6 shadow-xs transition-shadow hover:shadow-lg"
            >
              {icon && (
                <span className="flex size-12 items-center justify-center rounded-2xl border border-(--color-icon-border) bg-(--color-icon-background) text-(--color-icon-foreground)">
                  <HomepageIconGlyph icon={icon} className="size-6" />
                </span>
              )}
              <div>
                <h3 className="text-base font-bold text-slate-900">{applyCityToken(card.title, cityName)}</h3>
                {card.description && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{applyCityToken(card.description, cityName)}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

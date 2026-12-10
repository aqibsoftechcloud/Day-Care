"use client";

import Link from "next/link";
import type { HomepageBannerOption, HomepageHero, HomepageSettings } from "@/types/homepage-settings";
import { AreaField, CARD, LinkField, TextField } from "./shared";
import { HeroImageEditor } from "./HeroImageEditor";

type HeroTabProps = {
  settings: HomepageSettings;
  bannerOptions: HomepageBannerOption[];
  disabled: boolean;
  onChange: (partial: Partial<HomepageSettings>) => void;
};

/** Hero copy, buttons and which Banners entry is the nationwide background. Images themselves are uploaded in Banners. */
export function HeroTab({ settings, bannerOptions, disabled, onChange }: HeroTabProps) {
  const { hero } = settings;

  function patchHero(partial: Partial<HomepageHero>) {
    onChange({ hero: { ...hero, ...partial } });
  }

  return (
    <div className="flex flex-col gap-4">
      <section className={CARD}>
        <h2 className="text-subtitle text-foreground">Hero text</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id="hero-eyebrow" label="Eyebrow (nationwide homepage) *" value={hero.eyebrow} max={100} disabled={disabled} onChange={(eyebrow) => patchHero({ eyebrow })} />
          <TextField
            id="hero-city-eyebrow"
            label="Eyebrow (city homepages) *"
            value={hero.city_eyebrow}
            max={100}
            disabled={disabled}
            hint={
              <>
                <code>{"{city}"}</code> becomes the city name.
              </>
            }
            onChange={(city_eyebrow) => patchHero({ city_eyebrow })}
          />
          <div className="md:col-span-2">
            <TextField
              id="hero-heading"
              label="Heading"
              value={hero.heading}
              max={200}
              disabled={disabled}
              placeholder="Leave empty to use the banner name"
              hint="Empty = the selected banner's name, otherwise the brand name (with the city on city homepages)."
              onChange={(heading) => patchHero({ heading })}
            />
          </div>
          <div className="md:col-span-2">
            <AreaField id="hero-description" label="Description" value={hero.description} max={500} disabled={disabled} onChange={(description) => patchHero({ description })} />
          </div>
        </div>
      </section>

      <section className={CARD}>
        <h2 className="text-subtitle text-foreground">Buttons</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id="hero-primary-label" label="Primary button label *" value={hero.primary_label} max={60} disabled={disabled} onChange={(primary_label) => patchHero({ primary_label })} />
          <LinkField id="hero-primary-url" label="Primary button link" value={hero.primary_url} disabled={disabled} hint="Empty = Contact Us." onChange={(primary_url) => patchHero({ primary_url })} />
          <TextField id="hero-secondary-label" label="Secondary button label *" value={hero.secondary_label} max={60} disabled={disabled} onChange={(secondary_label) => patchHero({ secondary_label })} />
          <LinkField id="hero-secondary-url" label="Secondary button link" value={hero.secondary_url} disabled={disabled} hint="Empty = the Doctors listing." onChange={(secondary_url) => patchHero({ secondary_url })} />
        </div>
      </section>

      <section className={CARD}>
        <h2 className="text-subtitle text-foreground">Hero images</h2>
        <p className="text-body-sm text-muted-foreground">
          Each image can be an uploaded file, an external image URL, or an existing banner from{" "}
          <Link href="/dcs-panel/banners" className="underline">
            Banners
          </Link>
          . Only the selected source is used; the others stay saved. If no mobile image is set, the desktop image is used on mobile. These images apply to the{" "}
          <strong>nationwide</strong> homepage only — each city homepage always uses its own city&apos;s banner.
        </p>
        <HeroImageEditor
          kind="desktop"
          config={hero.desktop_image}
          onConfigChange={(partial) => patchHero({ desktop_image: { ...hero.desktop_image, ...partial } })}
          bannerId={settings.hero_banner_id}
          onBannerChange={(hero_banner_id) => onChange({ hero_banner_id })}
          bannerOptions={bannerOptions}
          disabled={disabled}
        />
        <HeroImageEditor
          kind="mobile"
          config={hero.mobile_image}
          onConfigChange={(partial) => patchHero({ mobile_image: { ...hero.mobile_image, ...partial } })}
          bannerId={hero.mobile_image.banner_id}
          onBannerChange={(banner_id) => patchHero({ mobile_image: { ...hero.mobile_image, banner_id } })}
          bannerOptions={bannerOptions}
          disabled={disabled}
        />
      </section>
    </div>
  );
}

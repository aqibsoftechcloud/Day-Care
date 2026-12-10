"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  HOMEPAGE_LIMIT_MAX,
  HOMEPAGE_SECTION_LABELS,
  HOMEPAGE_SECTION_SOURCES,
  HOMEPAGE_STATS_METRIC_KEYS,
  MAX_HOSPITAL_BULLETS,
  type HomepageSection,
  type HomepageSettings,
} from "@/types/homepage-settings";
import { AreaField, CARD, LimitField, LinkField, move, RowTools, TextField } from "./shared";

const CITY_TOKEN_HINT = (
  <>
    <code>{"{city}"}</code> becomes the city name on city homepages.
  </>
);

type SectionsTabProps = {
  settings: HomepageSettings;
  disabled: boolean;
  onChange: (sections: HomepageSection[]) => void;
};

function SectionFields({ section, disabled, onPatch }: { section: HomepageSection; disabled: boolean; onPatch: (partial: Partial<HomepageSection>) => void }) {
  const id = (name: string) => `${section.key}-${name}`;

  switch (section.key) {
    case "stats":
      return (
        <div className="flex flex-col gap-3">
          <FieldDescription>Counts are real totals from your content. A metric with a count of zero is always hidden.</FieldDescription>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {HOMEPAGE_STATS_METRIC_KEYS.map((metric) => (
              <label key={metric} className="flex items-center gap-2 text-sm capitalize">
                <Switch
                  checked={section.metrics[metric]}
                  disabled={disabled}
                  onCheckedChange={(checked) => onPatch({ metrics: { ...section.metrics, [metric]: checked } } as Partial<HomepageSection>)}
                />
                {metric}
              </label>
            ))}
          </div>
        </div>
      );

    case "specialized_care":
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <TextField id={id("title")} label="Heading *" value={section.title} max={200} disabled={disabled} onChange={(title) => onPatch({ title })} />
          </div>
          <div className="md:col-span-2">
            <AreaField id={id("description")} label="Description" value={section.description} max={500} disabled={disabled} onChange={(description) => onPatch({ description })} />
          </div>
          <TextField id={id("tab-specialities")} label="Specialities tab label *" value={section.tab_specialities} max={40} disabled={disabled} onChange={(tab_specialities) => onPatch({ tab_specialities })} />
          <TextField id={id("tab-treatments")} label="Treatments tab label *" value={section.tab_treatments} max={40} disabled={disabled} onChange={(tab_treatments) => onPatch({ tab_treatments })} />
          <LimitField id={id("limit")} value={section.limit} max={HOMEPAGE_LIMIT_MAX.specialized_care} defaultCount="11" disabled={disabled} onChange={(limit) => onPatch({ limit })} />
        </div>
      );

    case "hospitals":
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id={id("eyebrow")} label="Eyebrow (nationwide homepage) *" value={section.eyebrow} max={100} disabled={disabled} onChange={(eyebrow) => onPatch({ eyebrow })} />
          <TextField id={id("city-eyebrow")} label="Eyebrow (city homepages) *" value={section.city_eyebrow} max={100} disabled={disabled} hint={CITY_TOKEN_HINT} onChange={(city_eyebrow) => onPatch({ city_eyebrow })} />
          <div className="md:col-span-2">
            <AreaField id={id("title")} label="Heading *" value={section.title} max={200} rows={2} disabled={disabled} hint="Press Enter once to choose where the heading breaks onto a second line." onChange={(title) => onPatch({ title })} />
          </div>
          <div className="md:col-span-2">
            <AreaField id={id("description")} label="Description" value={section.description} max={500} disabled={disabled} onChange={(description) => onPatch({ description })} />
          </div>
          <div className="flex flex-col gap-2 md:col-span-2">
            <FieldLabel>Bullet points</FieldLabel>
            {section.bullets.map((bullet, index) => (
              <div key={index} className="grid grid-cols-[1fr_auto] gap-2">
                <Input
                  aria-label={`Bullet ${index + 1}`}
                  value={bullet}
                  maxLength={100}
                  disabled={disabled}
                  onChange={(e) => onPatch({ bullets: section.bullets.map((b, i) => (i === index ? e.target.value : b)) })}
                />
                <div className="flex items-center gap-1">
                  <RowTools index={index} count={section.bullets.length} disabled={disabled} label="bullet" onMove={(d) => onPatch({ bullets: move(section.bullets, index, d) })} onRemove={() => onPatch({ bullets: section.bullets.filter((_, i) => i !== index) })} />
                </div>
              </div>
            ))}
            {section.bullets.length < MAX_HOSPITAL_BULLETS && (
              <div>
                <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => onPatch({ bullets: [...section.bullets, ""] })}>
                  <Plus className="size-4" aria-hidden="true" /> Add bullet
                </Button>
              </div>
            )}
          </div>
          <TextField id={id("cta-label")} label="Button label *" value={section.cta_label} max={60} disabled={disabled} onChange={(cta_label) => onPatch({ cta_label })} />
          <LinkField id={id("cta-url")} label="Button link" value={section.cta_url} disabled={disabled} onChange={(cta_url) => onPatch({ cta_url })} />
          <LimitField id={id("limit")} value={section.limit} max={HOMEPAGE_LIMIT_MAX.hospitals} defaultCount="8 on city pages, one listing page nationwide" disabled={disabled} onChange={(limit) => onPatch({ limit })} />
        </div>
      );

    case "doctors":
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id={id("eyebrow")} label="Eyebrow *" value={section.eyebrow} max={100} disabled={disabled} hint={CITY_TOKEN_HINT} onChange={(eyebrow) => onPatch({ eyebrow })} />
          <TextField id={id("title")} label="Heading *" value={section.title} max={200} disabled={disabled} onChange={(title) => onPatch({ title })} />
          <div className="md:col-span-2">
            <AreaField id={id("description")} label="Description" value={section.description} max={500} disabled={disabled} onChange={(description) => onPatch({ description })} />
          </div>
          <TextField id={id("cta-label")} label="Button label *" value={section.cta_label} max={60} disabled={disabled} onChange={(cta_label) => onPatch({ cta_label })} />
          <LinkField id={id("cta-url")} label="Button link" value={section.cta_url} disabled={disabled} onChange={(cta_url) => onPatch({ cta_url })} />
          <LimitField id={id("limit")} value={section.limit} max={HOMEPAGE_LIMIT_MAX.doctors} defaultCount="8" disabled={disabled} onChange={(limit) => onPatch({ limit })} />
        </div>
      );

    case "why_choose":
      return (
        <p className="text-body-sm text-muted-foreground">
          The heading, description and cards for this section are edited in the <strong>Why Choose Us</strong> tab.
        </p>
      );

    case "testimonials":
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id={id("title")} label="Heading *" value={section.title} max={200} disabled={disabled} onChange={(title) => onPatch({ title })} />
          <TextField id={id("tag")} label="Tag line" value={section.tag} max={60} disabled={disabled} hint="Small coloured text under the heading. Clear it to hide it." onChange={(tag) => onPatch({ tag })} />
          <LimitField id={id("limit")} value={section.limit} max={HOMEPAGE_LIMIT_MAX.testimonials} defaultCount="8" disabled={disabled} onChange={(limit) => onPatch({ limit })} />
        </div>
      );

    case "blogs":
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id={id("eyebrow")} label="Eyebrow *" value={section.eyebrow} max={100} disabled={disabled} hint={CITY_TOKEN_HINT} onChange={(eyebrow) => onPatch({ eyebrow })} />
          <TextField id={id("title")} label="Heading *" value={section.title} max={200} disabled={disabled} onChange={(title) => onPatch({ title })} />
          <div className="md:col-span-2">
            <AreaField id={id("description")} label="Description" value={section.description} max={500} disabled={disabled} onChange={(description) => onPatch({ description })} />
          </div>
          <LimitField id={id("limit")} value={section.limit} max={HOMEPAGE_LIMIT_MAX.blogs} defaultCount="6" disabled={disabled} onChange={(limit) => onPatch({ limit })} />
        </div>
      );

    case "final_cta":
      return (
        <div className="grid gap-4">
          <TextField id={id("title")} label="Heading *" value={section.title} max={200} disabled={disabled} onChange={(title) => onPatch({ title })} />
          <AreaField id={id("description")} label="Description" value={section.description} max={500} disabled={disabled} onChange={(description) => onPatch({ description })} />
          <FieldDescription>The form itself (its title, fields and button) is managed in Consultation Form Settings.</FieldDescription>
        </div>
      );

    case "locations":
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id={id("eyebrow")} label="Eyebrow *" value={section.eyebrow} max={100} disabled={disabled} onChange={(eyebrow) => onPatch({ eyebrow })} />
          <TextField id={id("title")} label="Heading *" value={section.title} max={200} disabled={disabled} onChange={(title) => onPatch({ title })} />
          <div className="md:col-span-2">
            <AreaField id={id("description")} label="Description" value={section.description} max={500} disabled={disabled} onChange={(description) => onPatch({ description })} />
          </div>
        </div>
      );

    case "faq":
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id={id("eyebrow")} label="Eyebrow *" value={section.eyebrow} max={100} disabled={disabled} onChange={(eyebrow) => onPatch({ eyebrow })} />
          <TextField id={id("title")} label="Heading *" value={section.title} max={200} disabled={disabled} onChange={(title) => onPatch({ title })} />
          <div className="md:col-span-2">
            <AreaField id={id("description")} label="Description" value={section.description} max={500} disabled={disabled} onChange={(description) => onPatch({ description })} />
          </div>
          <LimitField id={id("limit")} value={section.limit} max={HOMEPAGE_LIMIT_MAX.faq} defaultCount="8" disabled={disabled} onChange={(limit) => onPatch({ limit })} />
        </div>
      );
  }
}

/** The ordered list of homepage sections (below the Hero): show/hide, reorder with the up/down controls, and edit each section's copy. */
export function SectionsTab({ settings, disabled, onChange }: SectionsTabProps) {
  const [open, setOpen] = useState<string | null>(null);
  const { sections } = settings;

  function patchSection(index: number, partial: Partial<HomepageSection>) {
    onChange(sections.map((section, i) => (i === index ? ({ ...section, ...partial } as HomepageSection) : section)));
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-body-sm text-muted-foreground">
        The Hero is always first. Use the arrows to reorder the sections below it and the switch to show or hide one. A section with nothing to show (for example no
        active doctors) stays hidden on the site even when enabled.
      </p>

      {sections.map((section, index) => {
        const source = HOMEPAGE_SECTION_SOURCES[section.key];
        const expanded = open === section.key;
        return (
          <section key={section.key} className={CARD}>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                aria-expanded={expanded}
                aria-controls={`homepage-section-${section.key}`}
                onClick={() => setOpen(expanded ? null : section.key)}
              >
                {expanded ? <ChevronDown className="size-4 shrink-0" aria-hidden="true" /> : <ChevronRight className="size-4 shrink-0" aria-hidden="true" />}
                <span className="text-subtitle text-foreground">{HOMEPAGE_SECTION_LABELS[section.key]}</span>
                <span className="text-body-sm text-muted-foreground">#{index + 1}</span>
              </button>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={section.enabled} disabled={disabled} aria-label={`Show ${HOMEPAGE_SECTION_LABELS[section.key]}`} onCheckedChange={(enabled) => patchSection(index, { enabled })} />
                {section.enabled ? "Shown" : "Hidden"}
              </label>
              <RowTools index={index} count={sections.length} disabled={disabled} label={HOMEPAGE_SECTION_LABELS[section.key]} onMove={(delta) => onChange(move(sections, index, delta))} />
            </div>

            {expanded && (
              <div id={`homepage-section-${section.key}`} className="flex flex-col gap-4 border-t border-border pt-4">
                {source && (
                  <p className="text-body-sm text-muted-foreground">
                    Items shown here are managed in{" "}
                    <Link href={source.href} className="underline">
                      {source.label}
                    </Link>
                    .
                  </p>
                )}
                <SectionFields section={section} disabled={disabled} onPatch={(partial) => patchSection(index, partial)} />
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}


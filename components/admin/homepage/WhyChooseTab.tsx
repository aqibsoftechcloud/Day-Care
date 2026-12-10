"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { IconPicker } from "@/components/admin/homepage-icons/IconPicker";
import { MAX_WHY_CHOOSE_CARDS, type HomepageSectionOf, type HomepageSettings, type WhyChooseCard } from "@/types/homepage-settings";
import { AreaField, CARD, move, RowTools, TextField } from "./shared";

type WhyChooseSection = HomepageSectionOf<"why_choose">;

type WhyChooseTabProps = {
  settings: HomepageSettings;
  disabled: boolean;
  onChange: (section: WhyChooseSection) => void;
};

function newCardId(): string {
  return `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Why Choose Us: section copy plus add / edit / delete / reorder / enable for every card. */
export function WhyChooseTab({ settings, disabled, onChange }: WhyChooseTabProps) {
  const section = settings.sections.find((s): s is WhyChooseSection => s.key === "why_choose");
  if (!section) return null;

  const { cards } = section;

  function patchSection(partial: Partial<WhyChooseSection>) {
    onChange({ ...section!, ...partial });
  }
  function patchCard(index: number, partial: Partial<WhyChooseCard>) {
    patchSection({ cards: cards.map((card, i) => (i === index ? { ...card, ...partial } : card)) });
  }

  return (
    <div className="flex flex-col gap-4">
      <section className={CARD}>
        <h2 className="text-subtitle text-foreground">Section text</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id="why-eyebrow" label="Eyebrow *" value={section.eyebrow} max={100} disabled={disabled} onChange={(eyebrow) => patchSection({ eyebrow })} />
          <TextField id="why-title" label="Heading *" value={section.title} max={200} disabled={disabled} onChange={(title) => patchSection({ title })} />
          <div className="md:col-span-2">
            <AreaField id="why-description" label="Description" value={section.description} max={500} disabled={disabled} onChange={(description) => patchSection({ description })} />
          </div>
        </div>
      </section>

      {cards.map((card, index) => (
        <section key={card.id} className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-subtitle text-foreground">Card {index + 1}</h2>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={card.enabled} disabled={disabled} aria-label={`Show card ${index + 1}`} onCheckedChange={(enabled) => patchCard(index, { enabled })} />
                {card.enabled ? "Shown" : "Hidden"}
              </label>
              <RowTools
                index={index}
                count={cards.length}
                disabled={disabled}
                label={`card ${index + 1}`}
                onMove={(delta) => patchSection({ cards: move(cards, index, delta) })}
                onRemove={() => patchSection({ cards: cards.filter((_, i) => i !== index) })}
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <TextField id={`why-card-${index}-title`} label="Heading *" value={card.title} max={100} disabled={disabled} onChange={(title) => patchCard(index, { title })} />
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Icon</span>
              {card.icon_key !== null ? (
                <div className="flex flex-col gap-2 text-body-sm text-muted-foreground">
                  <p>
                    This card&apos;s icon comes from{" "}
                    <Link href="/dcs-panel/homepage-icons" className="underline">
                      Homepage Icons
                    </Link>{" "}
                    (global and per-city icons keep working).
                  </p>
                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={disabled}
                      onClick={() => patchCard(index, { icon_key: null, icon: { type: "lucide", name: "Stethoscope" } })}
                    >
                      Choose a custom icon for this card
                    </Button>
                  </div>
                </div>
              ) : (
                <IconPicker id={`why-card-${index}-icon`} value={card.icon ?? { type: "lucide", name: "Stethoscope" }} disabled={disabled} onChange={(icon) => patchCard(index, { icon })} />
              )}
            </div>
            <div className="md:col-span-2">
              <AreaField id={`why-card-${index}-description`} label="Description" value={card.description} max={300} disabled={disabled} onChange={(description) => patchCard(index, { description })} />
            </div>
          </div>
        </section>
      ))}

      {cards.length < MAX_WHY_CHOOSE_CARDS && (
        <div>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() =>
              patchSection({
                cards: [...cards, { id: newCardId(), title: "New card", description: "", enabled: true, icon_key: null, icon: { type: "lucide", name: "Stethoscope" } }],
              })
            }
          >
            <Plus className="size-4" aria-hidden="true" /> Add card
          </Button>
        </div>
      )}
      {cards.length === 0 && <p className="text-body-sm text-muted-foreground">With no cards, the Why Choose Us section is hidden on the site.</p>}
    </div>
  );
}

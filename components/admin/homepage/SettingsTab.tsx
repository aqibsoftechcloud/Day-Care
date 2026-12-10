"use client";

import Link from "next/link";
import type { HomepageSettings } from "@/types/homepage-settings";
import { AreaField, CARD, TextField } from "./shared";

type SettingsTabProps = {
  settings: HomepageSettings;
  disabled: boolean;
  onChange: (partial: Partial<HomepageSettings>) => void;
};

/** Header wordmark + homepage SEO. */
export function SettingsTab({ settings, disabled, onChange }: SettingsTabProps) {
  const { wordmark } = settings;

  return (
    <div className="flex flex-col gap-4">
      <section className={CARD}>
        <h2 className="text-subtitle text-foreground">Header logo text</h2>
        <p className="text-body-sm text-muted-foreground">
          The two-tone wordmark in the site header (desktop, mobile bar and mobile menu) on every page. The second part uses the header accent colour, with no space between the
          parts. The footer&apos;s brand text is managed separately in{" "}
          <Link href="/dcs-panel/footer-settings" className="underline">
            Footer Settings
          </Link>
          .
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id="wordmark-primary" label="Text *" value={wordmark.primary} max={40} disabled={disabled} onChange={(primary) => onChange({ wordmark: { ...wordmark, primary } })} />
          <TextField id="wordmark-accent" label="Accent text" value={wordmark.accent} max={40} disabled={disabled} onChange={(accent) => onChange({ wordmark: { ...wordmark, accent } })} />
        </div>
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-3">
          <span className="text-xs text-muted-foreground">Preview</span>
          <p className="text-xl font-black tracking-tight">
            {wordmark.primary}
            <span className="text-primary">{wordmark.accent}</span>
          </p>
        </div>
      </section>

      <section className={CARD}>
        <h2 className="text-subtitle text-foreground">Homepage SEO</h2>
        <p className="text-body-sm text-muted-foreground">
          Used for the nationwide homepage (<code>/</code>). Leave all three empty to keep the site-wide defaults.
        </p>
        <TextField
          id="seo-title"
          label="Title"
          value={settings.seo_title}
          max={255}
          disabled={disabled}
          hint={`${settings.seo_title.length}/255 — around 60 characters displays fully in search results.`}
          onChange={(seo_title) => onChange({ seo_title })}
        />
        <AreaField
          id="seo-description"
          label="Description"
          value={settings.seo_description}
          max={500}
          disabled={disabled}
          hint={`${settings.seo_description.length}/500 — around 155 characters displays fully in search results.`}
          onChange={(seo_description) => onChange({ seo_description })}
        />
        <TextField id="seo-keywords" label="Keywords" value={settings.seo_keywords} max={500} disabled={disabled} hint="Comma separated." onChange={(seo_keywords) => onChange({ seo_keywords })} />
      </section>
    </div>
  );
}

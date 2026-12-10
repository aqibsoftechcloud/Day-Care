"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { discardHomepageDraft, getHomepageSettings, publishHomepage, saveHomepageDraft } from "@/lib/api/homepage-settings";
import { notify } from "@/lib/toast";
import { cloneDefaultHomepageSettings, type HomepageAdminState, type HomepageSettings } from "@/types/homepage-settings";
import { updateHomepageSettingsSchema } from "@/validators/homepage-settings.validator";
import { HeroTab } from "./HeroTab";
import { SectionsTab } from "./SectionsTab";
import { SettingsTab } from "./SettingsTab";
import { SELECT_CLASS } from "./shared";
import { WhyChooseTab } from "./WhyChooseTab";

const homepageSettingsKeys = { all: ["homepage-settings"] as const };

type ManagerProps = { canUpdate: boolean; canPublish: boolean };

function StatusBanner({ state, dirty }: { state: HomepageAdminState; dirty: boolean }) {
  let tone = "border-border bg-card text-foreground";
  let message: string;

  if (dirty) {
    tone = "border-amber-300 bg-amber-50 text-amber-900";
    message = "You have unsaved edits. Save the draft to keep them (and to preview them).";
  } else if (state.has_draft && state.draft_differs) {
    tone = "border-amber-300 bg-amber-50 text-amber-900";
    message = "Draft saved — these changes are NOT live yet. Preview them, then publish.";
  } else if (state.has_draft) {
    message = "A draft is saved and identical to the live homepage.";
  } else if (state.has_published) {
    tone = "border-emerald-300 bg-emerald-50 text-emerald-900";
    message = "This is the live homepage. Edit and save to start a draft; nothing changes on the site until you publish.";
  } else {
    message = "Nothing has been customised yet — the site is using the built-in default homepage. Edit and save to start a draft; nothing changes until you publish.";
  }

  return (
    <div role="status" className={`rounded-xl border px-4 py-3 text-sm ${tone}`}>
      {message}
    </div>
  );
}

/** Homepage Management: draft → preview → publish workflow around the settings editor. */
export function HomepageManager({ canUpdate, canPublish }: ManagerProps) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<HomepageSettings | null>(null);
  const [previewCity, setPreviewCity] = useState("");

  const query = useQuery({ queryKey: homepageSettingsKeys.all, queryFn: () => getHomepageSettings() });

  // Render-time state adjustment instead of an effect — same shape as the other settings pages. Resets the form to
  // whatever the server last returned (initial load, after save / publish / discard).
  const [loaded, setLoaded] = useState<HomepageAdminState | null>(null);
  if (query.data && loaded !== query.data) {
    setLoaded(query.data);
    setForm(query.data.settings);
  }

  function applyServerState(response: HomepageAdminState) {
    queryClient.setQueryData(homepageSettingsKeys.all, { success: true, ...response });
  }

  const saveMutation = useMutation({
    mutationFn: (settings: HomepageSettings) => saveHomepageDraft(settings),
    onSuccess: (response) => {
      notify.success("Draft saved. The live site is unchanged until you publish.");
      applyServerState(response);
    },
    onError: (error) => notify.apiError(error, "Failed to save the draft."),
  });

  const publishMutation = useMutation({
    mutationFn: () => publishHomepage(),
    onSuccess: (response) => {
      notify.success("Homepage published. The changes are now live.");
      applyServerState(response);
    },
    onError: (error) => notify.apiError(error, "Failed to publish."),
  });

  const discardMutation = useMutation({
    mutationFn: () => discardHomepageDraft(),
    onSuccess: (response) => {
      notify.success("Draft discarded.");
      applyServerState(response);
    },
    onError: (error) => notify.apiError(error, "Failed to discard the draft."),
  });

  const dirty = useMemo(() => Boolean(form && loaded && JSON.stringify(form) !== JSON.stringify(loaded.settings)), [form, loaded]);

  const issues = useMemo(() => {
    if (!form) return [];
    const result = updateHomepageSettingsSchema.safeParse(form);
    return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join(" › ")}: ${issue.message}`);
  }, [form]);

  if (query.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card py-20 text-body text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading…
      </div>
    );
  }

  if (query.isError || !loaded || !form) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        Couldn&apos;t load the homepage settings.
      </div>
    );
  }

  const busy = saveMutation.isPending || publishMutation.isPending || discardMutation.isPending;
  const disabled = !canUpdate || busy;
  const previewHref = previewCity ? `/preview/home?city=${encodeURIComponent(previewCity)}` : "/preview/home";

  function patch(partial: Partial<HomepageSettings>) {
    setForm((current) => (current ? { ...current, ...partial } : current));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <div className="w-full sm:w-64">
          <select aria-label="Preview as" className={SELECT_CLASS} value={previewCity} onChange={(e) => setPreviewCity(e.target.value)}>
            <option value="">Preview: nationwide homepage</option>
            {loaded.preview_cities.map((city) => (
              <option key={city.seo_url} value={city.seo_url}>
                Preview: {city.name} homepage
              </option>
            ))}
          </select>
        </div>
        <Button asChild variant="outline" disabled={dirty}>
          <a href={previewHref} target="_blank" rel="noopener noreferrer" aria-disabled={dirty}>
            <ExternalLink className="size-4" aria-hidden="true" /> Preview draft
          </a>
        </Button>

        {canUpdate && loaded.has_draft && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" disabled={busy}>
                Discard draft
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Discard unpublished changes?</AlertDialogTitle>
                <AlertDialogDescription>
                  The saved draft is deleted and the editor goes back to the live homepage. The live site is not affected. This can&apos;t be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep draft</AlertDialogCancel>
                <AlertDialogAction onClick={() => discardMutation.mutate()}>Discard draft</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}

        {canUpdate && (
          <Button variant="outline" disabled={disabled} onClick={() => setForm(cloneDefaultHomepageSettings())}>
            Load built-in defaults
          </Button>
        )}

        {canUpdate && (
          <Button onClick={() => form && saveMutation.mutate(form)} disabled={busy || issues.length > 0 || !dirty}>
            {saveMutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {saveMutation.isPending ? "Saving…" : "Save draft"}
          </Button>
        )}

        {canPublish && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={busy || dirty || !loaded.has_draft || !loaded.draft_differs}>
                {publishMutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                {publishMutation.isPending ? "Publishing…" : "Publish"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Publish the saved draft?</AlertDialogTitle>
                <AlertDialogDescription>
                  The draft replaces the live homepage on both the nationwide and city homepages immediately. Preview it first if you haven&apos;t.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => publishMutation.mutate()}>Publish now</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      <StatusBanner state={loaded} dirty={dirty} />

      {issues.length > 0 && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <ul className="list-disc pl-5">
            {issues.map((message, i) => (
              <li key={i}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      <Tabs defaultValue="sections">
        <TabsList>
          <TabsTrigger value="sections">Sections</TabsTrigger>
          <TabsTrigger value="hero">Hero</TabsTrigger>
          <TabsTrigger value="why">Why Choose Us</TabsTrigger>
          <TabsTrigger value="branding">Logo &amp; SEO</TabsTrigger>
        </TabsList>

        <TabsContent value="sections" className="mt-4">
          <SectionsTab settings={form} disabled={disabled} onChange={(sections) => patch({ sections })} />
        </TabsContent>
        <TabsContent value="hero" className="mt-4">
          <HeroTab settings={form} bannerOptions={loaded.banner_options} disabled={disabled} onChange={patch} />
        </TabsContent>
        <TabsContent value="why" className="mt-4">
          <WhyChooseTab
            settings={form}
            disabled={disabled}
            onChange={(section) => patch({ sections: form.sections.map((existing) => (existing.key === "why_choose" ? section : existing)) })}
          />
        </TabsContent>
        <TabsContent value="branding" className="mt-4">
          <SettingsTab settings={form} disabled={disabled} onChange={patch} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

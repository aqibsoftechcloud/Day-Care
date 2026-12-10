"use client";

import { useEffect, useMemo, useState } from "react";
import { FileUploadArea } from "@/components/admin/FileUploadArea";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { checkHeroImageDimensions, HERO_IMAGE_GUIDANCE, isValidHeroImageUrl } from "@/lib/hero-image";
import { checkIconDimensions, ICON_IMAGE_GUIDANCE } from "@/lib/entity-images";
import { cn } from "@/lib/utils";

// Mirrors lib/upload (ALLOWED_IMAGE_MIME_TYPES / MAX_IMAGE_FILE_SIZE_BYTES, which pull in server-only code) — the server enforces the real rules; this is only for instant feedback.
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const IMAGE_ACCEPT = ALLOWED_MIME_TYPES.join(",");

/** What the admin has chosen for one hero image. Switching `mode` never discards the other source's value. */
export type HeroImageFieldState = {
  mode: "upload" | "url";
  file: File | null;
  url: string;
  /** The admin removed the stored image. */
  removed: boolean;
};

export const EMPTY_HERO_IMAGE_STATE: HeroImageFieldState = { mode: "upload", file: null, url: "", removed: false };

/** Starting state for a form: an already-stored external URL opens on the URL tab, everything else on Upload. */
export function initialHeroImageState(current: string | null | undefined): HeroImageFieldState {
  const value = current?.trim();
  return value && value.startsWith("https://") ? { mode: "url", file: null, url: value, removed: false } : { ...EMPTY_HERO_IMAGE_STATE };
}

/**
 * What to send to the API for this field: a File (upload), a string (external URL), `null` (remove the stored image) or
 * `undefined` (leave it untouched).
 */
export function heroImageSubmitValue(state: HeroImageFieldState, current: string | null | undefined): File | string | null | undefined {
  if (state.mode === "upload") {
    if (state.file) return state.file;
  } else {
    const url = state.url.trim();
    if (url) return url === current?.trim() ? undefined : url;
  }
  return state.removed ? null : undefined;
}

/** A form-level problem with this field (invalid URL, or required but empty), or null. */
export function heroImageError(state: HeroImageFieldState, current: string | null | undefined, required = false): string | null {
  const url = state.url.trim();
  if (state.mode === "url" && url && !isValidHeroImageUrl(url)) {
    return "Enter a valid https:// image URL (no localhost, IP addresses or embedded credentials).";
  }
  if (required) {
    const hasNew = state.mode === "upload" ? Boolean(state.file) : Boolean(url);
    const hasStored = Boolean(current?.trim()) && !state.removed;
    if (!hasNew && !hasStored) return "An image is required — upload one or paste an image URL.";
  }
  return null;
}

type HeroImageFieldProps = {
  id: string;
  label: string;
  /** One line under the label explaining where this image is shown. */
  description?: string;
  /** The currently stored value (upload path or external URL), or null. */
  current: string | null | undefined;
  state: HeroImageFieldState;
  onChange: (state: HeroImageFieldState) => void;
  disabled?: boolean;
  /**
   * `desktop` shows the 1920 × 600 (16:5) standard and warns about other sizes; `none` shows no size guidance (used for
   * images that are not full-width hero banners, e.g. a mobile crop or an image shown inside page content); `icon`
   * shows the square 512 × 512 icon guidance with a small preview.
   */
  guidance?: "desktop" | "icon" | "none";
  required?: boolean;
  /** Hide the Remove action for images the API requires. */
  allowRemove?: boolean;
  /** A form-level message (e.g. "required" after a failed submit). */
  error?: string | null;
};

/**
 * One hero image slot, the same everywhere a hero image is managed: upload from the device OR paste an external image
 * URL, a live preview, replace / remove, the recommended size, and a NON-BLOCKING warning when the chosen image's
 * dimensions differ from the standard (it will be cropped, never stretched). State is owned by the form (see
 * `heroImageSubmitValue`), so switching between Upload and URL never loses the other value.
 */
export function HeroImageField({
  id,
  label,
  description,
  current,
  state,
  onChange,
  disabled,
  guidance = "desktop",
  required = false,
  allowRemove = true,
  error = null,
}: HeroImageFieldProps) {
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [size, setSize] = useState<{ src: string; width: number; height: number } | null>(null);

  const fileUrl = useMemo(() => (state.file ? URL.createObjectURL(state.file) : null), [state.file]);
  useEffect(() => {
    return () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    };
  }, [fileUrl]);

  const typedUrl = state.url.trim();
  const typedUrlValid = typedUrl !== "" && isValidHeroImageUrl(typedUrl);
  const storedSrc = !state.removed && current?.trim() ? current.trim() : null;

  // What the preview shows: the new choice for the active tab, else the stored image.
  const previewSrc = state.mode === "upload" ? (fileUrl ?? storedSrc) : typedUrlValid ? typedUrl : typedUrl ? null : storedSrc;
  const previewIsNew = state.mode === "upload" ? Boolean(fileUrl) : typedUrlValid && typedUrl !== current?.trim();
  const previewFailed = previewSrc !== null && failedSrc === previewSrc;
  const dimensionCheck =
    size && size.src === previewSrc
      ? guidance === "desktop"
        ? checkHeroImageDimensions(size.width, size.height)
        : guidance === "icon"
          ? checkIconDimensions(size.width, size.height)
          : null
      : null;
  // Inline: only the URL's validity. "Required" is reported by the form (error prop) after a submit attempt.
  const problem = heroImageError(state, current, false) ?? error;

  function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) {
      onChange({ ...state, file: null });
      return;
    }
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setUploadError("Unsupported file type. Use a JPG, PNG, WEBP or GIF image.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setUploadError("The image is too large (maximum 5 MB).");
      return;
    }
    setUploadError(null);
    onChange({ ...state, file, removed: false });
  }

  return (
    <Field>
      <FieldLabel htmlFor={`${id}-url`}>
        {label} {required ? <span className="text-destructive">*</span> : <span className="text-muted-foreground">(optional)</span>}
      </FieldLabel>
      {description && <FieldDescription>{description}</FieldDescription>}
      {guidance === "desktop" && <p className="text-body-sm font-medium text-foreground">{HERO_IMAGE_GUIDANCE}</p>}
      {guidance === "icon" && <p className="text-body-sm font-medium text-foreground">{ICON_IMAGE_GUIDANCE}</p>}

      <div role="radiogroup" aria-label={`${label} source`} className="flex flex-wrap gap-2">
        {(["upload", "url"] as const).map((mode) => (
          <Button
            key={mode}
            type="button"
            role="radio"
            aria-checked={state.mode === mode}
            size="sm"
            variant={state.mode === mode ? "default" : "outline"}
            disabled={disabled}
            onClick={() => onChange({ ...state, mode })}
          >
            {mode === "upload" ? "Upload image" : "Image URL"}
          </Button>
        ))}
      </div>

      {previewSrc && !previewFailed && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-muted/30 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of a stored / external / local-file image (not a served asset). */}
          <img
            src={previewSrc}
            alt=""
            className={guidance === "icon" ? "size-16 shrink-0 rounded border border-border bg-background object-contain" : "h-20 w-40 shrink-0 rounded border border-border object-cover"}
            onLoad={(event) => setSize({ src: previewSrc, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            onError={() => setFailedSrc(previewSrc)}
          />
          <div className="min-w-0 flex-1 text-body-sm text-muted-foreground">
            <p>{previewIsNew ? (state.mode === "upload" ? `New image: ${state.file?.name}` : "Preview of the image at this URL.") : "Current image."}</p>
            {size && size.src === previewSrc && (
              <p>
                {size.width} × {size.height} px
              </p>
            )}
            {previewIsNew && <p>{state.mode === "upload" ? "It is uploaded when you save." : "It is saved with the form."}</p>}
          </div>
          {allowRemove && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => onChange({ ...state, file: null, url: "", removed: true })}
            >
              Remove image
            </Button>
          )}
        </div>
      )}

      {previewFailed && (
        <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          This image couldn&apos;t be loaded — the link may be broken, private, or not an image. Visitors would see no image, so check the URL before saving.
        </p>
      )}

      {dimensionCheck?.level === "warn" && (
        <p role="status" className={cn("rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900")}>
          {dimensionCheck.message}
        </p>
      )}

      {state.mode === "upload" ? (
        <FileUploadArea
          files={state.file ? [state.file] : []}
          onFilesChange={handleFiles}
          accept={IMAGE_ACCEPT}
          hint="JPG, PNG, WEBP or GIF, up to 5MB"
          disabled={disabled}
          error={uploadError ?? problem ?? undefined}
        />
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Input
              id={`${id}-url`}
              type="url"
              inputMode="url"
              value={state.url}
              maxLength={500}
              placeholder="https://example.com/hero.jpg"
              disabled={disabled}
              aria-invalid={Boolean(problem)}
              onChange={(e) => onChange({ ...state, url: e.target.value, removed: false })}
            />
            {state.url && (
              <Button type="button" variant="outline" disabled={disabled} onClick={() => onChange({ ...state, url: "" })}>
                Clear
              </Button>
            )}
          </div>
          <FieldDescription>
            A public <code>https://</code> link. Visitors&apos; browsers load it directly from that site, so it must stay available there.
          </FieldDescription>
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
        </div>
      )}
    </Field>
  );
}

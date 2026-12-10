"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { FileUploadArea } from "@/components/admin/FileUploadArea";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { uploadHomepageImage } from "@/lib/api/homepage-settings";
import { notify } from "@/lib/toast";
import { HERO_IMAGE_SOURCES, type HeroImageConfig, type HeroImageSourceKind, type HomepageBannerOption } from "@/types/homepage-settings";
import { isValidHeroImageUrl } from "@/validators/homepage-settings.validator";
import { checkHeroImageDimensions, HERO_IMAGE_GUIDANCE } from "@/lib/hero-image";
import { SELECT_CLASS } from "./shared";

const SOURCE_LABELS: Record<HeroImageSourceKind, string> = {
  upload: "Upload image",
  url: "Image URL",
  banner: "Existing banner",
};

// Mirrors lib/upload (ALLOWED_IMAGE_MIME_TYPES / MAX_IMAGE_FILE_SIZE_BYTES, which pull in server-only code) — the server enforces the real rules; this is only for instant feedback.
const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const IMAGE_ACCEPT = ALLOWED_IMAGE_MIME_TYPES.join(",");
const IMAGE_HINT = "JPG, PNG, WEBP or GIF, up to 5MB";

type HeroImageEditorProps = {
  kind: "desktop" | "mobile";
  config: HeroImageConfig;
  onConfigChange: (partial: Partial<HeroImageConfig>) => void;
  /** The chosen Banners row (desktop: the hero banner; mobile: the banner whose mobile image is used). null = nothing chosen. */
  bannerId: number | null;
  onBannerChange: (id: number | null) => void;
  bannerOptions: HomepageBannerOption[];
  disabled: boolean;
};

function Preview({ src, caption, onFailed, onSize }: { src: string; caption: string; onFailed?: () => void; onSize?: (size: { src: string; width: number; height: number }) => void }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-muted/30 p-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of a stored/external image (not a served asset). */}
      <img
        src={src}
        alt=""
        className="h-20 w-36 shrink-0 rounded border border-border object-cover"
        onError={onFailed}
        onLoad={(event) => onSize?.({ src, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
      />
      <span className="min-w-0 break-words text-body-sm text-muted-foreground">{caption}</span>
    </div>
  );
}

/**
 * One hero image (desktop or mobile) with three interchangeable sources. Only the selected source is used on the site;
 * the other two keep their values, so switching never loses an upload, a URL or a banner choice.
 */
export function HeroImageEditor({ kind, config, onConfigChange, bannerId, onBannerChange, bannerOptions, disabled }: HeroImageEditorProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [size, setSize] = useState<{ src: string; width: number; height: number } | null>(null);
  const isMobile = kind === "mobile";

  const upload = useMutation({
    mutationFn: (file: File) => uploadHomepageImage(file),
    onSuccess: (response) => {
      setUploadError(null);
      setFiles([]);
      onConfigChange({ upload: response.path });
      notify.success("Image uploaded. Save the draft to keep it.");
    },
    onError: (error) => {
      setFiles([]);
      setUploadError(error instanceof Error ? error.message : "The upload failed. Please try again.");
    },
  });

  function handleFiles(next: File[]) {
    const file = next[0];
    if (!file) {
      setFiles([]);
      return;
    }

    // Same rules the server enforces (shared upload infrastructure) — checked here first for instant feedback.
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
      setUploadError("Unsupported file type. Use a JPG, PNG, WEBP or GIF image.");
      return;
    }
    if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
      setUploadError("The image is too large (maximum 5 MB).");
      return;
    }

    setUploadError(null);
    setFiles([file]);
    upload.mutate(file);
  }

  const url = config.url.trim();
  const urlValid = url === "" || isValidHeroImageUrl(url);
  const banner = bannerOptions.find((option) => option.id === bannerId) ?? null;
  const bannerPreview = banner ? (isMobile ? banner.mobile_image || banner.image : banner.image) : null;
  const id = `hero-${kind}`;

  // What the site will actually use for this image, in plain words.
  let summary: string;
  if (config.source === "upload") {
    summary = config.upload ? "an uploaded image" : `no uploaded image yet — using ${isMobile ? "the desktop image" : "the selected banner / automatic pick"}`;
  } else if (config.source === "url") {
    summary = url && urlValid ? "an external image URL" : `no valid URL yet — using ${isMobile ? "the desktop image" : "the selected banner / automatic pick"}`;
  } else if (banner) {
    summary = `the banner “${banner.name}”${isMobile ? " (its mobile image, else its desktop image)" : ""}`;
  } else {
    summary = isMobile ? "the desktop image (no banner chosen)" : "the automatic banner pick";
  }

  // The image currently shown in the preview for the active source (upload, URL or chosen banner).
  const previewedSrc = config.source === "upload" ? config.upload : config.source === "url" ? (url && urlValid && failedUrl !== url ? url : null) : banner ? banner.image : null;
  const sizeWarning = previewedSrc && size && size.src === previewedSrc ? checkHeroImageDimensions(size.width, size.height).message : null;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div>
        <h3 className="text-body font-semibold text-foreground">{isMobile ? "Mobile hero image" : "Desktop hero image"}</h3>
        <p className="text-body-sm text-muted-foreground">
          Currently using: <strong>{summary}</strong>.
        </p>
      </div>

      {!isMobile && <p className="text-body-sm font-medium text-foreground">{HERO_IMAGE_GUIDANCE}</p>}
      {!isMobile && sizeWarning && (
        <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {sizeWarning}
        </p>
      )}

      <div role="radiogroup" aria-label={`${isMobile ? "Mobile" : "Desktop"} image source`} className="flex flex-wrap gap-2">
        {HERO_IMAGE_SOURCES.map((source) => (
          <Button
            key={source}
            type="button"
            role="radio"
            aria-checked={config.source === source}
            variant={config.source === source ? "default" : "outline"}
            size="sm"
            disabled={disabled}
            onClick={() => onConfigChange({ source })}
          >
            {SOURCE_LABELS[source]}
          </Button>
        ))}
      </div>

      {config.source === "upload" && (
        <div className="flex flex-col gap-3">
          {config.upload && (
            <div className="flex flex-col gap-2">
              <Preview src={config.upload} caption="Uploaded image. Upload another file below to replace it." onSize={setSize} />
              <div>
                <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => onConfigChange({ upload: null })}>
                  Remove image
                </Button>
              </div>
            </div>
          )}
          <FileUploadArea
            files={files}
            onFilesChange={handleFiles}
            accept={IMAGE_ACCEPT}
            hint={IMAGE_HINT}
            disabled={disabled || upload.isPending}
            error={uploadError ?? undefined}
          />
          {upload.isPending && (
            <p className="flex items-center gap-2 text-body-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Uploading…
            </p>
          )}
        </div>
      )}

      {config.source === "url" && (
        <div className="flex flex-col gap-3">
          <Field>
            <FieldLabel htmlFor={`${id}-url`}>Image URL</FieldLabel>
            <div className="flex gap-2">
              <Input
                id={`${id}-url`}
                type="url"
                inputMode="url"
                value={config.url}
                maxLength={500}
                placeholder="https://example.com/hero.jpg"
                disabled={disabled}
                aria-invalid={!urlValid}
                onChange={(e) => {
                  setFailedUrl(null);
                  onConfigChange({ url: e.target.value });
                }}
              />
              {config.url && (
                <Button type="button" variant="outline" disabled={disabled} onClick={() => onConfigChange({ url: "" })}>
                  Clear
                </Button>
              )}
            </div>
            <FieldDescription>
              A public <code>https://</code> link to an image. It is loaded directly from that site by your visitors&apos; browsers, so the image must stay available there.
            </FieldDescription>
          </Field>
          {!urlValid && (
            <p role="alert" className="text-sm text-destructive">
              Enter a valid https:// image URL (no localhost, IP addresses or embedded credentials).
            </p>
          )}
          {url && urlValid && failedUrl !== url && <Preview src={url} caption="Preview of the image at this URL." onFailed={() => setFailedUrl(url)} onSize={setSize} />}
          {url && urlValid && failedUrl === url && (
            <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              This image couldn&apos;t be loaded — the link may be broken, private, or not an image. Visitors would see no image, so check the URL before publishing.
            </p>
          )}
        </div>
      )}

      {config.source === "banner" && (
        <div className="flex flex-col gap-3">
          <Field>
            <FieldLabel htmlFor={`${id}-banner`}>{isMobile ? "Banner for the mobile image" : "Nationwide homepage banner"}</FieldLabel>
            <select
              id={`${id}-banner`}
              className={SELECT_CLASS}
              value={bannerId ?? ""}
              disabled={disabled}
              onChange={(e) => onBannerChange(e.target.value === "" ? null : Number(e.target.value))}
            >
              <option value="">{isMobile ? "Same as the desktop image" : "Automatic — first active banner of any city"}</option>
              {bannerOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name} — {option.city_name}
                  {option.status === "inactive" ? " (inactive)" : ""}
                </option>
              ))}
            </select>
            <FieldDescription>
              Banners (images and the banner&apos;s own link) are managed in{" "}
              <Link href="/dcs-panel/banners" className="underline">
                Banners
              </Link>
              .
            </FieldDescription>
          </Field>
          {banner && bannerPreview && <Preview src={bannerPreview} caption={`${banner.name} — ${banner.city_name}`} onSize={setSize} />}
          {banner?.status === "inactive" && (
            <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              This banner is inactive, so it will show no image on the site. Activate it in Banners or choose another.
            </p>
          )}
          {!isMobile && bannerId === null && (
            <p className="text-body-sm text-muted-foreground">
              With &ldquo;Automatic&rdquo;, the nationwide homepage shows whichever active banner has the lowest sort order across all cities — choose one explicitly to be sure which is shown.
            </p>
          )}
        </div>
      )}
    </div>
  );
}


"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { CONTENT_IMAGES_GUIDANCE, MAX_CONTENT_IMAGES } from "@/lib/entity-images";
import { isValidHeroImageUrl } from "@/lib/hero-image";

// Mirrors lib/upload (the server enforces the real rules); this is only for instant feedback.
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

type ContentImagesFieldProps = {
  id: string;
  /** The ordered list of stored values (upload paths or external https URLs). Owned by the form. */
  value: string[];
  onChange: (value: string[]) => void;
  /**
   * Uploads one file through the module's EXISTING section-image endpoint and resolves to its stored path — the same
   * upload infrastructure the CMS content sections already use, so there is no second image system.
   */
  upload: (file: File) => Promise<string>;
  disabled?: boolean;
};

/**
 * "Content Images": the images shown INSIDE a Speciality / Treatment page's content (never the banner, never the icon).
 * Add by upload or by external https URL, preview each, reorder and remove. A newly uploaded file is stored right away
 * (like a content-section image) and becomes part of the record when the form is saved.
 */
export function ContentImagesField({ id, value, onChange, upload, disabled }: ContentImagesFieldProps) {
  const [url, setUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const fileInput = useRef<HTMLInputElement>(null);

  const full = value.length >= MAX_CONTENT_IMAGES;
  const urlProblem = url.trim() !== "" && !isValidHeroImageUrl(url.trim());

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    let next = [...value];
    try {
      for (const file of Array.from(files)) {
        if (next.length >= MAX_CONTENT_IMAGES) {
          setError(`You can add at most ${MAX_CONTENT_IMAGES} content images.`);
          break;
        }
        if (!ALLOWED_MIME_TYPES.includes(file.type)) {
          setError("Unsupported file type. Use a JPG, PNG, WEBP or GIF image.");
          continue;
        }
        if (file.size > MAX_FILE_BYTES) {
          setError("An image is too large (maximum 5 MB).");
          continue;
        }
        const path = await upload(file);
        next = [...next, path];
        onChange(next);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "The image could not be uploaded.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function addUrl() {
    const trimmed = url.trim();
    if (!trimmed || urlProblem || full) return;
    if (!value.includes(trimmed)) onChange([...value, trimmed]);
    setUrl("");
  }

  return (
    <Field>
      <FieldLabel htmlFor={`${id}-url`}>
        Content Images <span className="text-muted-foreground">(optional)</span>
      </FieldLabel>
      <FieldDescription>{CONTENT_IMAGES_GUIDANCE}</FieldDescription>

      {value.length > 0 && (
        <ol className="flex flex-col gap-2" data-testid={`${id}-list`}>
          {value.map((src, index) => (
            <li key={src} className="flex items-center gap-3 rounded-md border border-border bg-muted/30 p-2">
              {failed.has(src) ? (
                <span className="flex h-16 w-24 shrink-0 items-center justify-center rounded border border-dashed border-amber-400 bg-amber-50 px-1 text-center text-xs text-amber-900">
                  Can&apos;t load
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- admin preview of a stored / external image (not a served asset).
                <img
                  src={src}
                  alt=""
                  className="h-16 w-24 shrink-0 rounded border border-border bg-background object-contain"
                  onError={() => setFailed((prev) => new Set(prev).add(src))}
                />
              )}
              <p className="min-w-0 flex-1 truncate text-body-sm text-muted-foreground">
                {index + 1}. {src.startsWith("https://") ? src : "Uploaded image"}
              </p>
              <div className="flex shrink-0 gap-1">
                <Button type="button" variant="outline" size="icon-sm" aria-label={`Move image ${index + 1} up`} disabled={disabled || index === 0} onClick={() => move(index, -1)}>
                  <ArrowUp className="size-4" aria-hidden="true" />
                </Button>
                <Button type="button" variant="outline" size="icon-sm" aria-label={`Move image ${index + 1} down`} disabled={disabled || index === value.length - 1} onClick={() => move(index, 1)}>
                  <ArrowDown className="size-4" aria-hidden="true" />
                </Button>
                <Button type="button" variant="outline" size="icon-sm" aria-label={`Remove image ${index + 1}`} disabled={disabled} onClick={() => onChange(value.filter((_, i) => i !== index))}>
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInput}
          id={`${id}-file`}
          type="file"
          accept={ALLOWED_MIME_TYPES.join(",")}
          multiple
          className="sr-only"
          disabled={disabled || uploading || full}
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <Button type="button" variant="outline" size="sm" disabled={disabled || uploading || full} onClick={() => fileInput.current?.click()}>
          {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
          {uploading ? "Uploading…" : "Upload images"}
        </Button>
        <span className="text-body-sm text-muted-foreground">
          JPG, PNG, WEBP or GIF, up to 5MB each · {value.length}/{MAX_CONTENT_IMAGES}
        </span>
      </div>

      <div className="flex gap-2">
        <Input
          id={`${id}-url`}
          type="url"
          inputMode="url"
          value={url}
          maxLength={500}
          placeholder="https://example.com/diagram.jpg"
          disabled={disabled || full}
          aria-invalid={urlProblem}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addUrl();
            }
          }}
        />
        <Button type="button" variant="outline" disabled={disabled || full || !url.trim() || urlProblem} onClick={addUrl}>
          Add URL
        </Button>
      </div>

      {(urlProblem || error) && (
        <p role="alert" className="text-sm text-destructive">
          {urlProblem ? "Enter a valid https:// image URL (no localhost, IP addresses or embedded credentials)." : error}
        </p>
      )}
    </Field>
  );
}

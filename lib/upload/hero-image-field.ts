import { ZodError } from "zod";
import { isValidHeroImageUrl } from "@/lib/hero-image";
import type { ImageOrUrlInput } from "@/lib/storage/image-input";

/**
 * Resolves one hero-image field of a multipart request, shared by every module that has one (Banners, Specialities,
 * Treatments, Global Specialities, Global Treatments):
 *   - a real file in the field            -> that file (validated by the shared multer layer: type + size)
 *   - a text value that is an https URL   -> `{ url }` (validated here)
 *   - an empty text value ("")            -> `null`  = explicit "remove the image" (multipart has no native null)
 *   - the field absent                    -> `undefined` = leave the stored image untouched
 *   - any other text                      -> 400 (a ZodError the controllers already map to a validation response)
 */
export function resolveHeroImageField(
  fields: Record<string, string>,
  files: Record<string, Express.Multer.File[]>,
  name: string
): ImageOrUrlInput | null | undefined {
  const file = files[name]?.[0];
  if (file) {
    return { buffer: file.buffer, mimeType: file.mimetype };
  }

  const text = fields[name];
  if (text === undefined) return undefined;

  const trimmed = text.trim();
  if (trimmed === "") return null;

  if (isValidHeroImageUrl(trimmed)) return { url: trimmed };

  throw new ZodError([
    { code: "custom", path: [name], message: "Enter a valid https:// image URL (no localhost, IP addresses or embedded credentials)", input: text },
  ]);
}

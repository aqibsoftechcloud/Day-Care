import { z } from "zod";
import { isValidContentImage, MAX_CONTENT_IMAGES } from "@/lib/entity-images";

/**
 * `content_images`: the ordered list of images shown inside a Speciality / Treatment page's content. It arrives in the
 * multipart form as ONE JSON text field (the images themselves were already uploaded through the module's existing
 * `section-image` endpoint, which returns each path), so a string is parsed first. Each entry is an upload path or an
 * external https URL. An empty list clears the field.
 */
export const contentImagesSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const text = value.trim();
    if (text === "") return [];
    try {
      return JSON.parse(text);
    } catch {
      return value;
    }
  },
  z
    .array(z.string().trim().refine(isValidContentImage, { message: "Each content image must be an uploaded image or a valid https:// URL" }))
    .max(MAX_CONTENT_IMAGES, `At most ${MAX_CONTENT_IMAGES} content images`)
    .transform((list) => [...new Set(list)])
);

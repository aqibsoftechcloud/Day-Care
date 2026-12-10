import { storageProvider } from "./index";
import type { UploadInput } from "./types";

/**
 * A hero image can arrive as an uploaded file OR as an external https URL (validated by `isValidHeroImageUrl`).
 * An uploaded file goes through the shared `storageProvider` exactly as before; a URL is stored as-is — it is loaded by
 * the visitor's browser and is never fetched by this server. `StorageProvider.delete()` ignores anything that is not
 * one of our own `/uploads/…` paths, so replacing or clearing a URL value needs no special handling.
 */
export type UrlImageInput = { url: string };
export type ImageOrUrlInput = UploadInput | UrlImageInput;

export function isUrlImageInput(input: ImageOrUrlInput): input is UrlImageInput {
  return "url" in input;
}

/** Uploads a file (returns its stored path) or returns the URL unchanged. */
export async function storeImageInput(input: ImageOrUrlInput, folder: string): Promise<string> {
  return isUrlImageInput(input) ? input.url : storageProvider.upload(input, folder);
}

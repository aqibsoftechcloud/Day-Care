/**
 * A hero image as the admin forms send it to the API (multipart):
 *   File   -> upload that file
 *   string -> an external https image URL (validated by the server)
 *   null   -> remove the stored image (sent as an empty text field)
 *   undefined -> leave it untouched (field omitted)
 */
export type HeroImageInput = File | string | null;

export function appendHeroImage(formData: FormData, field: string, value: HeroImageInput | undefined): void {
  if (value === undefined) return;

  if (value instanceof File) {
    formData.append(field, value);
  } else {
    formData.append(field, value ?? "");
  }
}

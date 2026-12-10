import { prisma } from "@/lib/prisma";
import { storageProvider } from "./index";

/**
 * Is this stored value used by ANY image field of a Speciality / Treatment (city or global), including the legacy
 * columns that are kept but no longer read? Needed because one uploaded file can legitimately be referenced twice
 * (the migration copied each legacy image into the new columns), so replacing or removing one field must never delete
 * a file another field still uses.
 */
async function isReferenced(path: string): Promise<boolean> {
  const content = { content_images: { array_contains: path } };

  const checks = await Promise.all([
    prisma.specialities.findFirst({ where: { OR: [{ speciality_logo: path }, { hero_image: path }, { card_icon: path }, content] }, select: { id: true } }),
    prisma.treatments.findFirst({ where: { OR: [{ speciality_logo: path }, { hero_image: path }, { card_icon: path }, content] }, select: { id: true } }),
    prisma.global_specialities.findFirst({ where: { OR: [{ image: path }, { hero_image: path }, { card_icon: path }, content] }, select: { id: true } }),
    prisma.global_treatments.findFirst({ where: { OR: [{ image: path }, { hero_image: path }, { card_icon: path }, content] }, select: { id: true } }),
  ]);

  return checks.some((row) => row !== null);
}

/**
 * Best-effort delete of an uploaded file that nothing references any more. Call it AFTER the database update that
 * removed the reference. External URLs and anything outside `/uploads/` are ignored by the storage provider; a failure
 * is logged and never fails the request.
 */
export async function deleteUploadIfUnreferenced(path: string | null | undefined): Promise<void> {
  if (!path || !path.startsWith("/uploads/")) return;

  try {
    if (await isReferenced(path)) return;
    await storageProvider.delete(path);
  } catch (error) {
    console.error("Failed to delete an unused entity image:", error);
  }
}

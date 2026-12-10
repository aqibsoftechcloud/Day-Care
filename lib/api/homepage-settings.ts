import { apiFetch } from "./client";
import type { HomepageAdminState, HomepageSettings } from "@/types/homepage-settings";

type HomepageAdminResponse = { success: true } & HomepageAdminState;

export function getHomepageSettings() {
  return apiFetch<HomepageAdminResponse>("/api/homepage-settings");
}

/** Saves the draft (the public homepage is unchanged until `publishHomepage`). */
export function saveHomepageDraft(settings: HomepageSettings) {
  return apiFetch<HomepageAdminResponse>("/api/homepage-settings", { method: "PUT", body: settings });
}

export function publishHomepage() {
  return apiFetch<HomepageAdminResponse & { message: string }>("/api/homepage-settings/publish", { method: "POST" });
}

export function discardHomepageDraft() {
  return apiFetch<HomepageAdminResponse & { message: string }>("/api/homepage-settings/draft", { method: "DELETE" });
}

/** Uploads one hero image and returns its stored path — then reference that path in the draft and save. */
export function uploadHomepageImage(image: File) {
  const formData = new FormData();
  formData.append("image", image);
  return apiFetch<{ success: true; path: string }>("/api/homepage-settings/image", { method: "POST", body: formData });
}

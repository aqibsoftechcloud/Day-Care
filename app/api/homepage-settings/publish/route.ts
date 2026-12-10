import { publishHomepageHandler } from "@/controllers/homepage-settings.controller";

export async function POST() {
  return publishHomepageHandler();
}

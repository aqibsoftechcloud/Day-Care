import { discardHomepageDraftHandler } from "@/controllers/homepage-settings.controller";

export async function DELETE() {
  return discardHomepageDraftHandler();
}

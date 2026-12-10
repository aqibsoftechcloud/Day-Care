import { NextRequest } from "next/server";
import { getHomepageSettingsHandler, saveHomepageDraftHandler } from "@/controllers/homepage-settings.controller";

export async function GET() {
  return getHomepageSettingsHandler();
}

export async function PUT(request: NextRequest) {
  return saveHomepageDraftHandler(request);
}

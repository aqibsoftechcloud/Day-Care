import { NextRequest } from "next/server";
import { uploadHomepageImageHandler } from "@/controllers/homepage-settings.controller";

export async function POST(request: NextRequest) {
  return uploadHomepageImageHandler(request);
}

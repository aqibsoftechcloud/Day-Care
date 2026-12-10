import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { requirePermission, tryHandleAuthorizationError } from "@/lib/auth/authorization";
import { MulterError, parseMultipartFields, UnsupportedFileTypeError } from "@/lib/upload";
import { updateHomepageSettingsSchema } from "@/validators/homepage-settings.validator";
import {
  discardHomepageDraft,
  getHomepageAdminState,
  HomepageBannerNotFoundError,
  HomepageIconAssetNotFoundError,
  HomepageNoDraftError,
  publishHomepageDraft,
  saveHomepageDraft,
  uploadHomepageHeroImage,
} from "@/services/homepage-settings.service";

function handleError(error: unknown) {
  const authResponse = tryHandleAuthorizationError(error);
  if (authResponse) {
    return authResponse;
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      { success: false, message: "Validation failed", errors: error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (error instanceof HomepageBannerNotFoundError) {
    return NextResponse.json(
      { success: false, message: "Validation failed", errors: { hero_banner_id: [error.message] } },
      { status: 400 }
    );
  }

  if (error instanceof HomepageIconAssetNotFoundError) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  if (error instanceof UnsupportedFileTypeError) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  if (error instanceof MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE" ? "The image is too large (maximum 5 MB)." : `Upload error: ${error.message}`;
    return NextResponse.json({ success: false, message }, { status: 400 });
  }

  if (error instanceof HomepageNoDraftError) {
    return NextResponse.json({ success: false, message: error.message }, { status: 409 });
  }

  console.error(error);

  return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
}

/** The editor's working copy (unpublished draft, else published, else the built-in defaults) plus banner/city options. */
export async function getHomepageSettingsHandler() {
  try {
    await requirePermission("homepage-management", "view");
    const state = await getHomepageAdminState();

    return NextResponse.json({ success: true, ...state });
  } catch (error) {
    return handleError(error);
  }
}

/** Saves the draft only — the public homepage is unaffected until it is published. */
export async function saveHomepageDraftHandler(request: NextRequest) {
  try {
    await requirePermission("homepage-management", "update");

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      return NextResponse.json({ success: false, message: "Request body must be valid JSON" }, { status: 400 });
    }

    const data = updateHomepageSettingsSchema.parse(raw);
    const state = await saveHomepageDraft(data);

    return NextResponse.json({ success: true, ...state });
  } catch (error) {
    return handleError(error);
  }
}

/** Separate permission from editing, so publishing can be restricted to senior admins. */
export async function publishHomepageHandler() {
  try {
    await requirePermission("homepage-management", "publish");
    const state = await publishHomepageDraft();

    return NextResponse.json({ success: true, message: "Homepage published", ...state });
  } catch (error) {
    return handleError(error);
  }
}

export async function discardHomepageDraftHandler() {
  try {
    await requirePermission("homepage-management", "update");
    const state = await discardHomepageDraft();

    return NextResponse.json({ success: true, message: "Draft discarded", ...state });
  } catch (error) {
    return handleError(error);
  }
}

/**
 * Uploads one hero image (multipart field `image`) and returns its stored path; the editor then references that path in
 * the draft. Same pattern, storage provider and file type/size rules as the other section-image uploads.
 */
export async function uploadHomepageImageHandler(request: NextRequest) {
  try {
    await requirePermission("homepage-management", "update");
    const { files } = await parseMultipartFields(request, [{ name: "image", maxCount: 1 }]);
    const file = files.image?.[0];

    if (!file) {
      return NextResponse.json({ success: false, message: "An image file is required" }, { status: 400 });
    }

    const path = await uploadHomepageHeroImage({ buffer: file.buffer, mimeType: file.mimetype });

    return NextResponse.json({ success: true, path }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@/app/generated/prisma/client";
import {
  requirePermission,
  tryHandleAuthorizationError,
} from "@/lib/auth/authorization";
import {
  MulterError,
  parseMultipartFields,
  UnsupportedFileTypeError,
} from "@/lib/upload";
import {
  bannerIdParamSchema,
  createBannerSchema,
  updateBannerSchema,
} from "@/validators/banner.validator";
import {
  BannerFilesInput,
  BannerImageRequiredError,
  BannerNotFoundError,
  CityNotFoundError,
  createBanner,
  deleteBanner,
  getBannerById,
  getBanners,
  updateBanner,
} from "@/services/banner.service";

import { resolveHeroImageField } from "@/lib/upload/hero-image-field";

const BANNER_UPLOAD_FIELDS = [
  { name: "banner_image", maxCount: 1 },
  { name: "mobile_banner_image", maxCount: 1 },
];

function handleError(error: unknown) {
  const authResponse = tryHandleAuthorizationError(error);
  if (authResponse) {
    return authResponse;
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        success: false,
        message: "Validation failed",
        errors: error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  if (
    error instanceof UnsupportedFileTypeError ||
    error instanceof BannerImageRequiredError
  ) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 400 }
    );
  }

  if (error instanceof MulterError) {
    return NextResponse.json(
      { success: false, message: `Upload error: ${error.message}` },
      { status: 400 }
    );
  }

  if (error instanceof BannerNotFoundError) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 404 }
    );
  }

  if (error instanceof CityNotFoundError) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 404 }
    );
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    return NextResponse.json(
      { success: false, message: "A conflicting banner record already exists" },
      { status: 409 }
    );
  }

  console.error(error);

  return NextResponse.json(
    { success: false, message: "Internal server error" },
    { status: 500 }
  );
}

export async function listBanners() {
  try {
    await requirePermission("banners", "view");
    const banners = await getBanners();
    return NextResponse.json({ success: true, banners });
  } catch (error) {
    return handleError(error);
  }
}

export async function createBannerHandler(request: NextRequest) {
  try {
    await requirePermission("banners", "create");
    const { fields, files } = await parseMultipartFields(
      request,
      BANNER_UPLOAD_FIELDS
    );
    const data = createBannerSchema.parse(fields);

    // Each image is a file or an https URL. Create: "" means "none" (the desktop image is still required).
    const fileInputs: BannerFilesInput = {
      banner_image: resolveHeroImageField(fields, files, "banner_image") ?? undefined,
      mobile_banner_image: resolveHeroImageField(fields, files, "mobile_banner_image") ?? undefined,
    };

    const banner = await createBanner(data, fileInputs);

    return NextResponse.json({ success: true, banner }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function getBannerHandler(params: { id: string }) {
  try {
    await requirePermission("banners", "view");
    const { id } = bannerIdParamSchema.parse(params);
    const banner = await getBannerById(id);

    return NextResponse.json({ success: true, banner });
  } catch (error) {
    return handleError(error);
  }
}

export async function updateBannerHandler(
  request: NextRequest,
  params: { id: string }
) {
  try {
    await requirePermission("banners", "update");
    const { id } = bannerIdParamSchema.parse(params);
    const { fields, files } = await parseMultipartFields(
      request,
      BANNER_UPLOAD_FIELDS
    );
    const data = updateBannerSchema.parse(fields);

    // Update: the desktop image can only be replaced (never removed); the optional mobile image can also be removed ("").
    const fileInputs: BannerFilesInput = {
      banner_image: resolveHeroImageField(fields, files, "banner_image") ?? undefined,
      mobile_banner_image: resolveHeroImageField(fields, files, "mobile_banner_image"),
    };

    const banner = await updateBanner(id, data, fileInputs);

    return NextResponse.json({ success: true, banner });
  } catch (error) {
    return handleError(error);
  }
}

export async function deleteBannerHandler(params: { id: string }) {
  try {
    await requirePermission("banners", "delete");
    const { id } = bannerIdParamSchema.parse(params);
    await deleteBanner(id);

    return NextResponse.json({
      success: true,
      message: "Banner deactivated",
    });
  } catch (error) {
    return handleError(error);
  }
}

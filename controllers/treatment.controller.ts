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
  createTreatmentSchema,
  listTreatmentsQuerySchema,
  treatmentIdParamSchema,
  updateTreatmentSchema,
} from "@/validators/treatment.validator";
import {
  CityNotFoundError,
  createTreatment,
  deleteTreatment,
  GlobalTreatmentNotFoundError,
  getTreatmentById,
  getTreatments,
  HospitalCityMismatchError,
  HospitalNotFoundError,
  LanguageNotFoundError,
  LocationCityMismatchError,
  LocationNotFoundError,
  SpecialityNotFoundError,
  TreatmentNotFoundError,
  updateTreatment,
} from "@/services/treatment.service";

import { resolveHeroImageField } from "@/lib/upload/hero-image-field";
import type { ImageOrUrlInput } from "@/lib/storage/image-input";

const TREATMENT_UPLOAD_FIELDS = [
  { name: "hero_image", maxCount: 1 },
  { name: "card_icon", maxCount: 1 },
];

/** Icon states (file | https URL | "" = remove | absent = untouched) — same resolver as the hero, a different field. */
function resolveCardIconInput(
  fields: Record<string, string>,
  files: Record<string, Express.Multer.File[]>
): ImageOrUrlInput | null | undefined {
  return resolveHeroImageField(fields, files, "card_icon");
}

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
    error instanceof LocationCityMismatchError ||
    error instanceof HospitalCityMismatchError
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

  if (
    error instanceof TreatmentNotFoundError ||
    error instanceof SpecialityNotFoundError ||
    error instanceof LanguageNotFoundError ||
    error instanceof CityNotFoundError ||
    error instanceof LocationNotFoundError ||
    error instanceof HospitalNotFoundError ||
    error instanceof GlobalTreatmentNotFoundError
  ) {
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
      {
        success: false,
        message: "A treatment with this SEO URL already exists",
      },
      { status: 409 }
    );
  }

  console.error(error);

  return NextResponse.json(
    { success: false, message: "Internal server error" },
    { status: 500 }
  );
}

export async function listTreatmentsHandler(request: NextRequest) {
  try {
    await requirePermission("treatments", "view");
    const params = request.nextUrl.searchParams;
    const query = listTreatmentsQuerySchema.parse({
      speciality_id: params.get("speciality_id") ?? undefined,
      language_id: params.get("language_id") ?? undefined,
      city_id: params.get("city_id") ?? undefined,
      location_id: params.get("location_id") ?? undefined,
      hospital_id: params.get("hospital_id") ?? undefined,
      global_treatment_id: params.get("global_treatment_id") ?? undefined,
      status: params.get("status") ?? undefined,
    });

    const treatments = await getTreatments(query);

    return NextResponse.json({ success: true, treatments });
  } catch (error) {
    return handleError(error);
  }
}

export async function createTreatmentHandler(request: NextRequest) {
  try {
    await requirePermission("treatments", "create");
    const { fields, files } = await parseMultipartFields(
      request,
      TREATMENT_UPLOAD_FIELDS
    );
    const data = createTreatmentSchema.parse(fields);
    const image = resolveHeroImageField(fields, files, "hero_image") ?? undefined;
    const cardIcon = resolveCardIconInput(fields, files) ?? undefined;

    const treatment = await createTreatment(data, image, cardIcon);

    return NextResponse.json({ success: true, treatment }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function getTreatmentHandler(params: { id: string }) {
  try {
    await requirePermission("treatments", "view");
    const { id } = treatmentIdParamSchema.parse(params);
    const treatment = await getTreatmentById(id);

    return NextResponse.json({ success: true, treatment });
  } catch (error) {
    return handleError(error);
  }
}

export async function updateTreatmentHandler(
  request: NextRequest,
  params: { id: string }
) {
  try {
    await requirePermission("treatments", "update");
    const { id } = treatmentIdParamSchema.parse(params);
    const { fields, files } = await parseMultipartFields(
      request,
      TREATMENT_UPLOAD_FIELDS
    );
    const data = updateTreatmentSchema.parse(fields);
    // File, https URL, "" (= remove) or absent (= untouched).
    const image = resolveHeroImageField(fields, files, "hero_image");
    const cardIcon = resolveCardIconInput(fields, files);

    if (Object.keys(data).length === 0 && image === undefined && cardIcon === undefined) {
      return NextResponse.json(
        {
          success: false,
          message: "At least one field or a new image must be provided",
        },
        { status: 400 }
      );
    }

    const treatment = await updateTreatment(id, data, image, cardIcon);

    return NextResponse.json({ success: true, treatment });
  } catch (error) {
    return handleError(error);
  }
}

export async function deleteTreatmentHandler(params: { id: string }) {
  try {
    await requirePermission("treatments", "delete");
    const { id } = treatmentIdParamSchema.parse(params);
    await deleteTreatment(id);

    return NextResponse.json({
      success: true,
      message: "Treatment deactivated",
    });
  } catch (error) {
    return handleError(error);
  }
}

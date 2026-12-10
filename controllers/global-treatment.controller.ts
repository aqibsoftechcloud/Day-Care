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
  createGlobalTreatmentSchema,
  globalTreatmentIdParamSchema,
  listGlobalTreatmentsQuerySchema,
  updateGlobalTreatmentSchema,
} from "@/validators/global-treatment.validator";
import {
  createGlobalTreatment,
  deleteGlobalTreatment,
  getGlobalTreatmentById,
  getGlobalTreatments,
  GlobalSeoUrlCollisionError,
  GlobalSpecialityNotFoundError,
  GlobalTreatmentNotFoundError,
  updateGlobalTreatment,
} from "@/services/global-treatment.service";

const GLOBAL_TREATMENT_UPLOAD_FIELDS = [
  { name: "hero_image", maxCount: 1 },
  { name: "card_icon", maxCount: 1 },
];

import { resolveHeroImageField } from "@/lib/upload/hero-image-field";
import type { ImageOrUrlInput } from "@/lib/storage/image-input";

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
      { success: false, message: "Validation failed", errors: error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (error instanceof UnsupportedFileTypeError) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  if (error instanceof MulterError) {
    return NextResponse.json({ success: false, message: `Upload error: ${error.message}` }, { status: 400 });
  }

  if (error instanceof GlobalSeoUrlCollisionError) {
    return NextResponse.json({ success: false, message: error.message }, { status: 409 });
  }

  if (error instanceof GlobalTreatmentNotFoundError) {
    return NextResponse.json({ success: false, message: error.message }, { status: 404 });
  }

  if (error instanceof GlobalSpecialityNotFoundError) {
    return NextResponse.json({ success: false, message: error.message }, { status: 404 });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return NextResponse.json(
      { success: false, message: "A global treatment with this SEO URL already exists" },
      { status: 409 }
    );
  }

  console.error(error);

  return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
}

export async function listGlobalTreatmentsHandler(request: NextRequest) {
  try {
    await requirePermission("global-treatments", "view");
    const params = request.nextUrl.searchParams;
    const query = listGlobalTreatmentsQuerySchema.parse({
      status: params.get("status") ?? undefined,
    });

    const globalTreatments = await getGlobalTreatments(query);

    return NextResponse.json({ success: true, globalTreatments });
  } catch (error) {
    return handleError(error);
  }
}

export async function createGlobalTreatmentHandler(request: NextRequest) {
  try {
    await requirePermission("global-treatments", "create");
    const { fields, files } = await parseMultipartFields(request, GLOBAL_TREATMENT_UPLOAD_FIELDS);
    const data = createGlobalTreatmentSchema.parse(fields);
    const image = resolveHeroImageField(fields, files, "hero_image") ?? undefined;
    const cardIcon = resolveCardIconInput(fields, files) ?? undefined;

    const globalTreatment = await createGlobalTreatment(data, image, cardIcon);

    return NextResponse.json({ success: true, globalTreatment }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function getGlobalTreatmentHandler(params: { id: string }) {
  try {
    await requirePermission("global-treatments", "view");
    const { id } = globalTreatmentIdParamSchema.parse(params);
    const globalTreatment = await getGlobalTreatmentById(id);

    return NextResponse.json({ success: true, globalTreatment });
  } catch (error) {
    return handleError(error);
  }
}

export async function updateGlobalTreatmentHandler(request: NextRequest, params: { id: string }) {
  try {
    await requirePermission("global-treatments", "update");
    const { id } = globalTreatmentIdParamSchema.parse(params);
    const { fields, files } = await parseMultipartFields(request, GLOBAL_TREATMENT_UPLOAD_FIELDS);
    const data = updateGlobalTreatmentSchema.parse(fields);
    // The hero image may be a file, an https URL, "" (= remove) or absent; the card icon stays file-only.
    const image = resolveHeroImageField(fields, files, "hero_image");
    const cardIcon = resolveCardIconInput(fields, files);

    if (Object.keys(data).length === 0 && image === undefined && cardIcon === undefined) {
      return NextResponse.json(
        { success: false, message: "At least one field or a new image must be provided" },
        { status: 400 }
      );
    }

    const globalTreatment = await updateGlobalTreatment(id, data, image, cardIcon);

    return NextResponse.json({ success: true, globalTreatment });
  } catch (error) {
    return handleError(error);
  }
}

export async function deleteGlobalTreatmentHandler(params: { id: string }) {
  try {
    await requirePermission("global-treatments", "delete");
    const { id } = globalTreatmentIdParamSchema.parse(params);
    await deleteGlobalTreatment(id);

    return NextResponse.json({ success: true, message: "Global treatment deactivated" });
  } catch (error) {
    return handleError(error);
  }
}

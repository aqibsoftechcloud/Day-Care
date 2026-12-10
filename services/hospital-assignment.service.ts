import { prisma } from "@/lib/prisma";

/**
 * Shared rules for assigning Hospitals to a Speciality or a Treatment (`speciality_hospitals` / `treatment_hospitals`).
 * The junction table is the source of truth; the old single `hospital_id` column is a legacy mirror that is written
 * here too (see `legacyHospitalId`) for one release.
 */

export class HospitalNotFoundError extends Error {
  constructor(hospitalId: number) {
    super(`Hospital with id ${hospitalId} not found`);
    this.name = "HospitalNotFoundError";
  }
}

export class HospitalCityMismatchError extends Error {
  constructor(hospitalId: number, cityId: number) {
    super(`Hospital with id ${hospitalId} does not belong to city with id ${cityId}`);
    this.name = "HospitalCityMismatchError";
  }
}

/**
 * The hospital set an incoming create/update body asks for, or `undefined` when it does not touch hospitals.
 * `hospital_ids` (the new field) wins; otherwise the legacy single `hospital_id` maps to `[id]` / `[]` (null clears).
 */
export function resolveRequestedHospitalIds(data: {
  hospital_ids?: number[];
  hospital_id?: number | null;
}): number[] | undefined {
  if (data.hospital_ids !== undefined) return data.hospital_ids;
  if (data.hospital_id === undefined) return undefined;
  return data.hospital_id === null ? [] : [data.hospital_id];
}

/** Every hospital must exist AND belong to `cityId` (a speciality/treatment is city-scoped). */
export async function validateHospitalAssignment(hospitalIds: number[], cityId: number) {
  if (hospitalIds.length === 0) return;

  const found = await prisma.hospitals.findMany({
    where: { id: { in: hospitalIds } },
    select: { id: true, city_id: true },
  });
  const byId = new Map(found.map((hospital) => [hospital.id, hospital]));

  for (const id of hospitalIds) {
    const hospital = byId.get(id);
    if (!hospital) throw new HospitalNotFoundError(id);
    if (hospital.city_id !== cityId) throw new HospitalCityMismatchError(id, cityId);
  }
}

/** Value for the legacy `hospital_id` mirror: keep the current one while it is still assigned, else the first, else NULL. */
export function legacyHospitalId(hospitalIds: number[], current: number | null): number | null {
  if (hospitalIds.length === 0) return null;
  if (current !== null && hospitalIds.includes(current)) return current;
  return [...hospitalIds].sort((a, b) => a - b)[0];
}

/** Prisma nested-write that replaces a record's whole assignment set atomically with the update it is part of. */
export function replaceAssignments(hospitalIds: number[]) {
  return { deleteMany: {}, create: hospitalIds.map((hospital_id) => ({ hospital_id })) };
}

/** Prisma nested-write for creating a record with its assignment set. */
export function createAssignments(hospitalIds: number[]) {
  return { create: hospitalIds.map((hospital_id) => ({ hospital_id })) };
}

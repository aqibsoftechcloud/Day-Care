import { z } from "zod";

/** More than any realistic number of hospitals in one city; only a guard against absurd payloads. */
export const MAX_ASSIGNED_HOSPITALS = 100;

/**
 * `hospital_ids`: the hospitals a Speciality / Treatment is offered at. In the multipart form it arrives as ONE JSON
 * text field (`"[3,7]"`), so a string is parsed first; `""` and `"[]"` mean "no hospitals" (clears every assignment).
 * Ids are de-duplicated. Existence and city membership are checked by the service
 * (`services/hospital-assignment.service.ts`), not here.
 */
export const hospitalIdsSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const text = value.trim();
    if (text === "") return [];
    try {
      return JSON.parse(text);
    } catch {
      return value;
    }
  },
  z
    .array(z.coerce.number().int().positive())
    .max(MAX_ASSIGNED_HOSPITALS, `At most ${MAX_ASSIGNED_HOSPITALS} hospitals`)
    .transform((list) => [...new Set(list)])
);

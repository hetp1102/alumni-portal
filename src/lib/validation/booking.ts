import { z } from "zod";
import { SLOT_DURATIONS_MIN } from "@/lib/constants";

const id = z.string().min(1).max(64);

export const createSlotSchema = z.object({
  startsLocal: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a date and time"),
  durationMin: z.coerce.number().refine((v) => (SLOT_DURATIONS_MIN as readonly number[]).includes(v), "Pick a duration"),
});

export const bookSlotSchema = z.object({
  slotId: id,
  topic: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => v || undefined),
});

export const cancelBookingSchema = z.object({ bookingId: id });

const stars = z.coerce.number().int().min(1, "Choose 1 to 5").max(5, "Choose 1 to 5");

export const feedbackSchema = z.object({
  bookingId: id,
  rating: stars,
  helpfulness: stars,
  preparedness: stars,
  wouldRecommend: z.enum(["yes", "no"]),
  comments: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => v || undefined),
});

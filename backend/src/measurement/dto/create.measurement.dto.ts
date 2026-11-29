import { z } from 'zod';

const counter = z.number().int().min(0).max(2147483647);

export const createMeasurementSchema = z.object({
  measuredAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)).pipe(z.date()),
  likes: counter,
  comments: counter,
  reposts: counter,
  views: counter,
});

export type CreateMeasurementDto = z.infer<typeof createMeasurementSchema>;

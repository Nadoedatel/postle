import { z } from 'zod';

export const createPublicationSchema = z.object({
  platformId: z.number().int().positive(),
  publishedAt: z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .pipe(z.date()),
  finalText: z.string().trim().min(1).max(1000).optional(),
});

export type CreatePublicationDto = z.infer<typeof createPublicationSchema>;

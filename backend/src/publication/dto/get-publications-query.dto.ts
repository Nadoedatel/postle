import { z } from 'zod';

export const getPublicationsQuerySchema = z
  .object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    message: 'Дата начала должна быть не позже даты окончания',
    path: ['from'],
  });

export type GetPublicationsQueryDto = z.infer<
  typeof getPublicationsQuerySchema
>;

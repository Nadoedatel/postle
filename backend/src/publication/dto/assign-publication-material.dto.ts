import { z } from 'zod';

export const assignPublicationMaterialSchema = z.object({
  materialId: z.number().int().positive(),
});

export type AssignPublicationMaterialDto = z.infer<
  typeof assignPublicationMaterialSchema
>;

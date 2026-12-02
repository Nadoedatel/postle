import { z } from 'zod';

export const platformSchema = z.object({
  name: z.string().trim().min(1).max(50),
});

export type PlatformDto = z.infer<typeof platformSchema>;

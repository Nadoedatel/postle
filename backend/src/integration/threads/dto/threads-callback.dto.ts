import { z } from 'zod';

export const threadsCallbackSchema = z.object({
  code: z.string().optional(),
  state: z.string().optional(),
  error: z.string().optional(),
  error_reason: z.string().optional(),
  error_description: z.string().optional(),
});

export type ThreadsCallbackDto = z.infer<typeof threadsCallbackSchema>;

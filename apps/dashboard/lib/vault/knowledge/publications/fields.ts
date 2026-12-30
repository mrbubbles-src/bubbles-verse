import { z } from 'zod';

export const publicId = z
  .string()
  .min(1)
  .max(200)
  .regex(/^\P{Cc}+$/u);
export const publicVersion = z.string().regex(/^[0-9a-f]{64}$/);
export const articleType = z.enum(['knowledge_article', 'development_insight']);

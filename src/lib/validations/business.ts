
import { z } from "zod";

export function createBusinessSchema(
  messages: {
    nameMin: string;
    slugMin: string;
    slugFormat: string;
  }
) {
  return z.object({
    name: z.string().min(2, messages.nameMin),

    slug: z
      .string()
      .min(2, messages.slugMin)
      .regex(/^[a-z0-9-]+$/, messages.slugFormat),

    description: z.string().optional(),

    phone: z.string(),
  });
}

export type BusinessFormData = z.infer<
  ReturnType<typeof createBusinessSchema>
>;

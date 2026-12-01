import { z } from "zod";

type ServiceValidationMessages = {
    nameMin: string;
    durationInteger: string;
    durationPositive: string;
    priceMin: string;
};

export function createServiceSchema(messages: ServiceValidationMessages) {
    return z.object({
        name: z.string().min(2, messages.nameMin),

        description: z.string().optional(),

        duration: z.coerce
            .number()
            .int(messages.durationInteger)
            .positive(messages.durationPositive),

        price: z.coerce
            .number()
            .min(0, messages.priceMin),
    });
}

export type ServiceFormData = z.infer<
    ReturnType<typeof createServiceSchema>
>;
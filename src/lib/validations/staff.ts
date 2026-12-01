import { z } from "zod";

type StaffValidationMessages = {
    nameMin: string;
};

export function createStaffSchema(messages: StaffValidationMessages) {
    return z.object({
        full_name: z
            .string()
            .min(2, messages.nameMin),

        phone: z
            .string()
            .optional(),
    });
}

export type StaffFormData = z.infer<
    ReturnType<typeof createStaffSchema>
>;
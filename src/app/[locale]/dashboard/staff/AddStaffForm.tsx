
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import {
    createStaffSchema,
    type StaffFormData
} from "@/lib/validations/staff";
import { useTranslations } from "next-intl";

type Staff = {
    id: string;
    full_name: string;
    phone: string | null;
};

type AddStaffFormProps = {
    businessId: string;
    onStaffAdded: () => void;
    staff?: Staff;
    onCancel?: () => void;
};

export default function AddStaffForm({
    businessId,
    onStaffAdded,
    staff,
    onCancel,
}: AddStaffFormProps) {

    const t = useTranslations("AddStaffForm");
    const staffSchema = createStaffSchema({
    nameMin: t("nameMin"),
});
    const [successMessage, setSuccessMessage] = useState("");

    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: { errors, isSubmitting }
    } = useForm<StaffFormData>({
        resolver: zodResolver(staffSchema),
        defaultValues: {
            full_name: "",
            phone: "",
        },
    });

    useEffect(() => {
        if (staff) {
            reset({
                full_name: staff.full_name,
                phone: staff.phone ?? "",
            });
        } else {
            reset({
                full_name: "",
                phone: "",
            });
        }
    }, [staff, reset]);

    async function onSubmit(formData: StaffFormData) {
        setSuccessMessage("");

        const supabase = createClient();

        const { error } = staff
            ? await supabase
                .from("staff")
                .update({
                    full_name: formData.full_name,
                    phone: formData.phone || null,
                })
                .eq("id", staff.id)
                .eq("business_id", businessId)
            : await supabase
                .from("staff")
                .insert({
                    business_id: businessId,
                    full_name: formData.full_name,
                    phone: formData.phone || null,
                });

       if (error) {
    console.error("Staff save error:", error.message);

    setError("root", {
        type: "server",
        message: t("saveError"),
    });
    return;
}

        if (staff) {
            onStaffAdded();
            onCancel?.();
        } else {
            reset();
            setSuccessMessage("Staff member added successfully");
            onStaffAdded();
        }
    }

    return (
        <form
            onSubmit={handleSubmit(onSubmit)}
            className={`w-full rounded-xl border p-5 ${
                staff
                    ? "border-blue-200 bg-blue-50/50"
                    : "border-gray-200 bg-white"
            }`}
        >
            <div className="mb-5">
                <h2 className="text-lg font-semibold text-gray-900">
    {staff ? t("editTitle") : t("addTitle")}
</h2>

<p className="mt-1 text-sm text-gray-500">
    {staff ? t("editDescription") : t("addDescription")}
</p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                   <label className="mb-1.5 block text-sm font-medium text-gray-700">
    {t("staffName")}
</label>

<input
    {...register("full_name")}
    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
    placeholder={t("namePlaceholder")}
/>

                    {errors.full_name && (
                        <p className="mt-1 text-sm text-red-600">
                            {errors.full_name.message}
                        </p>
                    )}
                </div>

                <div>
                   <label className="mb-1.5 block text-sm font-medium text-gray-700">
    {t("phoneNumber")}
    <span className="ms-1 font-normal text-gray-400">
        ({t("optional")})
    </span>
</label>
                    {errors.phone && (
                        <p className="mt-1 text-sm text-red-600">
                            {errors.phone.message}
                        </p>
                    )}
                </div>
            </div>

            {errors.root && (
                <p className="mt-3 text-sm text-red-600">
                    {errors.root.message}
                </p>
            )}

            {successMessage && (
                <p className="mt-3 text-sm text-green-600">
                    setSuccessMessage(t("successMessage"));
                </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {isSubmitting
    ? t("saving")
    : staff
        ? t("saveChanges")
        : t("addStaff")}
                </button>

                {staff && (
                    <button
                        type="button"
                        onClick={onCancel}
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
                    >
                       {t("cancel")}
                    </button>
                )}
            </div>
        </form>
    );
}

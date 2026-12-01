
"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import {
    createBusinessSchema,
    type BusinessFormData,
} from "@/lib/validations/business";

type Props = {
    business: {
        id: string;
        name: string;
        slug: string;
        description: string | null;
        phone: string | null;
        business_settings:
            | {
                  timezone: string;
                  cancellation_notice_hours: number;
              }
            | {
                  timezone: string;
                  cancellation_notice_hours: number;
              }[]
            | null;
    };
};

const timezones = [
    { value: "Asia/Riyadh", label: "riyadh" },
    { value: "Asia/Kolkata", label: "kolkata" },
    { value: "Asia/Dubai", label: "dubai" },
    { value: "Europe/London", label: "london" },
    { value: "America/New_York", label: "newYork" },
    { value: "UTC", label: "utc" },
];

export default function BusinessProfileForm({ business }: Props) {
const router = useRouter();
const t = useTranslations("BusinessProfileForm");
const businessSchema = createBusinessSchema({
    nameMin: t("nameMin"),
    slugMin: t("slugMin"),
    slugFormat: t("slugFormat"),
});
    const [message, setMessage] = useState("");
    const [success, setSuccess] = useState(false);

    const settings = Array.isArray(business.business_settings)
        ? business.business_settings[0]
        : business.business_settings;

    const [timezone, setTimezone] = useState(
        settings?.timezone ?? "Asia/Riyadh"
    );

    const [cancellationHours, setCancellationHours] = useState(
        settings?.cancellation_notice_hours ?? 2
    );

    const [settingsMessage, setSettingsMessage] = useState("");
    const [settingsSuccess, setSettingsSuccess] = useState(false);
    const [savingSettings, setSavingSettings] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<BusinessFormData>({
        resolver: zodResolver(businessSchema),
        defaultValues: {
            name: business.name,
            slug: business.slug,
            description: business.description ?? "",
            phone: business.phone ?? "",
        },
    });

    async function onSubmit(formData: BusinessFormData) {
        setMessage("");
        setSuccess(false);

        const supabase = createClient();

        const { error } = await supabase
            .from("businesses")
            .update({
                name: formData.name,
                slug: formData.slug,
                description: formData.description || null,
                phone: formData.phone || null,
            })
            .eq("id", business.id);

       if (error) {
    setMessage(
        error.code === "23505"
            ? t("slugInUse")
            : t("profileUpdateError")
    );
    return;
}

setSuccess(true);
setMessage(t("profileUpdateSuccess"));
router.refresh();
    }

    async function saveSettings() {
        setSettingsMessage("");
        setSettingsSuccess(false);

        if (
            !Number.isInteger(cancellationHours) ||
            cancellationHours < 0
        ) {
            setSettingsMessage(t("invalidCancellationHours"));
            return;
        }

        setSavingSettings(true);

        const supabase = createClient();

        const { error } = await supabase.rpc("update_business_settings", {
            p_business_id: business.id,
            p_timezone: timezone,
            p_cancellation_notice_hours: cancellationHours,
        });

        setSavingSettings(false);

      if (error) {
    setSettingsMessage(t("settingsUpdateError"));
    return;
}

setSettingsSuccess(true);
setSettingsMessage(t("settingsUpdateSuccess"));
router.refresh();
    }

    return (
        <div className="space-y-6">
            {/* Business Information */}
            <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-5 rounded-xl border bg-white p-6"
            >
                <h2 className="text-lg font-semibold">
                    {t("businessInformation")}
                </h2>

                <div>
                    <label className="mb-1 block text-sm font-medium">
                        {t("businessName")}
                    </label>
                    <input
                        {...register("name")}
                        className="w-full rounded-lg border p-3"
                    />
                    {errors.name && (
                        <p className="mt-1 text-sm text-red-600">
                            {errors.name.message}
                        </p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium">
                        {t("bookingUrl")}
                    </label>
                    <div className="flex overflow-hidden rounded-lg border">
                        <span className="bg-gray-100 px-3 py-3 text-sm text-gray-500">
                            /book/
                        </span>
                        <input
                            {...register("slug")}
                            className="min-w-0 flex-1 p-3 outline-none"
                        />
                    </div>
                    {errors.slug && (
                        <p className="mt-1 text-sm text-red-600">
                            {errors.slug.message}
                        </p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium">
                        {t("businessDescription")}
                    </label>
                    <textarea
                        {...register("description")}
                        rows={4}
                        className="w-full rounded-lg border p-3"
                    />
                    {errors.description && (
                        <p className="mt-1 text-sm text-red-600">
                            {errors.description.message}
                        </p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium">
                        {t("businessPhone")}
                    </label>
                    <input
                        type="tel"
                        {...register("phone")}
                        className="w-full rounded-lg border p-3"
                    />
                    {errors.phone && (
                        <p className="mt-1 text-sm text-red-600">
                            {errors.phone.message}
                        </p>
                    )}
                </div>

                {message && (
                    <p className={`text-sm ${success ? "text-green-600" : "text-red-600"}`}>
                        {message}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="rounded-lg bg-black px-6 py-3 font-medium text-white disabled:opacity-50"
                >
                   {isSubmitting ? t("saving") : t("saveProfile")}
                </button>
            </form>

            {/* Booking Settings */}
            <section className="space-y-5 rounded-xl border bg-white p-6">
                <div>
                    <h2 className="text-lg font-semibold">
                        {t("bookingSettings")}
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        {t("bookingSettingsDescription")}
                    </p>
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium">
                        {t("businessTimezone")}
                    </label>
                    <select
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        className="w-full rounded-lg border bg-white p-3"
                    >
                        {timezones.map((item) => (
                           <option key={item.value} value={item.value}>
    {t(item.label)}
</option>
                        ))}
                    </select>
                    <p className="mt-1 text-xs text-gray-500">
                        {t("timezoneHelp")}
                    </p>
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium">
                        {t("cancellationNotice")}
                    </label>
                    <input
                        type="number"
                        min="0"
                        step="1"
                        value={cancellationHours}
                        onChange={(e) =>
                            setCancellationHours(Number(e.target.value))
                        }
                        className="w-full rounded-lg border p-3"
                    />
                    <p className="mt-1 text-xs text-gray-500">
                        {t("cancellationHelp")}
                    </p>
                </div>

                {settingsMessage && (
                    <p className={`text-sm ${settingsSuccess ? "text-green-600" : "text-red-600"}`}>
                        {settingsMessage}
                    </p>
                )}

                <button
                    type="button"
                    onClick={saveSettings}
                    disabled={savingSettings}
                    className="rounded-lg bg-black px-6 py-3 font-medium text-white disabled:opacity-50"
                >
                   {savingSettings ? t("saving") : t("saveSettings")}
                </button>
            </section>
        </div>
    );
}

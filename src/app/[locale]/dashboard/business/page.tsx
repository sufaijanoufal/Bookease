
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import BusinessProfileForm from "./BusinessProfileForm";

export default async function BusinessPage() {
    const t = await getTranslations("BusinessProfile");

    return (
        <Suspense fallback={<p className="p-6">{t("loading")}</p>}>
            <BusinessPageContent />
        </Suspense>
    );
}

async function BusinessPageContent() {
    await connection();

    const locale = await getLocale();
    const t = await getTranslations("BusinessProfile");

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect(`/${locale}/login`);
    }

    const { data: business, error } = await supabase
        .from("businesses")
        .select(`
            id,
            name,
            slug,
            description,
            phone,
            business_settings (
                timezone,
                cancellation_notice_hours
            )
        `)
        .eq("owner_id", user.id)
        .single();

    if (error || !business) {
        console.error("Business query error:", error);
        return <p className="p-6">{t("notFound")}</p>;
    }

    return (
        <div className="max-w-3xl space-y-6">
            <div>
                <h1 className="text-2xl font-bold">
                    {t("title")}
                </h1>

                <p className="mt-1 text-sm text-gray-500">
                    {t("description")}
                </p>
            </div>

            <BusinessProfileForm business={business} />
        </div>
    );
}

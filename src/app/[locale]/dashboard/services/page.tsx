import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import AddServiceForm from "./AddServiceForm";
import ServicesList from "./ServicesList";
import ServicesManager from "./ServicesManager";

export const instant = false;

export default async function ServicePage() {
    await connection();

    const locale = await getLocale();
    const t = await getTranslations("Services");

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect(`/${locale}/login`);
    }

    const { data: business, error } = await supabase
        .from("businesses")
        .select("id, name")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (error) {
        console.error("Business query error:", error.message);
        throw new Error(error.message);
    }

    if (!business) {
        redirect(`/${locale}/business/new`);
    }

    return (
        <div className="mx-auto max-w-5xl p-6">
            <h1 className="text-2xl font-bold">
                {t("title")}
            </h1>

            <p className="mt-2 text-gray-600">
                {t("manageFor")} {business.name}
            </p>

            <ServicesManager businessId={business.id} />
        </div>
    );
}
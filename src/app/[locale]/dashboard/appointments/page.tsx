
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import AppointmentFilters from "./AppoinmentFilters";
import { getTranslations, getLocale } from "next-intl/server";

type Appointment = {
    id: string;
    customer_name: string;
    customer_phone: string;
    starts_at: string;
    ends_at: string;
    duration_minutes: number;
    price: number;
    status: string;
    services: { name: string }[] | null;
    staff: { full_name: string }[] | null;
};

export const instant = false;

export default async function AppointmentsPage() {
    await connection();

    const t = await getTranslations("Appointments");
    const locale = await getLocale();

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect(`/${locale}/login`);
    }

    // Get the owner's business
    const { data: business, error: businessError } = await supabase
        .from("businesses")
        .select("id, name, timezone")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (businessError) {
        throw new Error(businessError.message);
    }

    let appointments: Appointment[] = [];

    // Get all appointments belonging to this business
    if (business) {
        const { data, error } = await supabase
            .from("appointments")
            .select(`
                id,
                customer_name,
                customer_phone,
                starts_at,
                ends_at,
                duration_minutes,
                price,
                status,
                services!appointments_service_id_fkey (
                    name
                ),
                staff!appointments_staff_id_fkey (
                    full_name
                )
            `)
            .eq("business_id", business.id)
            .order("starts_at", { ascending: true });

        if (error) {
            throw new Error(error.message);
        }

        appointments = data ?? [];
    }

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-2xl font-bold">
                    {t("title")}
                </h1>

                <p className="mt-2 text-sm text-gray-600">
                    {t("description")}
                </p>
            </div>

            <AppointmentFilters
                appointments={appointments}
                timezone={business?.timezone ?? "Asia/Riyadh"}
            />
        </div>
    );
}

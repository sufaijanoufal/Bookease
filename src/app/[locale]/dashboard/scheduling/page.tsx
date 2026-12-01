
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import SchedulingCalendar from "./SchedulingCalendar";

export const instant = false;

function getBusinessDate(timezone: string) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;

    return `${year}-${month}-${day}`;
}

export default async function SchedulingPage() {
    await connection();

    const locale = await getLocale();
    const t = await getTranslations("Scheduling");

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

    if (!business) {
        redirect(`/${locale}/business/new`);
    }

    // Get active staff members
    const { data: staff, error: staffError } = await supabase
        .from("staff")
        .select("id, full_name")
        .eq("business_id", business.id)
        .eq("is_active", true)
        .order("full_name");

    if (staffError) {
        throw new Error(staffError.message);
    }

    // Get weekly working hours
    const { data: workingHours, error: hoursError } = await supabase
        .from("working_hours")
        .select("*")
        .eq("business_id", business.id);

    if (hoursError) {
        throw new Error(hoursError.message);
    }

    // Get staff time off
    const { data: timeOff, error: timeOffError } = await supabase
        .from("staff_time_off")
        .select("*")
        .eq("business_id", business.id);

    if (timeOffError) {
        throw new Error(timeOffError.message);
    }

    // Get appointments
    const { data: appointments, error: appointmentsError } =
        await supabase
            .from("appointments")
            .select(`
                id,
                staff_id,
                customer_name,
                starts_at,
                ends_at,
                status,
                services!appointments_service_id_fkey (
                    name
                )
            `)
            .eq("business_id", business.id)
            .neq("status", "cancelled")
            .order("starts_at");

    if (appointmentsError) {
        throw new Error(appointmentsError.message);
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

            <SchedulingCalendar
                staff={staff ?? []}
                workingHours={workingHours ?? []}
                timeOff={timeOff ?? []}
                appointments={appointments ?? []}
                timezone={business.timezone ?? "Asia/Riyadh"}
                initialDate={getBusinessDate(
                    business.timezone ?? "Asia/Riyadh"
                )}
            />
        </div>
    );
}

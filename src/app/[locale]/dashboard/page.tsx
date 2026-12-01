
import { createClient } from "@/lib/supabase/server";
import { connection } from "next/server";
import { formatTimeRange } from "@/lib/date-time";
import { redirect } from "next/navigation";
import { Link } from "@/i18n/navigation";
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

type Subscription = {
    status: string;
    starts_at: string;
    trial_ends_at: string | null;
    current_period_start: string | null;
    current_period_end: string | null;
    plans: {
        name: string;
        max_appointments: number | null;
    };
};

export default async function DashboardPage() {
    await connection();

    const t = await getTranslations("Dashboard");
    const locale = await getLocale();
    const numberLocale = locale === "ar" ? "ar-SA" : "en-IN";

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    const { data: business, error } = await supabase
        .from("businesses")
        .select("id, name, slug, description, phone, timezone")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (error) {
        throw new Error(error.message);
    }

    let subscription: Subscription | null = null;
    let appointmentUsage = 0;

    if (business) {
        const { data, error: subscriptionError } = await supabase
            .from("subscriptions")
            .select(`
                status,
                starts_at,
                trial_ends_at,
                current_period_start,
                current_period_end,
                plans!subscriptions_plan_id_fkey (
                    name,
                    max_appointments
                )
            `)
            .eq("business_id", business.id)
            .maybeSingle();

        if (subscriptionError) {
            throw new Error(subscriptionError.message);
        }

        if (data) {
            subscription = data as unknown as Subscription;

            const periodStart =
                subscription.status === "trialing"
                    ? subscription.starts_at
                    : subscription.current_period_start;

            const periodEnd =
                subscription.status === "trialing"
                    ? subscription.trial_ends_at
                    : subscription.current_period_end;

            if (periodStart && periodEnd) {
                const { count, error: usageError } = await supabase
                    .from("appointments")
                    .select("id", { count: "exact", head: true })
                    .eq("business_id", business.id)
                    .gte("created_at", periodStart)
                    .lt("created_at", periodEnd);

                if (usageError) {
                    throw new Error(usageError.message);
                }

                appointmentUsage = count ?? 0;
            }
        }
    }

    let appointments: Appointment[] = [];

    if (business) {
        const { data, error: appointmentsError } = await supabase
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

        if (appointmentsError) {
            throw new Error(appointmentsError.message);
        }

        appointments = data ?? [];
    }

    const businessTimezone = business?.timezone ?? "Asia/Riyadh";

    const today = new Intl.DateTimeFormat(numberLocale, {
        timeZone: businessTimezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());

    const todayAppointments = appointments.filter((appointment) => {
        const appointmentDate = new Intl.DateTimeFormat(numberLocale, {
            timeZone: businessTimezone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).format(new Date(appointment.starts_at));

        return appointmentDate === today;
    });

    const totalAppointments = appointments.length;

    const confirmedAppointments = appointments.filter(
        (appointment) => appointment.status === "confirmed"
    ).length;

    const completedAppointments = appointments.filter(
        (appointment) => appointment.status === "completed"
    ).length;

    const cancelledAppointments = appointments.filter(
        (appointment) => appointment.status === "cancelled"
    ).length;

    // Total revenue from completed appointments
    const totalRevenue = appointments
        .filter((appointment) => appointment.status === "completed")
        .reduce(
            (total, appointment) => total + Number(appointment.price),
            0
        );

    // Revenue generated today
    const todayRevenue = appointments
        .filter((appointment) => {
            const appointmentDate = new Intl.DateTimeFormat(numberLocale, {
                timeZone: businessTimezone,
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
            }).format(new Date(appointment.starts_at));

            return (
                appointment.status === "completed" &&
                appointmentDate === today
            );
        })
        .reduce(
            (total, appointment) => total + Number(appointment.price),
            0
        );

    // Revenue generated this month
    const monthRevenue = appointments
        .filter((appointment) => {
            const appointmentDate = new Intl.DateTimeFormat(numberLocale, {
                timeZone: businessTimezone,
                year: "numeric",
                month: "2-digit",
            }).format(new Date(appointment.starts_at));

            return (
                appointment.status === "completed" &&
                appointmentDate === today.slice(0, 7)
            );
        })
        .reduce(
            (total, appointment) => total + Number(appointment.price),
            0
        );

    return (
        <div className="p-8">
            {/* Dashboard heading */}
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">
                        {t("title")}
                    </h1>

                    <p className="mt-2 text-sm text-gray-600">
                        {t("welcome", {
                            email: user.email ?? "",
                        })}
                    </p>
                </div>

                {/* Business details */}
                {business ? (
                    <div className="rounded-lg border bg-gray-50 px-4 py-3 text-start">
                        <h2 className="text-sm font-semibold text-gray-900">
                            {business.name}
                        </h2>

                        <p className="mt-1 text-xs text-gray-600">
                            {t("bookingUrl")} {business.slug}
                        </p>

                        <p className="text-xs text-gray-600">
                            {t("phone")}{" "}
                            {business.phone || t("notProvided")}
                        </p>

                        <p className="text-xs text-gray-600">
                            {business.description || t("noDescription")}
                        </p>
                    </div>
                ) : (
                    <p className="text-sm text-gray-600">
                        {t("noBusiness")}
                    </p>
                )}
            </div>

            {/* Subscription Overview */}
            {business && subscription && (
                <div className="mb-6 rounded-lg border bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-semibold">
                                {t("subscriptionOverview")}
                            </h2>

                            <p className="mt-1 text-sm text-gray-500">
                                {t("currentPlanDescription")}
                            </p>
                        </div>

                        <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-medium capitalize text-green-700">
                            {subscription.status.replace("_", " ")}
                        </span>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
                        <div>
                            <p className="text-sm text-gray-500">
                                {t("currentPlan")}
                            </p>

                            <p className="mt-1 text-xl font-bold">
                                {subscription.plans.name}
                            </p>
                        </div>

                        <div>
                            <p className="text-sm text-gray-500">
                                {t("appointmentUsage")}
                            </p>

                            <p className="mt-1 text-xl font-bold">
                                {subscription.plans.max_appointments === null
                                    ? `${appointmentUsage} / ${t("unlimited")}`
                                    : `${appointmentUsage} / ${subscription.plans.max_appointments}`}
                            </p>
                        </div>

                        <div>
                            <p className="text-sm text-gray-500">
                                {subscription.status === "trialing"
                                    ? t("trialEnds")
                                    : t("periodEnds")}
                            </p>

                            <p className="mt-1 text-xl font-bold">
                                {(
                                    subscription.status === "trialing"
                                        ? subscription.trial_ends_at
                                        : subscription.current_period_end
                                )
                                    ? new Intl.DateTimeFormat(numberLocale, {
                                          dateStyle: "medium",
                                          timeZone: businessTimezone,
                                      }).format(
                                          new Date(
                                              subscription.status === "trialing"
                                                  ? subscription.trial_ends_at!
                                                  : subscription.current_period_end!
                                          )
                                      )
                                    : t("notAvailable")}
                            </p>
                        </div>
                    </div>

                    {subscription.status === "trialing" &&
                        subscription.trial_ends_at && (
                            <p className="mt-5 rounded-md bg-blue-50 p-3 text-sm text-blue-800">
                                {t("trialMessage")}
                            </p>
                        )}
                </div>
            )}

            {/* Dashboard Summary Cards */}
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-lg border bg-white p-4">
                    <p className="text-sm text-gray-500">
                        {t("totalAppointments")}
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                        {totalAppointments}
                    </p>
                </div>

                <div className="rounded-lg border bg-white p-4">
                    <p className="text-sm text-gray-500">
                        {t("todayAppointments")}
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                        {todayAppointments.length}
                    </p>
                </div>

                <div className="rounded-lg border bg-white p-4">
                    <p className="text-sm text-gray-500">
                        {t("confirmed")}
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                        {confirmedAppointments}
                    </p>
                </div>

                <div className="rounded-lg border bg-white p-4">
                    <p className="text-sm text-gray-500">
                        {t("completed")}
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                        {completedAppointments}
                    </p>
                </div>

                <div className="rounded-lg border bg-white p-4">
                    <p className="text-sm text-gray-500">
                        {t("cancelled")}
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                        {cancelledAppointments}
                    </p>
                </div>
            </div>

            {/* Revenue Summary */}
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-lg border bg-white p-4">
                    <p className="text-sm text-gray-500">
                        {t("totalRevenue")}
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                        {totalRevenue.toLocaleString(numberLocale)}
                    </p>
                </div>

                <div className="rounded-lg border bg-white p-4">
                    <p className="text-sm text-gray-500">
                        {t("todayRevenue")}
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                        {todayRevenue.toLocaleString(numberLocale)}
                    </p>
                </div>

                <div className="rounded-lg border bg-white p-4">
                    <p className="text-sm text-gray-500">
                        {t("monthRevenue")}
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                        {monthRevenue.toLocaleString(numberLocale)}
                    </p>
                </div>
            </div>

            {/* Today's Appointments */}
            <div className="mt-8">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-semibold">
                        {t("todayAppointments")}
                    </h2>

                    <Link
                        href="/dashboard/appointments"
                        className="text-sm font-medium text-blue-600 hover:underline"
                    >
                        {t("viewAll")}
                    </Link>
                </div>

                <div className="overflow-x-auto rounded-lg border bg-white">
                    <table className="w-full text-start text-sm">
                        <thead className="bg-gray-50 text-gray-600">
                            <tr>
                                <th className="p-4">{t("customer")}</th>
                                <th className="p-4">{t("service")}</th>
                                <th className="p-4">{t("staff")}</th>
                                <th className="p-4">{t("time")}</th>
                                <th className="p-4">{t("price")}</th>
                                <th className="p-4">{t("status")}</th>
                            </tr>
                        </thead>

                        <tbody>
                            {todayAppointments.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="p-6 text-center text-gray-500"
                                    >
                                        {t("noAppointments")}
                                    </td>
                                </tr>
                            ) : (
                                todayAppointments.map((appointment) => (
                                    <tr
                                        key={appointment.id}
                                        className="border-t"
                                    >
                                        <td className="p-4">
                                            <div className="font-medium">
                                                {appointment.customer_name}
                                            </div>
                                            <div className="text-gray-500">
                                                {appointment.customer_phone}
                                            </div>
                                        </td>

                                        <td className="p-4">
                                            {appointment.services?.[0]?.name ??
                                                t("unknownService")}
                                        </td>

                                        <td className="p-4">
                                            {appointment.staff?.[0]?.full_name ??
                                                t("unknownStaff")}
                                        </td>

                                        <td className="p-4">
                                            {formatTimeRange(
                                                appointment.starts_at,
                                                appointment.ends_at,
                                                businessTimezone
                                            )}
                                        </td>

                                        <td className="p-4">
                                            {appointment.price.toLocaleString(
                                                numberLocale
                                            )}
                                        </td>

                                        <td className="p-4 capitalize">
                                            {appointment.status.replace("_", " ")}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

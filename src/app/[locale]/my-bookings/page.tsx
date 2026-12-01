
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import CancelBookingButton from "./CancelBookingButton";

type Appointment = {
    id: string;
    starts_at: string;
    ends_at: string;
    duration_minutes: number;
    price: number;
    status: string;
    business_name: string;
    service_name: string;
    staff_name: string | null;
    business_timezone: string;
};

function formatBusinessDateTime(
    date: string,
    timezone: string,
    includeDate = false
) {
    return new Intl.DateTimeFormat("en-IN", {
        timeZone: timezone,
        ...(includeDate
            ? { day: "2-digit", month: "short", year: "numeric" }
            : {}),
        ...(!includeDate
            ? { hour: "2-digit", minute: "2-digit", hour12: true }
            : {}),
    }).format(new Date(date));
}

export default function MyBookingsPage() {
    return (
        <Suspense
            fallback={
                <p className="p-6 text-center">
                    Loading your bookings...
                </p>
            }
        >
            <MyBookingsContent />
        </Suspense>
    );
}
async function MyBookingsContent() {
    await connection();

    const t = await getTranslations("MyBookings");
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login?next=/my-bookings");
    }

    const { data, error } = await supabase.rpc("get_my_bookings");

    if (error) {
        console.error("Appointments error:", error.message);
        throw new Error(t("loadError"));
    }

    const appointments = (data ?? []) as Appointment[];
    const now = new Date();

    const upcomingBookings = appointments.filter(
        (appointment) => new Date(appointment.starts_at) >= now
    );

    const bookingHistory = appointments.filter(
        (appointment) => new Date(appointment.starts_at) < now
    );

    return (
        <div className="mx-auto max-w-5xl p-6">
            <h1 className="text-3xl font-bold">{t("title")}</h1>

            <p className="mt-2 text-gray-600">
                {t("description")}
            </p>

            {appointments.length === 0 ? (
                <div className="mt-8 rounded-lg border p-6">
                    <h2 className="text-lg font-semibold">
                        {t("noBookings")}
                    </h2>
                    <p className="mt-2 text-gray-600">
                        {t("noBookingsDescription")}
                    </p>
                    <a
                        href="/book"
                        className="mt-5 inline-block rounded-lg bg-blue-600 px-4 py-2 text-white"
                    >
                        {t("exploreServices")}
                    </a>
                </div>
            ) : (
                <div className="mt-8 space-y-10">
                    <section>
                        <h2 className="mb-4 text-xl font-semibold">
                            {t("upcomingBookings")} ({upcomingBookings.length})
                        </h2>

                        {upcomingBookings.length === 0 ? (
                            <p className="rounded-lg border p-5 text-gray-600">
                                {t("noUpcomingBookings")}
                            </p>
                        ) : (
                            <div className="space-y-4">
                                {upcomingBookings.map((appointment) => (
                                    <div key={appointment.id} className="rounded-lg border p-5">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <h3 className="text-lg font-semibold">
                                                    {appointment.service_name}
                                                </h3>
                                                <p className="text-gray-600">
                                                    {appointment.business_name}
                                                </p>
                                                <p className="mt-1 text-sm text-gray-600">
                                                    {t("staff")} {appointment.staff_name ?? t("notAssigned")}
                                                </p>
                                            </div>
                                            <span className="rounded-full bg-blue-100 px-3 py-1 text-sm">
                                                {t(`status.${appointment.status}` as
    | "status.confirmed"
    | "status.cancelled"
    | "status.completed"
    | "status.no_show"
)}
                                            </span>
                                        </div>

                                        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                                            <p>
                                                <strong>{t("date")}</strong>{" "}
                                                {formatBusinessDateTime(
                                                    appointment.starts_at,
                                                    appointment.business_timezone,
                                                    true
                                                )}
                                            </p>

                                            <p>
                                                <strong>{t("time")}</strong>{" "}
                                                {formatBusinessDateTime(
                                                    appointment.starts_at,
                                                    appointment.business_timezone
                                                )}
                                            </p>

                                            <p>
                                                <strong>{t("duration")}</strong>{" "}
                                                {appointment.duration_minutes} {t("minutes")}
                                            </p>

                                            <p>
                                                <strong>{t("price")}</strong> ₹{appointment.price}
                                            </p>
                                        </div>

                                        {appointment.status === "confirmed" && (
                                            <CancelBookingButton appointmentId={appointment.id} />
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    <section>
                        <h2 className="mb-4 text-xl font-semibold">
                            {t("bookingHistory")} ({bookingHistory.length})
                        </h2>

                        {bookingHistory.length === 0 ? (
                            <p className="rounded-lg border p-5 text-gray-600">
                                {t("noPreviousBookings")}
                            </p>
                        ) : (
                            <div className="space-y-4">
                                {bookingHistory.map((appointment) => (
                                    <div key={appointment.id} className="rounded-lg border p-5">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <h3 className="text-lg font-semibold">
                                                    {appointment.service_name}
                                                </h3>
                                                <p className="text-gray-600">
                                                    {appointment.business_name}
                                                </p>
                                                <p className="mt-1 text-sm text-gray-600">
                                                    {t("staff")} {appointment.staff_name ?? t("notAssigned")}
                                                </p>
                                            </div>
                                            <span className="rounded-full bg-gray-100 px-3 py-1 text-sm">
                                       {t(`status.${appointment.status}` as
    | "status.confirmed"
    | "status.cancelled"
    | "status.completed"
    | "status.no_show"
)}
                                            </span>
                                        </div>

                                        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                                            <p>
                                                <strong>{t("date")}</strong>{" "}
                                                {formatBusinessDateTime(
                                                    appointment.starts_at,
                                                    appointment.business_timezone,
                                                    true
                                                )}
                                            </p>

                                            <p>
                                                <strong>{t("time")}</strong>{" "}
                                                {formatBusinessDateTime(
                                                    appointment.starts_at,
                                                    appointment.business_timezone
                                                )}
                                            </p>

                                            <p>
                                                <strong>{t("duration")}</strong>{" "}
                                                {appointment.duration_minutes} {t("minutes")}
                                            </p>

                                            <p>
                                                <strong>{t("price")}</strong> ₹{appointment.price}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
}

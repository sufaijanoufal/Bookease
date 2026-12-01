
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatDate, formatTime, formatTimeRange } from "@/lib/date-time";

type Staff = {
    id: string;
    full_name: string;
};

type WorkingHour = {
    id: string;
    staff_id: string;
    business_id: string;
    day_of_week: number;
    start_time: string | null;
    end_time: string | null;
    is_closed: boolean;
};

type TimeOff = {
    id: string;
    staff_id: string;
    starts_at: string;
    ends_at: string;
    reason: string | null;
};

type Appointment = {
    id: string;
    staff_id: string;
    customer_name: string;
    starts_at: string;
    ends_at: string;
    status: string;
    services: { name: string } | { name: string }[] | null;
};

type Props = {
    staff: Staff[];
    workingHours: WorkingHour[];
    timeOff: TimeOff[];
    appointments: Appointment[];
    timezone: string;
    initialDate: string;
};

function addDays(dateString: string, amount: number) {
    const date = new Date(`${dateString}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + amount);

    return date.toISOString().slice(0, 10);
}

function getWeekStart(dateString: string) {
    const date = new Date(`${dateString}T12:00:00Z`);
    const day = date.getUTCDay();

    return addDays(dateString, -day);
}

function getDateKey(date: string, timezone: string) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date(date));

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;

    return `${year}-${month}-${day}`;
}

function getServiceName(services: Appointment["services"], fallback: string) {
    if (Array.isArray(services)) {
        return services[0]?.name ?? fallback;
    }

    return services?.name ?? fallback;
}

export default function SchedulingCalendar({
    staff,
    workingHours,
    timeOff,
    appointments,
    timezone,
    initialDate,
}: Props) {
    const t = useTranslations("SchedulingCalendar");
    const locale = useLocale();
    const isArabic = locale === "ar";

    const [weekStart, setWeekStart] = useState(
        getWeekStart(initialDate)
    );

    const days = Array.from({ length: 7 }, (_, index) =>
        addDays(weekStart, index)
    );

    function changeWeek(amount: number) {
        setWeekStart((current) =>
            addDays(current, amount * 7)
        );
    }

    function goToToday() {
        setWeekStart(getWeekStart(initialDate));
    }

    function getDayName(date: string) {
        return new Intl.DateTimeFormat(locale, {
            weekday: "long",
            timeZone: "UTC",
        }).format(new Date(`${date}T12:00:00Z`));
    }

    function getStatusLabel(status: string) {
        const statuses: Record<string, string> = {
            confirmed: t("confirmed"),
            completed: t("completed"),
            cancelled: t("cancelled"),
            no_show: t("noShow"),
        };

        return statuses[status] ?? status;
    }

    return (
        <div className="space-y-5">
            {/* Calendar navigation */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold">
                        {t("weeklySchedule")}
                    </h2>

                    <p className="text-sm text-gray-500">
                        {formatDate(
                            `${weekStart}T12:00:00Z`,
                            "UTC"
                        )}
                        {" – "}
                        {formatDate(
                            `${days[6]}T12:00:00Z`,
                            "UTC"
                        )}
                    </p>
                </div>

                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => changeWeek(-1)}
                        className="rounded border px-3 py-2 text-sm hover:bg-gray-50"
                    >
                        {t("previous")}
                    </button>

                    <button
                        type="button"
                        onClick={goToToday}
                        className="rounded border px-3 py-2 text-sm hover:bg-gray-50"
                    >
                        {t("today")}
                    </button>

                    <button
                        type="button"
                        onClick={() => changeWeek(1)}
                        className="rounded border px-3 py-2 text-sm hover:bg-gray-50"
                    >
                        {t("next")}
                    </button>
                </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-4 text-xs text-gray-600">
                <span>
                    <span className="mr-1 inline-block h-3 w-3 rounded bg-green-100" />
                    {t("workingHours")}
                </span>

                <span>
                    <span className="mr-1 inline-block h-3 w-3 rounded bg-red-100" />
                    {t("timeOff")}
                </span>

                <span>
                    <span className="mr-1 inline-block h-3 w-3 rounded bg-blue-100" />
                    {t("appointment")}
                </span>
            </div>

            {staff.length === 0 ? (
                <p className="rounded-lg border p-6 text-center text-gray-500">
                    {t("noStaff")}
                </p>
            ) : (
                <div className="overflow-x-auto rounded-lg border">
                    <table className="w-full min-w-[1100px] border-collapse text-sm">
                        <thead>
                            <tr className="bg-gray-50">
                                <th
                                    className={`sticky z-10 w-40 border-b border-r bg-gray-50 p-3 ${
                                        isArabic ? "right-0 text-right" : "left-0 text-left"
                                    }`}
                                >
                                    {t("staff")}
                                </th>

                                {days.map((day) => (
                                    <th
                                        key={day}
                                        className="min-w-36 border-b border-r p-3 text-center"
                                    >
                                        <div className="font-semibold">
                                            {getDayName(day)}
                                        </div>

                                        <div className="mt-1 text-xs font-normal text-gray-500">
                                            {formatDate(
                                                `${day}T12:00:00Z`,
                                                "UTC"
                                            )}
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>

                        <tbody>
                            {staff.map((member) => (
                                <tr key={member.id}>
                                    <td
                                        className={`sticky z-10 border-b border-r bg-white p-3 align-top font-semibold ${
                                            isArabic ? "right-0 text-right" : "left-0 text-left"
                                        }`}
                                    >
                                        {member.full_name}
                                    </td>

                                    {days.map((day) => {
                                        const date = new Date(
                                            `${day}T12:00:00Z`
                                        );

                                        const weekday = date.getUTCDay();

                                        const dayHours =
                                            workingHours.filter(
                                                (record) =>
                                                    record.staff_id === member.id &&
                                                    record.day_of_week === weekday
                                            );

                                        const isClosed =
                                            dayHours.some(
                                                (record) => record.is_closed
                                            );

                                        const dayTimeOff =
                                            timeOff.filter((record) => {
                                                if (
                                                    record.staff_id !== member.id
                                                ) {
                                                    return false;
                                                }

                                                const startDay = getDateKey(
                                                    record.starts_at,
                                                    timezone
                                                );

                                                const endDay = getDateKey(
                                                    record.ends_at,
                                                    timezone
                                                );

                                                return (
                                                    day >= startDay &&
                                                    day <= endDay
                                                );
                                            });

                                        const dayAppointments =
                                            appointments.filter(
                                                (appointment) =>
                                                    appointment.staff_id === member.id &&
                                                    getDateKey(
                                                        appointment.starts_at,
                                                        timezone
                                                    ) === day
                                            );

                                        return (
                                            <td
                                                key={day}
                                                className="border-b border-r p-2 align-top"
                                            >
                                                <div className="space-y-2">
                                                    {/* Working hours */}
                                                    {isClosed ? (
                                                        <div className="rounded bg-gray-100 p-2 text-xs text-gray-500">
                                                            {t("closed")}
                                                        </div>
                                                    ) : dayHours.length === 0 ? (
                                                        <div className="text-xs text-gray-400">
                                                            {t("noHours")}
                                                        </div>
                                                    ) : (
                                                        dayHours
                                                            .filter(
                                                                (record) =>
                                                                    !record.is_closed &&
                                                                    record.start_time &&
                                                                    record.end_time
                                                            )
                                                            .map((record) => (
                                                                <div
                                                                    key={record.id}
                                                                    className="rounded bg-green-100 p-2 text-xs text-green-800"
                                                                >
                                                                    <strong>
                                                                        {t("working")}
                                                                    </strong>

                                                                    <div>
                                                                        {record.start_time?.slice(0, 5)}
                                                                        {" – "}
                                                                        {record.end_time?.slice(0, 5)}
                                                                    </div>
                                                                </div>
                                                            ))
                                                    )}

                                                    {/* Time off */}
                                                    {dayTimeOff.map((record) => (
                                                        <div
                                                            key={record.id}
                                                            className="rounded bg-red-100 p-2 text-xs text-red-800"
                                                        >
                                                            <strong>
                                                                {t("timeOff")}
                                                            </strong>

                                                            <div>
                                                                {formatDate(record.starts_at, timezone)}
                                                                {" "}
                                                                {formatTime(record.starts_at, timezone)}
                                                            </div>

                                                            <div>
                                                                {formatDate(record.ends_at, timezone)}
                                                                {" "}
                                                                {formatTime(record.ends_at, timezone)}
                                                            </div>

                                                            {record.reason && (
                                                                <div className="mt-1">
                                                                    {record.reason}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}

                                                    {/* Appointments */}
                                                    {dayAppointments.map(
                                                        (appointment) => (
                                                            <div
                                                                key={appointment.id}
                                                                className="rounded bg-blue-100 p-2 text-xs text-blue-800"
                                                            >
                                                                <strong>
                                                                    {formatTimeRange(
                                                                        appointment.starts_at,
                                                                        appointment.ends_at,
                                                                        timezone
                                                                    )}
                                                                </strong>

                                                                <div className="mt-1">
                                                                    {appointment.customer_name}
                                                                </div>

                                                                <div>
                                                                    {getServiceName(
                                                                        appointment.services,
                                                                        t("service")
                                                                    )}
                                                                </div>

                                                                <div className="mt-1">
                                                                    {getStatusLabel(
                                                                        appointment.status
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )
                                                    )}
                                                </div>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

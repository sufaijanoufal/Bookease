
"use client";

import { useState, useTransition } from "react";
import { updateAppointmentStatus } from "../actions";
import { formatDate, formatTimeRange } from "@/lib/date-time";
import { useLocale, useTranslations } from "next-intl";

type Appointment = {
    id: string;
    customer_name: string;
    customer_phone: string;
    starts_at: string;
    ends_at: string;
    duration_minutes: number;
    price: number;
    status: string;
    services: { name: string } | null;
    staff: { full_name: string } | null;
};

type Props = {
    appointments: Appointment[];
    timezone: string;
};

function getLocalDateKey(date: Date, timezone: string) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;

    return `${year}-${month}-${day}`;
}

function getDateKeyOffset(dateKey: string, offset: number) {
    const [year, month, day] = dateKey.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day + offset));

    return date.toISOString().slice(0, 10);
}

function getAppointmentHour(date: string, timezone: string) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: timezone,
        hour: "2-digit",
        hourCycle: "h23",
    }).formatToParts(new Date(date));

    return Number(parts.find((part) => part.type === "hour")?.value);
}

export default function AppointmentFilters({
    appointments,
    timezone,
}: Props) {
    const t = useTranslations("AppointmentFilters");
    const locale = useLocale();
    const numberLocale = locale === "ar" ? "ar-SA" : "en-IN";

    const [activeFilter, setActiveFilter] = useState("all");
    const [isPending, startTransition] = useTransition();
    const [message, setMessage] = useState("");
    const [updatingId, setUpdatingId] = useState<string | null>(null);

    const [dateFilter, setDateFilter] = useState("all");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [timeFilter, setTimeFilter] = useState("all");
    const [searchTerm, setSearchTerm] = useState("");

    const today = getLocalDateKey(new Date(), timezone);
    const tomorrow = getDateKeyOffset(today, 1);

    const weekDay = new Date(`${today}T12:00:00Z`).getUTCDay();
    const weekStart = getDateKeyOffset(today, -((weekDay + 6) % 7));
    const weekEnd = getDateKeyOffset(weekStart, 6);

    const monthStart = `${today.slice(0, 7)}-01`;

    const monthEnd = getDateKeyOffset(
        `${today.slice(0, 7)}-${new Date(
            Date.UTC(
                Number(today.slice(0, 4)),
                Number(today.slice(5, 7)),
                0
            )
        ).getUTCDate()}`,
        0
    );

    function handleStatusUpdate(
        appointmentId: string,
        status: "completed" | "cancelled" | "confirmed"
    ) {
        const actionLabels = {
            completed: t("confirmComplete"),
            cancelled: t("confirmCancel"),
            confirmed: t("confirmRestore"),
        };

        const confirmed = window.confirm(actionLabels[status]);

        if (!confirmed) return;

        setMessage("");
        setUpdatingId(appointmentId);

        startTransition(async () => {
            try {
                const result = await updateAppointmentStatus(
                    appointmentId,
                    status
                );

                setMessage(t(result.message));
            } catch {
                setMessage(t("updateFailed"));
            } finally {
                setUpdatingId(null);
            }
        });
    }

    const search = searchTerm.trim().toLowerCase();

    const filteredAppointments = appointments.filter((appointment) => {
        const matchesSearch =
            appointment.customer_name.toLowerCase().includes(search) ||
            appointment.customer_phone.includes(search) ||
            (appointment.services?.name ?? "").toLowerCase().includes(search) ||
            (appointment.staff?.full_name ?? "").toLowerCase().includes(search);

        const matchesStatus =
            activeFilter === "all" ||
            appointment.status === activeFilter;

        const appointmentDate = getLocalDateKey(
            new Date(appointment.starts_at),
            timezone
        );

        let matchesDate = true;

        switch (dateFilter) {
            case "today":
                matchesDate = appointmentDate === today;
                break;

            case "tomorrow":
                matchesDate = appointmentDate === tomorrow;
                break;

            case "week":
                matchesDate =
                    appointmentDate >= weekStart &&
                    appointmentDate <= weekEnd;
                break;

            case "month":
                matchesDate =
                    appointmentDate >= monthStart &&
                    appointmentDate <= monthEnd;
                break;

            case "custom":
                matchesDate =
                    (!startDate || appointmentDate >= startDate) &&
                    (!endDate || appointmentDate <= endDate);
                break;
        }

        const hour = getAppointmentHour(
            appointment.starts_at,
            timezone
        );

        let matchesTime = true;

        switch (timeFilter) {
            case "morning":
                matchesTime = hour >= 5 && hour < 12;
                break;

            case "afternoon":
                matchesTime = hour >= 12 && hour < 17;
                break;

            case "evening":
                matchesTime = hour >= 17 && hour < 24;
                break;
        }

        return matchesSearch && matchesStatus && matchesDate && matchesTime;
    });

    function getStatusLabel(status: string) {
        const statusKeys: Record<string, string> = {
            confirmed: "confirmed",
            completed: "completed",
            cancelled: "cancelled",
            no_show: "noShow",
        };

        const key = statusKeys[status];

        return key ? t(key) : status.replaceAll("_", " ");
    }

    return (
        <div>
            {/* Search */}
            <div className="mb-4">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                    {t("searchLabel")}
                </label>

                <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={t("searchPlaceholder")}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-black"
                />
            </div>

            {/* Filters */}
            <div className="mb-4 flex flex-wrap items-end gap-4">
                {/* Date filter */}
                <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                        {t("date")}
                    </label>

                    <select
                        value={dateFilter}
                        onChange={(e) => setDateFilter(e.target.value)}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    >
                        <option value="all">{t("allDates")}</option>
                        <option value="today">{t("today")}</option>
                        <option value="tomorrow">{t("tomorrow")}</option>
                        <option value="week">{t("thisWeek")}</option>
                        <option value="month">{t("thisMonth")}</option>
                        <option value="custom">{t("customRange")}</option>
                    </select>
                </div>

                {/* Custom date range */}
                {dateFilter === "custom" && (
                    <>
                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                {t("from")}
                            </label>

                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                {t("to")}
                            </label>

                            <input
                                type="date"
                                value={endDate}
                                min={startDate || undefined}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                    </>
                )}

                {/* Time filter */}
                <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                        {t("time")}
                    </label>

                    <select
                        value={timeFilter}
                        onChange={(e) => setTimeFilter(e.target.value)}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    >
                        <option value="all">{t("allDay")}</option>
                        <option value="morning">{t("morning")}</option>
                        <option value="afternoon">{t("afternoon")}</option>
                        <option value="evening">{t("evening")}</option>
                    </select>
                </div>

                {/* Status filter */}
                <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                        {t("status")}
                    </label>

                    <select
                        value={activeFilter}
                        onChange={(e) => setActiveFilter(e.target.value)}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    >
                        <option value="all">{t("allStatuses")}</option>
                        <option value="confirmed">{t("confirmed")}</option>
                        <option value="completed">{t("completed")}</option>
                        <option value="cancelled">{t("cancelled")}</option>
                    </select>
                </div>

                {/* Reset filters */}
                <button
                    onClick={() => {
                        setDateFilter("all");
                        setStartDate("");
                        setEndDate("");
                        setTimeFilter("all");
                    }}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                    {t("clearDateTime")}
                </button>
            </div>

            {message && (
                <p className="mb-3 text-sm text-gray-700">
                    {message}
                </p>
            )}

            {/* Appointments table */}
            <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-start text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                        <tr>
                            <th className="p-4">{t("customer")}</th>
                            <th className="p-4">{t("service")}</th>
                            <th className="p-4">{t("staff")}</th>
                            <th className="p-4">{t("dateTime")}</th>
                            <th className="p-4">{t("price")}</th>
                            <th className="p-4">{t("status")}</th>
                        </tr>
                    </thead>

                    <tbody>
                        {filteredAppointments.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={6}
                                    className="p-6 text-center text-gray-500"
                                >
                                    {t("noAppointments")}
                                </td>
                            </tr>
                        ) : (
                            filteredAppointments.map((appointment) => {
                                const appointmentEnded =
                                    new Date(appointment.ends_at).getTime() <=
                                    Date.now();

                                return (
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
                                            {appointment.services?.name ??
                                                t("unknownService")}
                                        </td>

                                        <td className="p-4">
                                            {appointment.staff?.full_name ??
                                                t("unknownStaff")}
                                        </td>

                                        <td className="p-4">
                                            <div>
                                                {formatDate(
                                                    appointment.starts_at,
                                                    timezone
                                                )}
                                            </div>
                                            <div className="text-gray-500">
                                                {formatTimeRange(
                                                    appointment.starts_at,
                                                    appointment.ends_at,
                                                    timezone
                                                )}
                                            </div>
                                        </td>

                                        <td className="p-4">
                                            {Number(appointment.price).toLocaleString(
                                                numberLocale
                                            )}
                                        </td>

                                        <td className="p-4">
                                            <div className="mb-2">
                                                {getStatusLabel(appointment.status)}
                                            </div>

                                            {appointment.status === "confirmed" && (
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        onClick={() =>
                                                            handleStatusUpdate(
                                                                appointment.id,
                                                                "completed"
                                                            )
                                                        }
                                                        disabled={
                                                            (isPending &&
                                                                updatingId === appointment.id) ||
                                                            !appointmentEnded
                                                        }
                                                        title={
                                                            !appointmentEnded
                                                                ? t("availableAfterEnd")
                                                                : t("markCompleted")
                                                        }
                                                        className="rounded bg-green-600 px-3 py-1 text-xs text-white disabled:opacity-50"
                                                    >
                                                        {t("complete")}
                                                    </button>

                                                    <button
                                                        onClick={() =>
                                                            handleStatusUpdate(
                                                                appointment.id,
                                                                "cancelled"
                                                            )
                                                        }
                                                        disabled={
                                                            isPending &&
                                                            updatingId === appointment.id
                                                        }
                                                        className="rounded bg-red-600 px-3 py-1 text-xs text-white disabled:opacity-50"
                                                    >
                                                        {t("cancel")}
                                                    </button>
                                                </div>
                                            )}

                                            {appointment.status === "completed" && (
                                                <button
                                                    onClick={() =>
                                                        handleStatusUpdate(
                                                            appointment.id,
                                                            "confirmed"
                                                        )
                                                    }
                                                    disabled={
                                                        isPending &&
                                                        updatingId === appointment.id
                                                    }
                                                    className="rounded border border-blue-600 px-3 py-1 text-xs text-blue-600 disabled:opacity-50"
                                                >
                                                    {t("reopen")}
                                                </button>
                                            )}

                                            {appointment.status === "cancelled" && (
                                                <button
                                                    onClick={() =>
                                                        handleStatusUpdate(
                                                            appointment.id,
                                                            "confirmed"
                                                        )
                                                    }
                                                    disabled={
                                                        isPending &&
                                                        updatingId === appointment.id
                                                    }
                                                    className="rounded border border-blue-600 px-3 py-1 text-xs text-blue-600 disabled:opacity-50"
                                                >
                                                    {t("restore")}
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

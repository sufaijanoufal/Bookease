
"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import AddStaffForm from "./AddStaffForm";
import StaffServiceAssignment from "./StaffServiceAssignment";
import StaffTimeOffManager from "./StaffTimeOffManager";
import StaffWorkingHoursManager from "./StaffWorkingHoursManager";
import { useTranslations } from "next-intl";

type Staff = {
    id: string;
    full_name: string;
    phone: string | null;
    is_active: boolean;
};

type StaffListProps = {
    businessId: string;
    refreshKey?: number;
    editingStaff: Staff | null;
    setEditingStaff: (staff: Staff | null) => void;
};

export default function StaffList({
    businessId,
    refreshKey,
    editingStaff,
    setEditingStaff,
}: StaffListProps) {
    const t = useTranslations("StaffList");

    const [staff, setStaff] = useState<Staff[]>([]);
    const [loading, setLoading] = useState(true);

    // Fetch staff data without directly updating component state.
    const fetchStaff = useCallback(async () => {
        const supabase = createClient();

        const { data, error } = await supabase
            .from("staff")
            .select("id, full_name, phone, is_active")
            .eq("business_id", businessId)
            .order("created_at", { ascending: false });

        return { data, error };
    }, [businessId]);

    // Update React state after the asynchronous request completes.
    useEffect(() => {
        let active = true;

        fetchStaff().then(({ data, error }) => {
            if (!active) return;

            if (error) {
                console.error("Error fetching staff:", error.message);
            } else {
                setStaff(data ?? []);
            }

            setLoading(false);
        });

        return () => {
            active = false;
        };
    }, [fetchStaff, refreshKey]);

    async function refreshStaff() {
        const { data, error } = await fetchStaff();

        if (error) {
            console.error("Error fetching staff:", error.message);
        } else {
            setStaff(data ?? []);
        }
    }

    async function deactivateStaff(id: string) {
        const supabase = createClient();

        const { error } = await supabase
            .from("staff")
            .update({ is_active: false })
            .eq("id", id);

        if (error) {
            console.error("Staff deactivation error:", error.message);
            alert(t("deactivateError"));
            return;
        }

        await refreshStaff();
    }

    async function activateStaff(id: string) {
        const supabase = createClient();

        const { error } = await supabase
            .from("staff")
            .update({ is_active: true })
            .eq("id", id);

        if (error) {
            console.error("Staff activation error:", error.message);
            alert(t("activateError"));
            return;
        }

        await refreshStaff();
    }

    if (loading) {
        return (
            <p className="mt-8 text-sm text-gray-500">
                {t("loading")}
            </p>
        );
    }

    return (
        <div className="mt-10">
            {/* Staff heading */}
            <div className="mb-5 flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold text-gray-900">
                        {t("title")}
                    </h2>

                    <p className="mt-1 text-sm text-gray-500">
                        {t("description")}
                    </p>
                </div>

                <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
                    {staff.length}{" "}
                    {staff.length === 1 ? t("member") : t("members")}
                </span>
            </div>

            {/* Empty state */}
            {staff.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
                    <div className="text-3xl">♙</div>

                    <h3 className="mt-3 font-semibold text-gray-800">
                        {t("emptyTitle")}
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                        {t("emptyDescription")}
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {staff.map((member) => (
                        <div
                            key={member.id}
                            className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md"
                        >
                            {/* Staff information */}
                            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gray-900 text-lg font-semibold text-white">
                                        {member.full_name.charAt(0).toUpperCase()}
                                    </div>

                                    <div>
                                        <h3 className="font-semibold text-gray-900">
                                            {member.full_name}
                                        </h3>

                                        <p className="mt-1 text-sm text-gray-500">
                                            {member.phone || t("noPhone")}
                                        </p>

                                        <span
                                            className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                                                member.is_active
                                                    ? "bg-green-100 text-green-700"
                                                    : "bg-gray-100 text-gray-600"
                                            }`}
                                        >
                                            {member.is_active
                                                ? t("active")
                                                : t("inactive")}
                                        </span>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setEditingStaff(member)}
                                        className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                                    >
                                        {t("edit")}
                                    </button>

                                    {member.is_active ? (
                                        <button
                                            type="button"
                                            onClick={() => deactivateStaff(member.id)}
                                            className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                                        >
                                            {t("deactivate")}
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => activateStaff(member.id)}
                                            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
                                        >
                                            {t("activate")}
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Edit staff form */}
                            {editingStaff?.id === member.id && (
                                <div className="border-t border-blue-200 bg-blue-50/50 p-5">
                                    <h4 className="mb-3 font-semibold text-gray-900">
                                        {t("edit")} {member.full_name}
                                    </h4>

                                    <AddStaffForm
                                        businessId={businessId}
                                        staff={editingStaff}
                                        onStaffAdded={() => {
                                            setEditingStaff(null);
                                            refreshStaff();
                                        }}
                                        onCancel={() => setEditingStaff(null)}
                                    />
                                </div>
                            )}

                            {/* Management sections */}
                            <div className="border-t border-gray-100 bg-gray-50/70 px-5 py-3">
                                <div className="space-y-2">
                                    <details className="group rounded-lg border border-gray-200 bg-white">
                                        <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-medium text-gray-800">
                                            <span>◇ {t("serviceAssignment")}</span>
                                            <span className="text-gray-400 transition group-open:rotate-180">
                                                ▼
                                            </span>
                                        </summary>

                                        <div className="border-t border-gray-100 p-4">
                                            <StaffServiceAssignment
                                                businessId={businessId}
                                                staffId={member.id}
                                            />
                                        </div>
                                    </details>

                                    <details className="group rounded-lg border border-gray-200 bg-white">
                                        <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-medium text-gray-800">
                                            <span>▤ {t("workingHours")}</span>
                                            <span className="text-gray-400 transition group-open:rotate-180">
                                                ▼
                                            </span>
                                        </summary>

                                        <div className="border-t border-gray-100 p-4">
                                            <StaffWorkingHoursManager
                                                businessId={businessId}
                                                staffId={member.id}
                                            />
                                        </div>
                                    </details>

                                    <details className="group rounded-lg border border-gray-200 bg-white">
                                        <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-medium text-gray-800">
                                            <span>▣ {t("timeOff")}</span>
                                            <span className="text-gray-400 transition group-open:rotate-180">
                                                ▼
                                            </span>
                                        </summary>

                                        <div className="border-t border-gray-100 p-4">
                                            <StaffTimeOffManager
                                                businessId={businessId}
                                                staffId={member.id}
                                            />
                                        </div>
                                    </details>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

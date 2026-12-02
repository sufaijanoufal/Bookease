
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useTranslations } from "next-intl";

type Service = {
    id: string;
    name: string;
    is_active: boolean | null;
};

type StaffServiceAssignmentProps = {
    businessId: string;
    staffId: string;
};

export default function StaffServiceAssignment({
    businessId,
    staffId,
}: StaffServiceAssignmentProps) {

    const t = useTranslations("StaffServiceAssignment");
    const [isOpen, setIsOpen] = useState(false);
    const [services, setServices] = useState<Service[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [initialIds, setInitialIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    // Load services and existing assignments when opened
    useEffect(() => {
        if (!isOpen) return;

        let active = true;

        async function loadData() {
            setLoading(true);
            setErrorMessage("");
            setSuccessMessage("");

            const supabase = createClient();

            const [servicesResult, assignmentsResult] =
                await Promise.all([
                    supabase
                        .from("services")
                        .select("id, name, is_active")
                        .eq("business_id", businessId)
                        .order("name"),

                    supabase
                        .from("staff_services")
                        .select("service_id")
                        .eq("staff_id", staffId),
                ]);

            if (!active) return;

            if (servicesResult.error) {
    console.error("Services loading error:", servicesResult.error.message);
    setErrorMessage(t("loadError"));
} else if (assignmentsResult.error) {
    console.error("Assignments loading error:", assignmentsResult.error.message);
    setErrorMessage(t("loadError"));
}else {
                const availableServices =
                    servicesResult.data ?? [];

                const assignedIds =
                    (assignmentsResult.data ?? []).map(
                        (item) => item.service_id
                    );

                setServices(availableServices);
                setSelectedIds(assignedIds);
                setInitialIds(assignedIds);
            }

            setLoading(false);
        }

        loadData();

        return () => {
            active = false;
        };
  }, [isOpen, businessId, staffId, t]);

    // Select or unselect a service
    function toggleService(serviceId: string) {
        setSelectedIds((current) =>
            current.includes(serviceId)
                ? current.filter((id) => id !== serviceId)
                : [...current, serviceId]
        );

        setSuccessMessage("");
        setErrorMessage("");
    }

    // Save changes to the database
    async function saveAssignments() {
        setSaving(true);
        setErrorMessage("");
        setSuccessMessage("");

        const supabase = createClient();

        const addedIds = selectedIds.filter(
            (id) => !initialIds.includes(id)
        );

        const removedIds = initialIds.filter(
            (id) => !selectedIds.includes(id)
        );

        try {
            // Add newly selected services
            if (addedIds.length > 0) {
                const { error } = await supabase
                    .from("staff_services")
                    .upsert(
                        addedIds.map((serviceId) => ({
                            staff_id: staffId,
                            service_id: serviceId,
                        })),
                        {
                            onConflict: "staff_id,service_id",
                            ignoreDuplicates: true,
                        }
                    );

                if (error) {
                    setErrorMessage(error.message);
                    return;
                }
            }

            // Remove unselected services
            if (removedIds.length > 0) {
                const { error } = await supabase
                    .from("staff_services")
                    .delete()
                    .eq("staff_id", staffId)
                    .in("service_id", removedIds);

                if (error) {
    console.error("Service assignment save error:", error.message);
    setErrorMessage(t("saveError"));
    return;
}
            }

            setInitialIds(selectedIds);
            setSuccessMessage(t("sucess"));
        } catch (error) {
    console.error("Unexpected assignment error:", error);
    setErrorMessage(t("unexpectedError"));
} finally {
            setSaving(false);
        }
    }

    return (
        <div className="mt-4">
            <button
                type="button"
                onClick={() => setIsOpen((current) => !current)}
                className="rounded-md border px-4 py-2 text-sm hover:bg-gray-100"
            >
                {isOpen ? t("hideServices") : t("manageServices")}
            </button>

            {isOpen && (
                <div className="mt-4 rounded-lg border p-4">
                    <h4 className="font-semibold">
                        {t("assignServices")}
                    </h4>

                    {loading ? (
                        <p className="mt-3 text-sm">
                           {t("loading")}
                        </p>
                    ) : (
                        <>
                            {services.length === 0 ? (
                                <p className="mt-3 text-sm text-gray-600">
                                   	{t("empty")}
                                </p>
                            ) : (
                                <div className="mt-3 space-y-3">
                                    {services.map((service) => {
                                        const isSelected =
                                            selectedIds.includes(service.id);

                                        const isInactive =
                                            service.is_active === false;

                                        return (
                                            <label
                                                key={service.id}
                                                className="flex items-center gap-3 text-sm"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    disabled={
                                                        saving ||
                                                        (isInactive && !isSelected)
                                                    }
                                                    onChange={() =>
                                                        toggleService(service.id)
                                                    }
                                                />

                                                <span>
                                                    {service.name}
                                                    {isInactive && (
                                                        <span className="ml-2 text-xs text-gray-500">
                                                             ({t("inactive")})
                                                        </span>
                                                    )}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            )}

                            {errorMessage && (
                                <p className="mt-3 text-sm text-red-600">
                                    {errorMessage}
                                </p>
                            )}

                            {successMessage && (
                                <p className="mt-3 text-sm text-green-600">
                                    {successMessage}
                                </p>
                            )}

                            {services.length > 0 && (
                                <button
                                    type="button"
                                    onClick={saveAssignments}
                                    disabled={saving || loading}
                                    className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {saving ? t("saving") : t("saveAssignments")}
                                </button>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

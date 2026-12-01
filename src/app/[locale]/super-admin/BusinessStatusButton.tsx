
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Props = {
    businessId: string;
    isActive: boolean;
};

export default function BusinessStatusButton({
    businessId,
    isActive,
}: Props) {
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    async function handleToggle() {
        const action = isActive ? "deactivate" : "activate";

        if (!window.confirm(`Are you sure you want to ${action} this business?`)) {
            return;
        }

        setLoading(true);

        const supabase = createClient();

        const { data, error } = await supabase.rpc("toggle_business_status", {
            p_business_id: businessId,
        });

        if (error || !data) {
            alert("Unable to update business status.");
            setLoading(false);
            return;
        }

        router.refresh();
    }

    return (
        <button
            onClick={handleToggle}
            disabled={loading}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 ${
                isActive
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-green-600 hover:bg-green-700"
            }`}
        >
            {loading ? "Updating..." : isActive ? "Deactivate" : "Activate"}
        </button>
    );
}

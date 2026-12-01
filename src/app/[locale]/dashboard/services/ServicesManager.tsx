
"use client";

import { useState } from "react";
import AddServiceForm from "./AddServiceForm";
import ServicesList from "./ServicesList";

type Service = {
    id: string;
    name: string;
    description: string | null;
    duration_minutes: number;
    price: number;
    is_active: boolean;
};

type ServicesManagerProps = {
    businessId: string;
};

export default function ServicesManager({
    businessId,
}: ServicesManagerProps) {
    const [editingService, setEditingService] = useState<Service | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    function handleServiceAdded() {
        setRefreshKey((current) => current + 1);
    }

    return (
        <div>
            {!editingService && (
                <AddServiceForm
                    businessId={businessId}
                    onSuccess={handleServiceAdded}
                />
            )}

            <ServicesList
                businessId={businessId}
                editingService={editingService}
                setEditingService={setEditingService}
                refreshKey={refreshKey}
            />
        </div>
    );
}

"use client";

import { useState } from "react";
import AddStaffForm from "./AddStaffForm";
import StaffList from "./StaffList";

type Staff = {
    id: string;
    full_name: string;
    phone: string | null;
    is_active: boolean;
};

export default function StaffManager({
    businessId,
}:{businessId: string;}) {
    const [refreshKey, setRefreshKey] = useState(0);
    const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
    return (
        <div>
            {!editingStaff && (
    <AddStaffForm
        businessId={businessId}
        onStaffAdded={() => setRefreshKey((key) => key + 1)}
    />
)}
            <StaffList
               businessId={businessId}
               refreshKey={refreshKey}
               editingStaff={editingStaff}
              setEditingStaff={setEditingStaff}
            />

        </div>
    );
}

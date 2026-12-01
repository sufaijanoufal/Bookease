
"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

type AppointmentStatus = "confirmed" | "completed" | "cancelled";

export async function updateAppointmentStatus(
    appointmentId: string,
    status: AppointmentStatus
) {
    const supabase = await createClient();

    const {
        data: { user },
        error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
        return {
            success: false,
            message: "notLoggedIn",
        };
    }

    // Fetch the current appointment status and end time.
    const { data: appointment, error: fetchError } = await supabase
        .from("appointments")
        .select("id, status, ends_at")
        .eq("id", appointmentId)
        .maybeSingle();

    if (fetchError || !appointment) {
        return {
            success: false,
            message: "appointmentNotFound",
        };
    }

    // Prevent completing an appointment before it ends.
    if (
        status === "completed" &&
        appointment.status === "confirmed" &&
        new Date(appointment.ends_at).getTime() > Date.now()
    ) {
        return {
            success: false,
            message: "cannotCompleteEarly",
        };
    }

    // Allow only the intended status transitions.
    const allowedTransitions: Record<string, AppointmentStatus[]> = {
        confirmed: ["completed", "cancelled"],
        completed: ["confirmed"],
        cancelled: ["confirmed"],
    };

    if (!allowedTransitions[appointment.status]?.includes(status)) {
        return {
            success: false,
            message: "invalidStatusChange",
        };
    }

    const { data: updatedAppointment, error: updateError } = await supabase
        .from("appointments")
        .update({ status })
        .eq("id", appointmentId)
        .select("id")
        .maybeSingle();

    if (updateError || !updatedAppointment) {
        return {
            success: false,
            message: "updateFailed",
        };
    }

    revalidatePath("/dashboard");

    return {
        success: true,
        message: "updateSuccess",
    };
}

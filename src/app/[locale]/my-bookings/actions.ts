
"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendBookingCancellationEmail } from "@/lib/email/booking-cancellation";

export async function cancelBooking(appointmentId: string) {
    const supabase = await createClient();

    // 1. Cancel using the authenticated customer's session.
    const { data, error } = await supabase.rpc("cancel_my_booking", {
        p_appointment_id: appointmentId,
    });

  if (error) {
    console.error("Cancellation error:", error.message);
    return { success: false, error: "CANCELLATION_FAILED" };
}

   if (!data) {
    return {
        success: false,
        error: "BOOKING_NOT_CANCELLABLE",
    };
}
    // 2. Retrieve appointment details using the server-only admin client.
    try {
        const admin = createAdminClient();

        const { data: appointment, error: appointmentError } = await admin
            .from("appointments")
            .select(
                "business_id, service_id, staff_id, customer_name, customer_email, starts_at"
            )
            .eq("id", appointmentId)
            .single();

        if (appointmentError || !appointment) {
            throw new Error("Could not retrieve appointment details.");
        }

        // 3. Send an email only if the customer provided an email.
        if (appointment.customer_email?.trim()) {
            const { data: business, error: businessError } = await admin
                .from("businesses")
                .select("name, timezone")
                .eq("id", appointment.business_id)
                .single();

            if (businessError || !business) {
                throw new Error("Could not retrieve business details.");
            }

            const { data: service, error: serviceError } = await admin
                .from("services")
                .select("name")
                .eq("id", appointment.service_id)
                .single();

            if (serviceError || !service) {
                throw new Error("Could not retrieve service details.");
            }

            const { data: staff, error: staffError } = await admin
                .from("staff")
                .select("full_name")
                .eq("id", appointment.staff_id)
                .single();

            if (staffError || !staff) {
                throw new Error("Could not retrieve staff details.");
            }

            await sendBookingCancellationEmail({
                customerName: appointment.customer_name,
                customerEmail: appointment.customer_email.trim(),
                businessName: business.name,
                serviceName: service.name,
                staffName: staff.full_name,
                startsAt: appointment.starts_at,
                timezone: business.timezone,
            });

            console.log("Cancellation email sent.");
        }
    } catch (emailError) {
        // A failed email must not undo a successful cancellation.
        console.error("Cancellation email failed:", emailError);
    }

    return { success: true, error: null };
}

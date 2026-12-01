
"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendBookingConfirmationEmail } from "@/lib/email/booking-confirmation";
import { sendNewBookingOwnerEmail } from "@/lib/email/new-booking-owner";
import { getTranslations } from "next-intl/server";

export type AvailableSlot = {
  staff_id: string;
  staff_name: string;
  starts_at: string;
  ends_at: string;
};

export async function getAvailableSlots(
  businessId: string,
  serviceId: string,
  date: string
): Promise<{
  data: AvailableSlot[];
  error: string | null;
}> {

  const t = await getTranslations("BookingActions");
  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "get_available_slots",
    {
      p_business_id: businessId,
      p_service_id: serviceId,
      p_date: date,
    }
  );

  if (error) {
    console.error("Availability error:", error.message);

    return {
  data: [],
  error: t("availabilityError"),
};
  }

  return {
    data: data ?? [],
    error: null,
  };
}


export type CreateAppointmentInput = {
  businessId: string;
  serviceId: string;
  staffId: string;
  startsAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
};

export type CreatedAppointment = {
  appointment_id: string;
  starts_at: string;
  ends_at: string;
  booking_status: string;
};



export async function createPublicAppointment(
  input: CreateAppointmentInput
): Promise<{
  data: CreatedAppointment | null;
  error: string | null;
}> {

  const t = await getTranslations("BookingActions");
  const supabase = await createClient();

  // 1. Create the appointment using the existing RPC.
  const { data, error } = await supabase.rpc(
    "create_public_appointment",
    {
      p_business_id: input.businessId,
      p_service_id: input.serviceId,
      p_staff_id: input.staffId,
      p_starts_at: input.startsAt,
      p_customer_name: input.customerName,
      p_customer_phone: input.customerPhone,
      p_customer_email: input.customerEmail?.trim() || null,
    }
  );

  if (error) {
    console.error("Booking error:", error.message);

    return {
  data: null,
  error: t("bookingError"),
};
  }

  const appointment = data?.[0] as CreatedAppointment | undefined;

  if (!appointment) {
    return {
  data: null,
  error: t("appointmentDetailsError"),
};
  }

  // 2. Retrieve appointment and related details.
  try {
    const admin = createAdminClient();

    const { data: savedAppointment, error: appointmentError } =
      await admin
        .from("appointments")
        .select(
          "business_id, service_id, staff_id, customer_name, customer_phone, customer_email, starts_at"
        )
        .eq("id", appointment.appointment_id)
        .single();

    if (appointmentError || !savedAppointment) {
      throw new Error("Could not retrieve the saved appointment.");
    }

    // 3. Retrieve business details, including owner_id.
    const { data: business, error: businessError } = await admin
      .from("businesses")
      .select("name, timezone, owner_id")
      .eq("id", savedAppointment.business_id)
      .single();

    if (businessError || !business) {
      throw new Error("Could not retrieve business details.");
    }

    // 4. Retrieve service details.
    const { data: service, error: serviceError } = await admin
      .from("services")
      .select("name")
      .eq("id", savedAppointment.service_id)
      .single();

    if (serviceError || !service) {
      throw new Error("Could not retrieve service details.");
    }

    // 5. Retrieve staff details.
    const { data: staff, error: staffError } = await admin
      .from("staff")
      .select("full_name")
      .eq("id", savedAppointment.staff_id)
      .single();

    if (staffError || !staff) {
      throw new Error("Could not retrieve staff details.");
    }

    // 6. Send customer confirmation email if an email was provided.
    if (savedAppointment.customer_email?.trim()) {
      try {
        await sendBookingConfirmationEmail({
          customerName: savedAppointment.customer_name,
          customerEmail: savedAppointment.customer_email.trim(),
          businessName: business.name,
          serviceName: service.name,
          staffName: staff.full_name,
          startsAt: savedAppointment.starts_at,
          timezone: business.timezone,
        });

        console.log("Booking confirmation email sent.");
      } catch (emailError) {
        console.error("Customer confirmation email failed:", emailError);
      }
    }

    // 7. Retrieve the business owner's profile.
    const { data: ownerProfile, error: profileError } = await admin
      .from("profiles")
      .select("full_name")
      .eq("id", business.owner_id)
      .single();

    if (profileError || !ownerProfile) {
      throw new Error("Could not retrieve business owner profile.");
    }

    // 8. Retrieve the owner's email from Supabase Auth.
    const { data: ownerData, error: ownerError } =
      await admin.auth.admin.getUserById(business.owner_id);

    if (ownerError || !ownerData.user?.email) {
      throw new Error("Could not retrieve business owner email.");
    }

    // 9. Send the new-booking notification to the owner.
    await sendNewBookingOwnerEmail({
      ownerEmail: ownerData.user.email,
      ownerName: ownerProfile.full_name || "Business Owner",
      businessName: business.name,
      customerName: savedAppointment.customer_name,
      customerPhone: savedAppointment.customer_phone,
      customerEmail: savedAppointment.customer_email || "",
      serviceName: service.name,
      staffName: staff.full_name,
      startsAt: savedAppointment.starts_at,
      timezone: business.timezone,
    });

    console.log("Business owner notification email sent.");

  } catch (emailError) {
    // Email failures must never undo a successful booking.
    console.error("Booking notification failed:", emailError);
  }

  // 10. Return the successful booking.
  return {
    data: appointment,
    error: null,
  };
}

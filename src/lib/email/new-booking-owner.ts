
import "server-only";

type NewBookingOwnerEmail = {
    ownerEmail: string;
    ownerName: string;
    businessName: string;
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    serviceName: string;
    staffName: string;
    startsAt: string;
    timezone: string;
};

function escapeHtml(value: string) {
    return value.replace(/[&<>"']/g, (character) => {
        const entities: Record<string, string> = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        };

        return entities[character];
    });
}

export async function sendNewBookingOwnerEmail(
    booking: NewBookingOwnerEmail
) {
    const { getResendClient } = await import("@/lib/resend");
    const resend = getResendClient();

    const dateTime = new Intl.DateTimeFormat("en-IN", {
        dateStyle: "full",
        timeStyle: "short",
        timeZone: booking.timezone,
    }).format(new Date(booking.startsAt));

    const { data, error } = await resend.emails.send({
        from: "BookEase <onboarding@resend.dev>",
        to: [booking.ownerEmail],
        subject: `New appointment - ${booking.businessName}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 24px;">
                <h2>You have a new appointment!</h2>

                <p>Hello ${escapeHtml(booking.ownerName)},</p>
                <p>A customer has booked an appointment at your business.</p>

                <div style="background: #f8fafc; padding: 20px; border-radius: 8px;">
                    <h3>Appointment details</h3>
                    <p><strong>Business:</strong> ${escapeHtml(booking.businessName)}</p>
                    <p><strong>Service:</strong> ${escapeHtml(booking.serviceName)}</p>
                    <p><strong>Staff:</strong> ${escapeHtml(booking.staffName)}</p>
                    <p><strong>Date and time:</strong> ${escapeHtml(dateTime)}</p>
                </div>

                <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-top: 16px;">
                    <h3>Customer details</h3>
                    <p><strong>Name:</strong> ${escapeHtml(booking.customerName)}</p>
                    <p><strong>Phone:</strong> ${escapeHtml(booking.customerPhone)}</p>
                    <p><strong>Email:</strong> ${escapeHtml(booking.customerEmail || "Not provided")}</p>
                </div>

                <p>Thank you for using BookEase!</p>
            </div>
        `,
    });

    if (error) {
        throw new Error(error.message);
    }

    return data;
}

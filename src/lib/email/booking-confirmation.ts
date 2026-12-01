
import "server-only";

type BookingConfirmationEmail = {
    customerName: string;
    customerEmail: string;
    businessName: string;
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

export async function sendBookingConfirmationEmail(
    booking: BookingConfirmationEmail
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
        to: [booking.customerEmail],
        subject: `Booking confirmed - ${booking.businessName}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 24px;">
                <h2>Your appointment is confirmed!</h2>
                <p>Hello ${escapeHtml(booking.customerName)},</p>
                <p>Your appointment has been successfully booked.</p>

                <div style="background: #f8fafc; padding: 20px; border-radius: 8px;">
                    <p><strong>Business:</strong> ${escapeHtml(booking.businessName)}</p>
                    <p><strong>Service:</strong> ${escapeHtml(booking.serviceName)}</p>
                    <p><strong>Staff:</strong> ${escapeHtml(booking.staffName)}</p>
                    <p><strong>Date and time:</strong> ${escapeHtml(dateTime)}</p>
                </div>

                <p>Thank you for choosing BookEase!</p>
            </div>
        `,
    });

    if (error) {
        throw new Error(error.message);
    }

    return data;
}

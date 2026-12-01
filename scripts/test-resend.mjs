
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

const { data, error } = await resend.emails.send({
    from: "BookEase <onboarding@resend.dev>",
    to: ["sufaijaoct2@gmail.com"],
    subject: "BookEase email test",
    html: "<h2>Welcome to BookEase!</h2><p>Resend email integration is working.</p>",
});

if (error) {
    console.error("Email failed:", error);
} else {
    console.log("Email sent successfully:", data);
}


"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { cancelBooking } from "./actions";

type Props = {
    appointmentId: string;
};

export default function CancelBookingButton({ appointmentId }: Props) {
    const t = useTranslations("CancelBookingButton");
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const router = useRouter();

    async function handleCancel() {
        const confirmed = window.confirm(t("confirmCancel"));

        if (!confirmed) return;

        setLoading(true);
        setMessage("");

        try {
            const result = await cancelBooking(appointmentId);

           if (!result.success) {
    if (result.error === "BOOKING_NOT_CANCELLABLE") {
        setMessage(t("bookingNotCancellable"));
    } else {
        setMessage(t("cancellationFailed"));
    }

    setLoading(false);
    return;
}

            router.refresh();
        } catch (error) {
            console.error("Cancellation failed:", error);
            setMessage(t("unexpectedError"));
            setLoading(false);
        }
    }

    return (
        <div className="mt-4">
            <button
                onClick={handleCancel}
                disabled={loading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
                {loading ? t("cancelling") : t("cancelBooking")}
            </button>

            {message && (
                <p className="mt-2 text-sm text-red-600">{message}</p>
            )}
        </div>
    );
}

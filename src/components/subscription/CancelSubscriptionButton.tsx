"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
    planName: string;
    periodEnd: string | null;
    locale: "en" | "ar";
};

export default function CancelSubscriptionButton({
    planName,
    periodEnd,
    locale,
}: Props) {
    const router = useRouter();

    const [showConfirmation, setShowConfirmation] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const formattedDate = periodEnd
        ? new Intl.DateTimeFormat(
              locale === "ar" ? "ar-EG-u-ca-gregory" : "en-IN",
              {
                  dateStyle: "medium",
                  timeZone: "Asia/Riyadh",
              }
          ).format(new Date(periodEnd))
        : "Not available";

    async function handleCancel() {
        setLoading(true);
        setError("");

        try {
            const response = await fetch("/api/subscription/cancel", {
                method: "POST",
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "Cancellation failed.");
            }

            setShowConfirmation(false);
            router.refresh();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Something went wrong."
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setShowConfirmation(true)}
                className="mt-5 rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
            >
                Cancel Subscription
            </button>

            {showConfirmation && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cancel-title"
                        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
                    >
                        <h2
                            id="cancel-title"
                            className="text-xl font-bold text-gray-900"
                        >
                            Cancel your {planName} subscription?
                        </h2>

                        <p className="mt-3 text-sm leading-6 text-gray-600">
                            Your current billing period is scheduled to end
                            on{" "}
                            <strong>{formattedDate}</strong>.
                        </p>

                        <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-4">
                            <p className="font-semibold text-red-800">
                                If you cancel now:
                            </p>

                            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-700">
                                <li>Your subscription will end immediately.</li>
                                <li>You will lose access to {planName} features.</li>
                                <li>Public booking will be disabled.</li>
                                <li>You can purchase a new plan later.</li>
                            </ul>
                        </div>

                        {error && (
                            <p className="mt-3 text-sm text-red-600">
                                {error}
                            </p>
                        )}

                        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                disabled={loading}
                                onClick={() => setShowConfirmation(false)}
                                className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
                            >
                                Keep Subscription
                            </button>

                            <button
                                type="button"
                                disabled={loading}
                                onClick={handleCancel}
                                className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                            >
                                {loading ? "Cancelling..." : "Cancel Now"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
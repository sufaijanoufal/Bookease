
"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";


type PaymentIntentData = {
    paymentId: string;
    intentId: string;
    clientSecret: string;
    amount: number;
    currency: string;
    planName: string;
    publishableKey: string;
};

type MoyasarConfig = {
    element: string;
    amount: number;
    currency: string;
    description: string;
    publishable_api_key: string;
    callback_url: string;
    methods: string[];
    use_payment_intent: boolean;
    payment_intent: {
        id: string;
        client_secret: string;
    };
    metadata: Record<string, string>;
};

declare global {
    interface Window {
        Moyasar?: {
            init: (config: MoyasarConfig) => void;
        };
    }
}

type Props = {
    planId: string;
    locale: "en" | "ar";
};

export default function MoyasarPaymentForm({ planId, locale }: Props) {
    const [loading, setLoading] = useState(false);
    const [scriptReady, setScriptReady] = useState(false);
    const [intent, setIntent] = useState<PaymentIntentData | null>(null);
    const [error, setError] = useState("");

    const initializedIntent = useRef<string | null>(null);

    async function startPayment() {
        setLoading(true);
        setError("");
        setIntent(null);
        initializedIntent.current = null;

        try {
            const response = await fetch(
                "/api/subscription/payment-intent",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ planId, locale }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to start payment."
                );
            }

            setIntent(data as PaymentIntentData);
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

    useEffect(() => {
        if (!intent || !scriptReady || !window.Moyasar) {
            return;
        }

        if (initializedIntent.current === intent.intentId) {
            return;
        }

        const container = document.getElementById(
            "moyasar-payment-form"
        );

        if (!container) return;

        container.innerHTML = "";

        window.Moyasar.init({
            element: "#moyasar-payment-form",
            amount: intent.amount,
            currency: intent.currency,
            description: `BookEase ${intent.planName} subscription`,
            publishable_api_key: intent.publishableKey,
            callback_url: `${window.location.origin}/api/subscription/payment-return?locale=${locale}`,
            methods: ["creditcard"],
            use_payment_intent: true,
            payment_intent: {
                id: intent.intentId,
                client_secret: intent.clientSecret,
            },
            metadata: {
                bookease_payment_id: intent.paymentId,
            },
        });

        initializedIntent.current = intent.intentId;
    }, [intent, scriptReady]);

    return (
        <div className="space-y-5">
            <link
                rel="stylesheet"
                href="https://cdn.jsdelivr.net/npm/moyasar-payment-form@2.3.1/dist/moyasar.css"
            />

            <Script
                src="https://cdn.jsdelivr.net/npm/moyasar-payment-form@2.3.1/dist/moyasar.umd.min.js"
                strategy="afterInteractive"
                onReady={() => setScriptReady(true)}
            />

            {!intent && (
                <button
                    type="button"
                    onClick={startPayment}
                    disabled={loading || !scriptReady}
                    className="w-full rounded-lg bg-blue-600 px-5 py-3 font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading
                        ? "Preparing payment..."
                        : !scriptReady
                          ? "Loading payment service..."
                          : "Continue to payment"}
                </button>
            )}

            {error && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </p>
            )}

            {intent && (
                <div className="space-y-3">
                    <p className="text-sm text-gray-600">
                        Complete your payment securely using the form below.
                    </p>

                    <div id="moyasar-payment-form" />
                </div>
            )}
        </div>
    );
}

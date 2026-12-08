
import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

type MoyasarWebhookPayload = {
    id: string;
    type: string;
    created_at: string;
    secret_token?: string;
    live?: boolean;
    data?: {
        id?: string;
        status?: string;
        amount?: number;
        currency?: string;
        metadata?: Record<string, string>;
    };
};

type MoyasarPayment = {
    id: string;
    status: string;
    amount: number;
    currency: string;
    updated_at: string;
    metadata?: Record<string, string>;
};

type MoyasarPaymentIntent = {
    id: string;
    status: string;
    amount: number;
    currency: string;
};

function validSecret(received: string, expected: string) {
    const receivedBuffer = Buffer.from(received);
    const expectedBuffer = Buffer.from(expected);

    return (
        receivedBuffer.length === expectedBuffer.length &&
        timingSafeEqual(receivedBuffer, expectedBuffer)
    );
}

export async function POST(request: NextRequest) {
    try {
        // 1. Read and validate the webhook secret.
        const webhookSecret = process.env.MOYASAR_WEBHOOK_SECRET;
        const moyasarSecretKey = process.env.MOYASAR_SECRET_KEY;

        if (!webhookSecret || !moyasarSecretKey) {
            console.error("Moyasar webhook environment variables are missing.");
            return NextResponse.json(
                { error: "Webhook is not configured." },
                { status: 500 }
            );
        }

        const rawBody = await request.text();
        let payload: MoyasarWebhookPayload;

        try {
            payload = JSON.parse(rawBody) as MoyasarWebhookPayload;
        } catch {
            return NextResponse.json(
                { error: "Invalid webhook payload." },
                { status: 400 }
            );
        }

        if (
            typeof payload.secret_token !== "string" ||
            !validSecret(payload.secret_token, webhookSecret)
        ) {
            return NextResponse.json(
                { error: "Unauthorized webhook." },
                { status: 401 }
            );
        }

        // 2. Handle Moyasar's webhook verification event.
        if (payload.type === "webhook_verification") {
            console.info(
                "Moyasar webhook verification code:",
                (payload as MoyasarWebhookPayload & {
                    data?: { verification_code?: string };
                }).data?.verification_code
            );

            return NextResponse.json({ received: true });
        }

        // 3. We only process successful payment events.
        if (payload.type !== "payment_paid") {
            return NextResponse.json({
                received: true,
                ignored: true,
            });
        }

        const eventPaymentId = payload.data?.id;

        if (
            typeof eventPaymentId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                eventPaymentId
            )
        ) {
            return NextResponse.json(
                { error: "Invalid payment reference." },
                { status: 400 }
            );
        }

        const authorization =
            `Basic ${Buffer.from(`${moyasarSecretKey}:`).toString("base64")}`;

        // 4. Fetch the payment directly from Moyasar.
        const paymentResponse = await fetch(
            `https://api.moyasar.com/v1/payments/${encodeURIComponent(eventPaymentId)}`,
            {
                method: "GET",
                headers: {
                    Authorization: authorization,
                    Accept: "application/json",
                },
                cache: "no-store",
            }
        );

        if (!paymentResponse.ok) {
            console.error(
                "Moyasar webhook payment lookup failed:",
                paymentResponse.status
            );

            return NextResponse.json(
                { error: "Could not verify payment." },
                { status: 502 }
            );
        }

        const payment =
            (await paymentResponse.json()) as MoyasarPayment;

        if (
            payment.id !== eventPaymentId ||
            payment.status !== "paid"
        ) {
            return NextResponse.json(
                { error: "Payment is not confirmed as paid." },
                { status: 400 }
            );
        }

        // 5. Find the matching BookEase payment using payment metadata.
        const bookEasePaymentId =
            payment.metadata?.bookease_payment_id;

        if (
            !bookEasePaymentId ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                bookEasePaymentId
            )
        ) {
            return NextResponse.json(
                { error: "BookEase payment reference is missing." },
                { status: 400 }
            );
        }

        const admin = createAdminClient();

        const { data: localPayment, error: paymentError } =
            await admin
                .from("payments")
                .select(`
                    id,
                    subscription_id,
                    amount,
                    currency,
                    status,
                    payment_gateway,
                    moyasar_payment_intent_id,
                    target_plan_id
                `)
                .eq("id", bookEasePaymentId)
                .maybeSingle();

        if (paymentError || !localPayment) {
            console.error("BookEase payment lookup failed:", paymentError);

            return NextResponse.json(
                { error: "BookEase payment was not found." },
                { status: 404 }
            );
        }

        // 6. Confirm the payment belongs to the expected Moyasar intent.
        if (
            localPayment.payment_gateway !== "moyasar" ||
            !localPayment.moyasar_payment_intent_id ||
            !localPayment.target_plan_id
        ) {
            return NextResponse.json(
                { error: "Payment reference does not match." },
                { status: 400 }
            );
        }

        // 7. Verify the intent directly with Moyasar.
        const intentResponse = await fetch(
            `https://api.moyasar.com/v1/payment_intents/${encodeURIComponent(
                localPayment.moyasar_payment_intent_id
            )}`,
            {
                method: "GET",
                headers: {
                    Authorization: authorization,
                    Accept: "application/json",
                },
                cache: "no-store",
            }
        );

        if (!intentResponse.ok) {
            console.error(
                "Moyasar webhook intent lookup failed:",
                intentResponse.status
            );

            return NextResponse.json(
                { error: "Could not verify payment intent." },
                { status: 502 }
            );
        }

        const intent =
            (await intentResponse.json()) as MoyasarPaymentIntent;

        if (
            intent.id !== localPayment.moyasar_payment_intent_id ||
            intent.status !== "fulfilled"
        ) {
            return NextResponse.json(
                { error: "Payment intent is not fulfilled." },
                { status: 400 }
            );
        }

        // 8. Match amount and currency against BookEase records.
        const expectedAmount = Math.round(
            Number(localPayment.amount) * 100
        );

        const expectedCurrency =
            String(localPayment.currency).toUpperCase();

        if (
            !Number.isSafeInteger(expectedAmount) ||
            payment.amount !== expectedAmount ||
            intent.amount !== expectedAmount ||
            payment.currency.toUpperCase() !== expectedCurrency ||
            intent.currency.toUpperCase() !== expectedCurrency
        ) {
            return NextResponse.json(
                { error: "Payment amount or currency does not match." },
                { status: 400 }
            );
        }

        // 9. Activate the subscription through the existing
        // idempotent database function.
        const paidAt = payment.updated_at;

        if (!paidAt || Number.isNaN(Date.parse(paidAt))) {
            return NextResponse.json(
                { error: "Invalid payment timestamp." },
                { status: 400 }
            );
        }

        const { error: activationError } = await admin.rpc(
            "activate_paid_subscription",
            {
                p_payment_id: localPayment.id,
                p_gateway_transaction_id: payment.id,
                p_paid_at: paidAt,
            }
        );

        if (activationError) {
            console.error(
                "Webhook subscription activation failed:",
                activationError
            );

            return NextResponse.json(
                { error: "Subscription activation failed." },
                { status: 500 }
            );
        }

        return NextResponse.json({
            received: true,
            status: "success",
        });
    } catch (error) {
        console.error("Moyasar webhook error:", error);

        return NextResponse.json(
            { error: "Webhook processing failed." },
            { status: 500 }
        );
    }
}

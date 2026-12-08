
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type MoyasarPayment = {
    id: string;
    status: string;
    amount: number;
    currency: string;
    created_at: string;
    updated_at: string;
    metadata?: Record<string, string>;
};

type MoyasarPaymentIntent = {
    id: string;
    status: string;
    amount: number;
    currency: string;
};

type RequestBody = {
    paymentId?: string;
};

export async function POST(request: NextRequest) {
    try {
        // 1. Authenticate the signed-in user.
const supabase = await createClient();

const {
    data: { user },
    error: authError,
} = await supabase.auth.getUser();

if (authError || !user) {
    return NextResponse.json(
        { error: "Please sign in to verify this payment." },
        { status: 401 }
    );
}

// 2. Verify business ownership.
const { data: business, error: businessError } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();

if (businessError || !business) {
    return NextResponse.json(
        { error: "Business not found." },
        { status: 404 }
    );
}
        // 1. Validate the supplied Moyasar payment ID.
        let body: RequestBody;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 }
            );
        }

        const moyasarPaymentId = body.paymentId;

        if (
            typeof moyasarPaymentId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                moyasarPaymentId
            )
        ) {
            return NextResponse.json(
                { error: "Invalid payment ID." },
                { status: 400 }
            );
        }

        // 2. Get the server-side Moyasar secret key.
        const secretKey = process.env.MOYASAR_SECRET_KEY;

        if (!secretKey) {
            throw new Error("Moyasar secret key is missing.");
        }

        const authorization =
            `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`;

        // 3. Fetch the actual payment directly from Moyasar.
        const paymentResponse = await fetch(
            `https://api.moyasar.com/v1/payments/${encodeURIComponent(
                moyasarPaymentId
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

        if (!paymentResponse.ok) {
            console.error(
                "Moyasar payment lookup failed:",
                paymentResponse.status
            );

            return NextResponse.json(
                { error: "Unable to verify payment with Moyasar." },
                { status: 502 }
            );
        }

        const moyasarPayment =
            (await paymentResponse.json()) as MoyasarPayment;

        // 4. Only a paid transaction can activate a subscription.
       // 4. Check the actual payment status.
if (moyasarPayment.status === "initiated") {
    return NextResponse.json(
        {
            status: "processing",
            message: "Payment is still being processed.",
        },
        { status: 202 }
    );
}

if (
    moyasarPayment.status !== "paid" &&
    moyasarPayment.status !== "failed"
) {
    return NextResponse.json(
        {
            status: "failed",
            message: "Payment was not successful.",
        },
        { status: 400 }
    );
}

        // 5. Get the BookEase payment ID from Moyasar metadata.
        const bookEasePaymentId =
            moyasarPayment.metadata?.bookease_payment_id;

        if (
            !bookEasePaymentId ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                bookEasePaymentId
            )
        ) {
            return NextResponse.json(
                { error: "Payment reference could not be verified." },
                { status: 400 }
            );
        }

        const admin = createAdminClient();

      // 6. Find the matching BookEase payment record.
const { data: localPayment, error: localPaymentError } =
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

if (localPaymentError || !localPayment) {
    console.error(
        "BookEase payment lookup failed:",
        localPaymentError
    );

    return NextResponse.json(
        { error: "BookEase payment record was not found." },
        { status: 404 }
    );
}

// 7. Verify that this payment belongs to the authenticated user's business.
const { data: paymentSubscription, error: subscriptionError } =
    await admin
        .from("subscriptions")
        .select("id, business_id")
        .eq("id", localPayment.subscription_id)
        .maybeSingle();

if (
    subscriptionError ||
    !paymentSubscription ||
    paymentSubscription.business_id !== business.id
) {
    return NextResponse.json(
        { error: "You are not authorized to verify this payment." },
        { status: 403 }
    );
}

// 8. Verify that this payment belongs to the expected intent.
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

// 9. Verify the intent directly with Moyasar.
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
        "Moyasar intent lookup failed:",
        intentResponse.status
    );

    return NextResponse.json(
        { error: "Unable to verify payment intent." },
        { status: 502 }
    );
}

const moyasarIntent =
    (await intentResponse.json()) as MoyasarPaymentIntent;

if (
    moyasarIntent.id !== localPayment.moyasar_payment_intent_id ||
    moyasarIntent.status !== "fulfilled"
) {
    return NextResponse.json(
        { error: "Payment intent has not been fulfilled." },
        { status: 400 }
    );
}


        // 9. Match the payment and intent against the BookEase record.
        const expectedAmount = Math.round(
            Number(localPayment.amount) * 100
        );

        const expectedCurrency =
            String(localPayment.currency).toUpperCase();

        if (
            !Number.isSafeInteger(expectedAmount) ||
            moyasarPayment.amount !== expectedAmount ||
            moyasarIntent.amount !== expectedAmount ||
            moyasarPayment.currency.toUpperCase() !== expectedCurrency ||
            moyasarIntent.currency.toUpperCase() !== expectedCurrency ||
            moyasarPayment.id !== moyasarPaymentId
        ) {
            return NextResponse.json(
                { error: "Payment amount or currency does not match." },
                { status: 400 }
            );
        }

        // 10. Release the reservation if Moyasar confirms a declined payment.
if (moyasarPayment.status === "failed") {
    const { error: updateError } = await admin
        .from("payments")
        .update({ status: "failed" })
        .eq("id", localPayment.id)
        .eq("status", "pending");

    if (updateError) {
        console.error(
            "Could not release failed payment:",
            updateError
        );

        return NextResponse.json(
            { error: "Could not update the failed payment record." },
            { status: 500 }
        );
    }

    return NextResponse.json({
        status: "failed",
        message: "Payment was declined. You can try again.",
    });
}
        // 10. Activate the subscription using the protected database function.
        const paidAt = moyasarPayment.updated_at;

        if (!paidAt || Number.isNaN(Date.parse(paidAt))) {
            throw new Error("Invalid payment timestamp from Moyasar.");
        }

        const { data: activationResult, error: activationError } =
            await admin.rpc("activate_paid_subscription", {
                p_payment_id: localPayment.id,
                p_gateway_transaction_id: moyasarPayment.id,
                p_paid_at: paidAt,
            });

        if (activationError) {
            console.error(
                "Subscription activation failed:",
                activationError
            );

            return NextResponse.json(
                { error: "Payment verified, but subscription activation failed. Please contact support." },
                { status: 500 }
            );
        }

        return NextResponse.json({
            status: "success",
            message: "Payment verified and subscription activated.",
            activation: activationResult,
        });
    } catch (error) {
        console.error("Payment verification error:", error);

        return NextResponse.json(
            { error: "Something went wrong while verifying payment." },
            { status: 500 }
        );
    }
}

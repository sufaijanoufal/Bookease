
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type RequestBody = {
    planId?: string;
    locale?: string;
};

type MoyasarIntentResponse = {
    id: string;
    client_secret: string;
    amount: number;
    currency: string;
    status: string;
};

export async function POST(request: NextRequest) {
    let admin: ReturnType<typeof createAdminClient> | null = null;
    let reservedPaymentId: string | null = null;

    try {
        // 1. Basic same-origin protection.
        const origin = request.headers.get("origin");
        const requestOrigin = new URL(request.url).origin;

        if (origin && origin !== requestOrigin) {
            return NextResponse.json(
                { error: "Invalid request origin." },
                { status: 403 }
            );
        }

        // 2. Validate request body.
        let body: RequestBody;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 }
            );
        }

        const planId = body.planId;
        const locale = body.locale;

        if (locale !== "en" && locale !== "ar") {
            return NextResponse.json(
                { error: "Invalid locale." },
                { status: 400 }
            );
        }

        if (
            typeof planId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                planId
            )
        ) {
            return NextResponse.json(
                { error: "Invalid plan." },
                { status: 400 }
            );
        }

        // 3. Authenticate the signed-in user.
        const supabase = await createClient();

        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json(
                { error: "Please sign in to continue." },
                { status: 401 }
            );
        }

        // 4. Verify business ownership.
        const { data: business, error: businessError } = await supabase
            .from("businesses")
            .select("id, name")
            .eq("owner_id", user.id)
            .maybeSingle();

        if (businessError || !business) {
            return NextResponse.json(
                { error: "Business not found." },
                { status: 404 }
            );
        }

        admin = createAdminClient();

        // 5. Read the selected active plan.
        const { data: plan, error: planError } = await admin
            .from("plans")
            .select(`
                id,
                name,
                price,
                currency,
                billing_interval,
                max_staff,
                max_appointments,
                is_active
            `)
            .eq("id", planId)
            .eq("is_active", true)
            .maybeSingle();

        if (planError || !plan) {
            return NextResponse.json(
                { error: "Selected plan is unavailable." },
                { status: 404 }
            );
        }

        // 6. Read the existing subscription.
        const { data: subscription, error: subscriptionError } =
            await admin
                .from("subscriptions")
                .select(`
                    id,
                    plan_id,
                    status
                `)
                .eq("business_id", business.id)
                .maybeSingle();

        if (subscriptionError || !subscription) {
            return NextResponse.json(
                { error: "Subscription not found." },
                { status: 404 }
            );
        }

        // 7. Only these subscription states can start a new purchase.
        if (
            !["trialing", "expired", "cancelled"].includes(
                subscription.status
            )
        ) {
            return NextResponse.json(
                {
                    error:
                        subscription.status === "active"
                            ? "Your subscription is already active. Plan changes are not available."
                            : subscription.status === "past_due"
                              ? "Your subscription has a billing issue. Please resolve it before purchasing another plan."
                              : "Subscription cannot be changed currently.",
                },
                { status: 400 }
            );
        }

        // During the free trial, the current Pro plan cannot be purchased again.
        // The owner can choose Basic while the trial is active.
        if (
            subscription.status === "trialing" &&
            subscription.plan_id === plan.id
        ) {
            return NextResponse.json(
                {
                    error: "You are already using this plan during your free trial.",
                },
                { status: 400 }
            );
        }

        // Expired and cancelled subscriptions may repurchase the same plan
        // or choose a different plan.

        // 8. Validate amount and currency.
        const price = Number(plan.price);

        if (
            !Number.isFinite(price) ||
            price <= 0 ||
            !Number.isSafeInteger(Math.round(price * 100))
        ) {
            return NextResponse.json(
                { error: "Invalid plan price." },
                { status: 400 }
            );
        }

        const amount = Math.round(price * 100);
        const currency = String(plan.currency).toUpperCase();

        if (currency !== "SAR") {
            return NextResponse.json(
                { error: "Only SAR payments are currently configured." },
                { status: 400 }
            );
        }

        // 9. Check payment environment variables.
        const moyasarSecretKey = process.env.MOYASAR_SECRET_KEY;
        const moyasarPublishableKey =
            process.env.MOYASAR_PUBLISHABLE_KEY;
        const appUrlValue = process.env.NEXT_PUBLIC_APP_URL;

        if (
            !moyasarSecretKey ||
            !moyasarPublishableKey ||
            !appUrlValue
        ) {
            throw new Error("Payment environment variables are missing.");
        }

        const appUrl = new URL(appUrlValue);

        if (
            appUrl.protocol !== "https:" &&
            !(
                appUrl.hostname === "localhost" &&
                appUrl.protocol === "http:"
            )
        ) {
            throw new Error("Invalid application URL configuration.");
        }

        const appOrigin = appUrl.origin;

        const authorization =
            `Basic ${Buffer.from(`${moyasarSecretKey}:`).toString("base64")}`;

      
        // 10. Check for an existing pending payment.
        const { data: existingPayment, error: existingPaymentError } =
            await admin
                .from("payments")
                .select(`
                    id,
                    moyasar_payment_intent_id,
                    target_plan_id
                `)
                .eq("subscription_id", subscription.id)
                .eq("status", "pending")
                .maybeSingle();

        if (existingPaymentError) {
            console.error(
                "Could not check existing payment:",
                existingPaymentError
            );

            return NextResponse.json(
                { error: "Could not check existing payment." },
                { status: 500 }
            );
        }

        if (existingPayment) {
            // An intent ID may not have been attached yet.
            if (!existingPayment.moyasar_payment_intent_id) {
                return NextResponse.json(
                    {
                        error: "A payment is already being prepared. Please wait and try again.",
                    },
                    { status: 409 }
                );
            }

            // Retrieve the existing intent from Moyasar.
            const existingIntentResponse = await fetch(
                `https://api.moyasar.com/v1/payment_intents/${encodeURIComponent(
                    existingPayment.moyasar_payment_intent_id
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

            if (!existingIntentResponse.ok) {
                console.error(
                    "Could not retrieve existing Moyasar intent:",
                    existingIntentResponse.status
                );

                return NextResponse.json(
                    {
                        error: "An earlier payment is still being checked. Please try again later.",
                    },
                    { status: 409 }
                );
            }

            const existingIntent = await existingIntentResponse.json();

            const expiresAt =
                typeof existingIntent.expires_at === "string"
                    ? Date.parse(existingIntent.expires_at)
                    : NaN;

            const intentExpired =
                Number.isFinite(expiresAt) &&
                expiresAt <= Date.now();

            const intentCanBeReleased =
                existingIntent.status === "canceled" ||
                (
                    existingIntent.status === "created" &&
                    intentExpired
                );

            if (intentCanBeReleased) {
                // Previous intent is cancelled or expired.
                const { error: releaseError } = await admin
                    .from("payments")
                    .update({ status: "failed" })
                    .eq("id", existingPayment.id)
                    .eq("status", "pending");

                if (releaseError) {
                    console.error(
                        "Could not release expired payment:",
                        releaseError
                    );

                    return NextResponse.json(
                        { error: "Could not release the previous payment." },
                        { status: 500 }
                    );
                }
            } else if (
                existingIntent.status === "created" &&
                !intentExpired
            ) {
                // Reuse the existing valid intent.
                if (
                    existingPayment.target_plan_id !== plan.id ||
                    existingIntent.amount !== amount ||
                    existingIntent.currency !== currency ||
                    !existingIntent.client_secret
                ) {
                    return NextResponse.json(
                        {
                            error: "Another plan payment is already awaiting completion. Please finish or wait for that checkout.",
                        },
                        { status: 409 }
                    );
                }

                return NextResponse.json({
                    paymentId: existingPayment.id,
                    intentId: existingIntent.id,
                    clientSecret: existingIntent.client_secret,
                    amount: existingIntent.amount,
                    currency: existingIntent.currency,
                    planName: plan.name,
                    publishableKey: moyasarPublishableKey,
                });
            } else {
                // Do not create another intent while the previous
                // payment has an unresolved status.
                return NextResponse.json(
                    {
                        error: "An earlier payment is awaiting verification. Please wait before trying again.",
                    },
                    { status: 409 }
                );
            }
        }
        // IMPORTANT: The existingPayment block ends here.

        
        // 11. Reserve a pending payment before creating a Moyasar intent.
        const { data: payment, error: paymentError } = await admin
            .from("payments")
            .insert({
                subscription_id: subscription.id,
                target_plan_id: plan.id,
                amount: price,
                currency,
                status: "pending",
                payment_gateway: "moyasar",
            })
            .select("id")
            .single();

        if (paymentError) {
            if (paymentError.code === "23505") {
                return NextResponse.json(
                    {
                        error: "A payment is already being processed. Please wait before trying again.",
                    },
                    { status: 409 }
                );
            }

            console.error("Payment reservation failed:", paymentError);

            return NextResponse.json(
                { error: "Unable to reserve payment. Please try again." },
                { status: 500 }
            );
        }

        reservedPaymentId = payment.id;

        // 12. Create the Moyasar payment intent.
        const moyasarResponse = await fetch(
            "https://api.moyasar.com/v1/payment_intents",
            {
                method: "POST",
                headers: {
                    Authorization: authorization,
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify({
                    amount,
                    currency,
                    description: `BookEase ${plan.name} subscription - ${business.name}`,
                    callback_url: `${appOrigin}/api/subscription/payment-return?locale=${locale}`,
                }),
                cache: "no-store",
            }
        );

        const moyasarData = await moyasarResponse.json();

        if (!moyasarResponse.ok) {
            console.error("Moyasar intent creation failed:", {
                status: moyasarResponse.status,
                message: moyasarData.message,
            });

            const { error: updateError } = await admin
                .from("payments")
                .update({ status: "failed" })
                .eq("id", reservedPaymentId)
                .eq("status", "pending");

            if (updateError) {
                console.error(
                    "Failed to update payment status:",
                    updateError
                );
            }

            reservedPaymentId = null;

            return NextResponse.json(
                { error: "Unable to start payment. Please try again." },
                { status: 502 }
            );
        }

        const intent = moyasarData as MoyasarIntentResponse;

        if (
            !intent.id ||
            !intent.client_secret ||
            intent.amount !== amount ||
            intent.currency !== currency
        ) {
            throw new Error("Invalid payment intent response.");
        }

        // 13. Attach the Moyasar intent ID to our reserved payment.
        const { error: intentUpdateError } = await admin
            .from("payments")
            .update({
                moyasar_payment_intent_id: intent.id,
            })
            .eq("id", reservedPaymentId)
            .eq("status", "pending");

        if (intentUpdateError) {
            console.error(
                "Could not attach Moyasar intent:",
                intentUpdateError
            );

            // Attempt to cancel the external intent.
            const cancelResponse = await fetch(
                `https://api.moyasar.com/v1/payment_intents/${encodeURIComponent(
                    intent.id
                )}/cancel`,
                {
                    method: "POST",
                    headers: {
                        Authorization: authorization,
                        Accept: "application/json",
                    },
                    cache: "no-store",
                }
            );

            if (!cancelResponse.ok) {
                console.error(
                    "Moyasar intent cancellation failed:",
                    cancelResponse.status
                );
            }

            const { error: statusUpdateError } = await admin
                .from("payments")
                .update({ status: "failed" })
                .eq("id", reservedPaymentId)
                .eq("status", "pending");

            if (statusUpdateError) {
                console.error(
                    "Failed to update reserved payment:",
                    statusUpdateError
                );
            }

            reservedPaymentId = null;

            return NextResponse.json(
                { error: "Unable to prepare payment. Please try again." },
                { status: 500 }
            );
        }

        reservedPaymentId = null;

        // 14. Return only the information needed by the checkout form.
        return NextResponse.json({
            paymentId: payment.id,
            intentId: intent.id,
            clientSecret: intent.client_secret,
            amount,
            currency,
            planName: plan.name,
            publishableKey: moyasarPublishableKey,
        });

    } catch (error) {
        console.error("Payment intent error:", error);

        // Mark an unfinished reservation as failed.
        if (admin && reservedPaymentId) {
            const { error: updateError } = await admin
                .from("payments")
                .update({ status: "failed" })
                .eq("id", reservedPaymentId)
                .eq("status", "pending");

            if (updateError) {
                console.error(
                    "Could not mark reserved payment as failed:",
                    updateError
                );
            }
        }

        return NextResponse.json(
            { error: "Something went wrong while starting checkout." },
            { status: 500 }
        );
    }
}

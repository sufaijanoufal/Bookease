
import { connection } from "next/server";
import { redirect, notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { Suspense } from "react";
import MoyasarPaymentForm from "@/components/subscription/MoyasarPaymentForm";

type CheckoutPageProps = {
    params: Promise<{
        locale: string;
    }>;
    searchParams: Promise<{
        plan?: string;
    }>;
};

async function CheckoutContent({
    params,
    searchParams,
}: CheckoutPageProps) {
    await connection();

    const { locale } = await params;
    setRequestLocale(locale);

    const t = await getTranslations("Checkout");

    const { plan: planId } = await searchParams;

    if (!planId) notFound();

    const supabase = await createClient();

    // 1. Verify the logged-in user.
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect(`/${locale}/login`);
    }

    // 2. Verify that this user owns a business.
    const { data: business, error: businessError } = await supabase
        .from("businesses")
        .select("id, name")
        .eq("owner_id", user.id)
        .maybeSingle();

    if (businessError) {
        throw new Error(businessError.message);
    }

    if (!business) {
        return <div className="p-8">{t("noBusiness")}</div>;
    }

    // 3. Get the selected active plan.
    const { data: plan, error: planError } = await supabase
        .from("plans")
        .select(`
            id,
            name,
            description,
            price,
            currency,
            billing_interval,
            max_staff,
            max_appointments
        `)
        .eq("id", planId)
        .eq("is_active", true)
        .maybeSingle();

    if (planError) {
        throw new Error(planError.message);
    }

    if (!plan) notFound();

    // 4. Get this business's current subscription.
    const { data: subscription, error: subscriptionError } =
        await supabase
            .from("subscriptions")
            .select("id, plan_id, status")
            .eq("business_id", business.id)
            .maybeSingle();

    if (subscriptionError) {
        throw new Error(subscriptionError.message);
    }

    if (!subscription) {
        return <div className="p-8">{t("noSubscription")}</div>;
    }

    // 5. Active subscriptions cannot purchase or switch plans.
    if (subscription.status === "active") {
        return (
            <div className="p-8">
                <p>{t("planUnavailable")}</p>

                <Link
                    href="/dashboard/subscription"
                    className="mt-4 inline-block text-blue-700 underline"
                >
                    {t("backToSubscription")}
                </Link>
            </div>
        );
    }

    // 6. Past-due subscriptions must resolve their billing issue first.
    if (subscription.status === "past_due") {
        return (
            <div className="p-8">
                <p>{t("planUnavailable")}</p>

                <Link
                    href="/dashboard/subscription"
                    className="mt-4 inline-block text-blue-700 underline"
                >
                    {t("backToSubscription")}
                </Link>
            </div>
        );
    }

    // 7. During the trial, the current plan cannot be purchased again.
    if (
        subscription.status === "trialing" &&
        subscription.plan_id === plan.id
    ) {
        return (
            <div className="p-8">
                <p>{t("alreadyUsingPlan")}</p>

                <Link
                    href="/dashboard/subscription"
                    className="mt-4 inline-block text-blue-700 underline"
                >
                    {t("backToSubscription")}
                </Link>
            </div>
        );
    }

    // 8. Only trialing, expired, and cancelled subscriptions
    // can proceed to checkout.
    if (
        !["trialing", "expired", "cancelled"].includes(
            subscription.status
        )
    ) {
        return (
            <div className="p-8">
                <p>{t("planUnavailable")}</p>

                <Link
                    href="/dashboard/subscription"
                    className="mt-4 inline-block text-blue-700 underline"
                >
                    {t("backToSubscription")}
                </Link>
            </div>
        );
    }

    // 9. Display the checkout page.
    return (
        <div className="max-w-2xl p-8">
            <h1 className="text-2xl font-bold">
                {t("reviewPlan")}
            </h1>

            <p className="mt-2 text-gray-600">
                {t("business")}: {business.name}
            </p>

            <div className="mt-6 rounded-lg border bg-white p-6">
                <h2 className="text-xl font-bold">
                    {plan.name}
                </h2>

                <p className="mt-2 text-gray-600">
                    {t(
                        plan.name === "Basic"
                            ? "basicDescription"
                            : plan.name === "Pro"
                              ? "proDescription"
                              : "planUnavailable"
                    )}
                </p>

                <p className="mt-5 text-2xl font-bold">
                    {plan.price} {plan.currency}

                    <span className="text-sm font-normal text-gray-500">
                        {" "}
                        {t("billingInterval")}{" "}
                        {t(plan.billing_interval)}
                    </span>
                </p>

                <div className="mt-5 space-y-2 text-sm text-gray-700">
                    <p>
                        {t("staff")}:{" "}
                        {plan.max_staff ?? t("unlimited")}
                    </p>

                    <p>
                        {t("appointments")}:{" "}
                        {plan.max_appointments ?? t("unlimited")}
                    </p>
                </div>
            </div>

            <div className="mt-6 rounded-md border border-blue-200 bg-blue-50 p-4">
                <MoyasarPaymentForm
                    planId={plan.id}
                    locale={locale as "en" | "ar"}
                />
            </div>

            <Link
                href="/dashboard/subscription"
                className="mt-6 inline-block rounded-md border px-5 py-2 text-sm font-medium hover:bg-gray-50"
            >
                {t("backToSubscription")}
            </Link>
        </div>
    );
}

export default function CheckoutPage(props: CheckoutPageProps) {
    return (
        <Suspense
            fallback={
                <div className="p-8">
                    Loading checkout...
                </div>
            }
        >
            <CheckoutContent {...props} />
        </Suspense>
    );
}

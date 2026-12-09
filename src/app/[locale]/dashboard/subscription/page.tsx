
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import CancelSubscriptionButton from "@/components/subscription/CancelSubscriptionButton";

type Plan = {
    id: string;
    name: string;
    description: string | null;
    price: number;
    currency: string;
    billing_interval: string;
    max_staff: number | null;
    max_appointments: number | null;
};

type Payment = {
    id: string;
    amount: number;
    currency: string;
    status: string;
    payment_gateway: string;
    gateway_transaction_id: string | null;
    paid_at: string | null;
    created_at: string;
};

type SubscriptionEvent = {
    id: string;
    event_type: string;
    description: string | null;
    created_at: string;
};

async function SubscriptionContent({
    paymentStatus,
}: {
    paymentStatus?: string;
}) {
    await connection();
   
    const locale = await getLocale();
const t = await getTranslations("Subscription");

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

   if (!user) redirect(`/${locale}/login`);

    // Get the business owned by the logged-in user
    const { data: business, error: businessError } = await supabase
        .from("businesses")
        .select("id, name,is_active")
        .eq("owner_id", user.id)
        .maybeSingle();

    if (businessError) throw new Error(businessError.message);

   if (!business) {
    return <div className="p-8">{t("noBusiness")}</div>;
}

    // Get the current subscription and its plan
    const { data: subscription, error: subscriptionError } =
        await supabase
            .from("subscriptions")
            .select(`
                id,
                status,
                starts_at,
                trial_ends_at,
                current_period_start,
                current_period_end,
               
              plans!subscriptions_plan_id_fkey (
    id,
    name,
    description,
    price,
    currency,
    billing_interval,
    max_staff,
    max_appointments
)
            `)
            .eq("business_id", business.id)
            .maybeSingle();

    if (subscriptionError) {
        throw new Error(subscriptionError.message);
    }



    // Get all available plans
    const { data: plans, error: plansError } = await supabase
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
        .eq("is_active", true)
        .order("price");

    if (plansError) throw new Error(plansError.message);

    // Prepare payment and activity history
    let payments: Payment[] = [];
    let history: SubscriptionEvent[] = [];

    if (subscription) {
        const { data: paymentData, error: paymentsError } = await supabase
            .from("payments")
           .select(`
    id,
    amount,
    currency,
    status,
    payment_gateway,
    gateway_transaction_id,
    paid_at,
    created_at
`)
            .eq("subscription_id", subscription.id)
            .order("created_at", { ascending: false });

        if (paymentsError) {
            throw new Error(paymentsError.message);
        }

        payments = (paymentData ?? []) as Payment[];

        const { data: historyData, error: historyError } = await supabase
            .from("subscription_history")
            .select(`
                id,
                event_type,
                description,
                created_at
            `)
            .eq("subscription_id", subscription.id)
            .order("created_at", { ascending: false });

        if (historyError) {
            throw new Error(historyError.message);
        }

        history = (historyData ?? []) as SubscriptionEvent[];
    }

    // Show a message if no subscription exists
  if (!subscription) {
    return (
        <div className="p-8">
            <h1 className="text-2xl font-bold">
                {t("title")}
            </h1>

            <p className="mt-3 text-gray-600">
                {t("noSubscription")}
            </p>
        </div>
    );
}

   console.log("SUBSCRIPTION DATA:", subscription);
console.log("PLAN RELATION DATA:", subscription.plans);

const currentPlan = subscription.plans as unknown as Plan;

if (!currentPlan || !currentPlan.id) {
    throw new Error(
        "Current subscription plan is missing or could not be loaded."
    );
}

 const now = new Date().getTime();

const hasBookingAccess =
    business.is_active &&
    (
        (
            subscription.status === "active" &&
            !!subscription.current_period_end &&
            new Date(subscription.current_period_end).getTime() > now
        ) ||
        (
            subscription.status === "trialing" &&
            !!subscription.trial_ends_at &&
            new Date(subscription.trial_ends_at).getTime() > now
        )
    );

   const statusMessages: Record<
    string,
    {
        label: string;
        message: string;
        color: string;
    }
> = {
    trialing: {
        label: t("freeTrial"),
        message: t("trialActive"),
        color: "text-blue-700 bg-blue-50",
    },
    active: {
        label: t("active"),
        message: t("subscriptionActive"),
        color: "text-green-700 bg-green-50",
    },
    expired: {
        label: t("expired"),
        message: t("subscriptionExpired"),
        color: "text-red-700 bg-red-50",
    },
    past_due: {
        label: t("paymentOverdue"),
        message: t("paymentPastDue"),
        color: "text-red-700 bg-red-50",
    },
    cancelled: {
        label: t("cancelled"),
        message: t("subscriptionCancelled"),
        color: "text-gray-700 bg-gray-100",
    },
};
const subscriptionStatus = statusMessages[subscription.status] ?? {
    label: subscription.status,
    message: t("contactSupport"),
    color: "text-gray-700 bg-gray-100",
};
    // Calculate appointment usage for the current subscription period
    const periodStart =
        subscription.status === "trialing"
            ? subscription.starts_at
            : subscription.current_period_start;

    const periodEnd =
        subscription.status === "trialing"
            ? subscription.trial_ends_at
            : subscription.current_period_end;

    let appointmentUsage = 0;

    if (periodStart && periodEnd) {
        const { count, error } = await supabase
            .from("appointments")
            .select("id", { count: "exact", head: true })
            .eq("business_id", business.id)
            .gte("created_at", periodStart)
            .lt("created_at", periodEnd);

        if (error) throw new Error(error.message);

        appointmentUsage = count ?? 0;
    }

    // Calculate active staff usage
    const { count: staffCount, error: staffError } = await supabase
        .from("staff")
        .select("id", { count: "exact", head: true })
        .eq("business_id", business.id)
        .eq("is_active", true);

    if (staffError) throw new Error(staffError.message);

    const staffUsage = staffCount ?? 0;

   const trialDaysRemaining = subscription.trial_ends_at
    ? Math.ceil(
        (new Date(subscription.trial_ends_at).getTime() - now) /
            (1000 * 60 * 60 * 24)
    )
    : null;

    return (
        <div className="p-8">
            <h1 className="text-2xl font-bold">
                {t("title")}
            </h1>

            {paymentStatus === "success" && (
    <div
        role="status"
        className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800"
    >
        <p className="font-semibold">
            {locale === "ar"
                ? "تم الدفع بنجاح"
                : "Payment successful"}
        </p>
        <p className="mt-1">
            {locale === "ar"
                ? "تم تأكيد دفعتك وتحديث اشتراكك."
                : "Your payment was verified and your subscription has been updated."}
        </p>
    </div>
)}

{paymentStatus === "failed" && (
    <div
        role="alert"
        className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
        <p className="font-semibold">
            {locale === "ar"
                ? "فشل الدفع"
                : "Payment failed"}
        </p>
        <p className="mt-1">
            {locale === "ar"
                ? "لم يتم إكمال الدفع. لم يتم تغيير اشتراكك. يمكنك المحاولة مرة أخرى."
                : "Your payment could not be completed. Your subscription has not been changed. You can try again."}
        </p>
    </div>
)}

{paymentStatus === "processing" && (
    <div
        role="status"
        className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
    >
        <p className="font-semibold">
            {locale === "ar"
                ? "جاري التحقق من الدفع"
                : "Payment processing"}
        </p>
        <p className="mt-1">
            {locale === "ar"
                ? "لم نتمكن من تأكيد الدفع بعد. يرجى التحقق مرة أخرى لاحقًا."
                : "We haven't confirmed your payment yet. Please check again shortly."}
        </p>
    </div>
)}

            <p className="mt-2 text-sm text-gray-600">
               {t("manageDescription", { businessName: business.name })}
            </p>

            {/* Current Subscription */}
            <div className="mt-6 rounded-lg border bg-white p-5">
                <h2 className="text-lg font-semibold">
                    {t("currentSubscription")}
                </h2>

                <p className="mt-3 text-xl font-bold">
                    {currentPlan.name}
                </p>

               <div className="mt-3">
    <span
        className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${subscriptionStatus.color}`}
    >
        {subscriptionStatus.label}
    </span>

    <p className="mt-2 text-sm text-gray-600">
        {subscriptionStatus.message}
    </p>
</div>

<div className="mt-4 rounded-md border p-3">
    <p className="text-sm font-medium text-gray-700">
       {t("bookingAccess")}
    </p>

    <p
        className={`mt-1 text-sm font-semibold ${
            hasBookingAccess
                ? "text-green-700"
                : "text-red-700"
        }`}
    >
      {hasBookingAccess
    ? t("bookingEnabled")
    : t("bookingDisabled")}
    </p>
</div>

{subscription.status === "expired" && (
    <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-4">
        <h3 className="font-semibold text-red-800">
            {t("expiredTitle")}
        </h3>

        <p className="mt-2 text-sm text-red-700">
            {t("expiredDescription")}
        </p>

       
    </div>
)}

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                        <p className="text-sm text-gray-500">
                           {t("activeStaff")}
                        </p>

                        <p className="text-xl font-semibold">
                            {staffUsage} / {currentPlan.max_staff ?? t("unlimited")}
                        </p>
                    </div>

                    <div>
                        <p className="text-sm text-gray-500">
                           {t("appointmentsThisPeriod")}
                        </p>

                        <p className="text-xl font-semibold">
                            {appointmentUsage} / {currentPlan.max_appointments ?? "Unlimited"}
                        </p>
                    </div>
                </div>

                {subscription.status === "trialing" &&
    subscription.trial_ends_at && (
        <>
            <p className="mt-5 rounded-md bg-blue-50 p-3 text-sm text-blue-800">
                {t("trialEndsOn")}{" "}
                {new Intl.DateTimeFormat(
    locale === "ar" ? "ar-EG-u-ca-gregory" : "en-IN",
    {
        dateStyle: "medium",
        timeZone: "Asia/Riyadh",
    }
).format(new Date(subscription.trial_ends_at))}
                .
            </p>

            {trialDaysRemaining !== null &&
                trialDaysRemaining >= 0 &&
                trialDaysRemaining <= 3 && (
                    <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-4">
                        <h3 className="font-semibold text-amber-900">
                            {t("trialEndingSoon")}
                        </h3>

                        <p className="mt-1 text-sm text-amber-800">
                            {trialDaysRemaining === 0
    ? t("trialEndsToday")
    : trialDaysRemaining === 1
      ? t("trialDayRemaining")
      : t("trialDaysRemaining", {
            days: trialDaysRemaining,
        })}
{" "}
{t("choosePlanToContinue")}
                        </p>
                    </div>
                )}
        </>
    )}
                {subscription.status === "active" &&
                    subscription.current_period_end && (
                        <p className="mt-5 rounded-md bg-gray-50 p-3 text-sm text-gray-700">
                            {t("billingPeriodEndsOn")}{" "}
                            {new Intl.DateTimeFormat(
    locale === "ar" ? "ar-EG-u-ca-gregory" : "en-IN",
    {
        dateStyle: "medium",
        timeZone: "Asia/Riyadh",
    }
).format(new Date(subscription.current_period_end))}
                            .
                        </p>
                    )}

                    {subscription.status === "active" && (
    <CancelSubscriptionButton
        planName={currentPlan.name}
        periodEnd={subscription.current_period_end}
        locale={locale as "en" | "ar"}
    />
)}
            </div>



            {/* Available Plans */}
            <h2 className="mt-10 text-xl font-semibold">
                {t("availablePlans")}
            </h2>

            <div className="mt-4 grid gap-5 md:grid-cols-2">
                {(plans as Plan[]).map((plan) => (
                    <div
                        key={plan.id}
                        className="rounded-lg border bg-white p-5"
                    >
                        <h3 className="text-lg font-bold">
                            {plan.name}
                        </h3>

                       <p>
    {t(
        plan.name === "Basic"
            ? "basicDescription"
            : plan.name === "Pro"
              ? "proDescription"
              : "planUnavailable"
    )}
</p>

                        <p className="mt-4 text-2xl font-bold">
                            {plan.price} {plan.currency}
                            <span className="text-sm font-normal text-gray-500">
                                {" "}{t("billingInterval")} {t(plan.billing_interval)}
                            </span>
                        </p>

                        <ul className="mt-4 space-y-2 text-sm text-gray-700">
                            <li>
                                {t("staffLimit")}:{plan.max_staff ?? t("unlimited")}
                            </li>

                            <li>
                                {t("appointmentLimit")}: {plan.max_appointments ?? t("unlimited")}
                            </li>
                        </ul>
{["trialing", "active"].includes(subscription.status) &&
plan.id === currentPlan.id ? (
    <p className="mt-5 rounded-md bg-gray-100 px-3 py-2 text-center text-sm font-medium">
        {t("currentPlan")}
    </p>
) : ["trialing", "expired", "cancelled"].includes(
      subscription.status
  ) ? (
    <Link
        href={`/dashboard/subscription/checkout?plan=${plan.id}`}
        className="mt-5 block rounded-md bg-black px-3 py-2 text-center text-sm font-medium text-white hover:bg-gray-800"
    >
        {t("choosePlan", { planName: plan.name })}
    </Link>
) : subscription.status === "active" ? (
    <p className="mt-5 text-center text-sm text-gray-500">
        Your current plan is active. Plan changes are not available.
    </p>
) : (
    <p className="mt-5 text-center text-sm text-gray-500">
        {t("planUnavailable")}
    </p>
)}
                    </div>
                ))}
            </div>

            {/* Payment History */}
            <section className="mt-10">
                <h2 className="text-xl font-semibold">
                    {t("paymentHistory")}
                </h2>

                <div className="mt-4 overflow-x-auto rounded-lg border bg-white">
                    {payments.length > 0 ? (
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-gray-50 text-gray-600">
                                <tr>
                                    <th className="p-4">{t("date")}</th>
<th className="p-4">{t("amount")}</th>
<th className="p-4">{t("gateway")}</th>
<th className="p-4">{t("transactionReference")}</th>
<th className="p-4">{t("status")}</th>
                                </tr>
                            </thead>

                            <tbody>
                                {payments.map((payment) => (
                                    <tr
                                        key={payment.id}
                                        className="border-b last:border-0"
                                    >
                                      <td className="p-4">
    {new Intl.DateTimeFormat(
    locale === "ar" ? "ar-EG-u-ca-gregory" : "en-IN",
    {
        dateStyle: "medium",
        timeZone: "Asia/Riyadh",
    }
).format(
    new Date(payment.paid_at ?? payment.created_at)
)}
</td>

  <td className="p-4">
 {new Intl.NumberFormat(
    locale === "ar" ? "ar-SA" : "en-SA",
    {
        style: "currency",
        currency: payment.currency,
    }
).format(payment.amount)}
                                        </td>

                                        <td className="p-4 capitalize">
                                            {payment.payment_gateway}
                                        </td>
                                        
                                        <td className="p-4 text-xs text-gray-600">
    {payment.gateway_transaction_id ?? "—"}
</td>

                                        <td className="p-4">
    <span
        className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
            payment.status === "successful"
                ? "bg-green-100 text-green-700"
                : payment.status === "pending"
                  ? "bg-yellow-100 text-yellow-700"
                  : payment.status === "failed"
                    ? "bg-red-100 text-red-700"
                    : "bg-gray-100 text-gray-700"
        }`}
    >
        {t(
    payment.status === "successful"
        ? "paymentSuccessful"
        : payment.status === "pending"
          ? "paymentPending"
          : payment.status === "failed"
            ? "paymentFailed"
            : "status"
)}
    </span>
</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        
   <p className="p-5 text-sm text-gray-500">
    {t("noPayments")}
</p>

                    )}
                </div>
            </section>

            {/* Subscription Activity */}
            <section className="mt-10">
                <h2 className="text-xl font-semibold">
                     {t("subscriptionActivity")}
                </h2>

                <div className="mt-4 rounded-lg border bg-white">
                    {history.length > 0 ? (
    <div className="divide-y">
        {history.map((event) => (
            <div key={event.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium capitalize">
                        {event.event_type.replaceAll("_", " ")}
                    </p>

                    <p className="text-xs text-gray-500">
                        {new Intl.DateTimeFormat("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                            timeZone: "Asia/Riyadh",
                        }).format(new Date(event.created_at))}
                    </p>
                </div>

                {event.description && (
                    <p className="mt-2 text-sm text-gray-600">
                        {event.description}
                    </p>
                )}
            </div>
        ))}
    </div>
) : (
    <p className="p-5 text-sm text-gray-500">
        {t("noActivity")}
    </p>
)}
</div>
            </section>
        </div>
    );
}

export default async function SubscriptionPage({
    searchParams,
}: {
    searchParams: Promise<{
        payment?: string;
    }>;
}) {
    const t = await getTranslations("Subscription");

    const params = await searchParams;

    const paymentStatus = ["success", "failed", "processing"].includes(
        params.payment ?? ""
    )
        ? params.payment
        : undefined;

    return (
        <Suspense
            fallback={
                <div className="p-8">
                    {t("loading")}
                </div>
            }
        >
            <SubscriptionContent paymentStatus={paymentStatus} />
        </Suspense>
    );
}

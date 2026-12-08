import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
    try {
        // 1. Authenticate the owner.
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

        // 2. Find the owner's business.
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

        // 3. Find the subscription.
        const admin = createAdminClient();

        const { data: subscription, error: subscriptionError } =
            await admin
                .from("subscriptions")
                .select("id, status, business_id")
                .eq("business_id", business.id)
                .maybeSingle();

        if (subscriptionError || !subscription) {
            return NextResponse.json(
                { error: "Subscription not found." },
                { status: 404 }
            );
        }

        if (subscription.status !== "active") {
            return NextResponse.json(
                {
                    error: "Only an active paid subscription can be cancelled.",
                },
                { status: 400 }
            );
        }

        // 4. Cancel immediately.
        const { data: updatedSubscription, error: updateError } =
            await admin
                .from("subscriptions")
                .update({
                    status: "cancelled",
                    cancelled_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                })
                .eq("id", subscription.id)
                .eq("status", "active")
                .select("id, status, cancelled_at")
                .maybeSingle();

        if (updateError) {
            console.error("Subscription cancellation failed:", updateError);

            return NextResponse.json(
                { error: "Unable to cancel subscription." },
                { status: 500 }
            );
        }

        if (!updatedSubscription) {
            return NextResponse.json(
                {
                    error: "Subscription status changed. Please refresh and try again.",
                },
                { status: 409 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Subscription cancelled successfully.",
            subscription: updatedSubscription,
        });
    } catch (error) {
        console.error("Cancellation API error:", error);

        return NextResponse.json(
            { error: "Something went wrong while cancelling the subscription." },
            { status: 500 }
        );
    }
}

import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
    const url = new URL(request.url);

    const locale = url.searchParams.get("locale");
    const moyasarPaymentId = url.searchParams.get("id");

    const safeLocale =
        locale === "ar" ? "ar" : "en";

    const dashboardUrl = new URL(
        `/${safeLocale}/dashboard/subscription`,
        url.origin
    );

    if (!moyasarPaymentId) {
        dashboardUrl.searchParams.set("payment", "failed");
        return NextResponse.redirect(dashboardUrl);
    }

    try {
        const verifyResponse = await fetch(
            new URL("/api/subscription/payment-verify", url.origin),
            {
                method: "POST",
               headers: {
    "Content-Type": "application/json",
    Cookie: request.headers.get("cookie") ?? "",
},
                body: JSON.stringify({
                    paymentId: moyasarPaymentId,
                }),
                cache: "no-store",
            }
        );

        const result = await verifyResponse.json();

        if (verifyResponse.ok && result.status === "success") {
            dashboardUrl.searchParams.set("payment", "success");
        } else if (
            verifyResponse.status === 202 ||
            result.status === "processing"
        ) {
            dashboardUrl.searchParams.set("payment", "processing");
        } else {
            dashboardUrl.searchParams.set("payment", "failed");
        }
    } catch (error) {
        console.error("Payment callback error:", error);
        dashboardUrl.searchParams.set("payment", "processing");
    }

    return NextResponse.redirect(dashboardUrl);
}

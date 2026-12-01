import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";
import DashboardSidebar from "./DashboardSidebar";

export default async function DashboardLayout({
    children,
    params,
}: {
    children: ReactNode;
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;

    setRequestLocale(locale);

    const isArabic = locale === "ar";

    return (
        <div className="min-h-screen bg-gray-50">
            <DashboardSidebar />

            <main
                className={`min-h-screen p-6 pt-20 md:pt-6 ${
                    isArabic ? "md:mr-64" : "md:ml-64"
                }`}
            >
                {children}
            </main>
        </div>
    );
}
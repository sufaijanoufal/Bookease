
"use client";

import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function DashboardSidebar() {
    const pathname = usePathname();
    const router = useRouter();
    const locale = useLocale();
    const t = useTranslations("DashboardSidebar");

    const isArabic = locale === "ar";

    const [isOpen, setIsOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    const navItems = [
        { key: "dashboard", href: "/dashboard", icon: "▦" },
        { key: "services", href: "/dashboard/services", icon: "◇" },
        { key: "staff", href: "/dashboard/staff", icon: "♙" },
        { key: "appointments", href: "/dashboard/appointments", icon: "▣" },
        { key: "schedules", href: "/dashboard/scheduling", icon: "▦" },
        { key: "businessProfile", href: "/dashboard/business", icon: "⚙" },
        { key: "subscription", href: "/dashboard/subscription", icon: "◆" },
    ];

    async function handleLogout() {
        setLoggingOut(true);

        const supabase = createClient();
        const { error } = await supabase.auth.signOut();

        if (error) {
            console.error("Logout error:", error);
            setLoggingOut(false);
            return;
        }

        router.replace("/login");
        router.refresh();
    }

    return (
        <>
            {/* Mobile menu button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`fixed top-4 z-50 rounded-lg border bg-white px-3 py-2 text-sm shadow md:hidden ${
                    isArabic ? "right-4" : "left-4"
                }`}
            >
                {isOpen ? t("close") : t("menu")}
            </button>

            {/* Sidebar */}
            <aside
                className={`fixed inset-y-0 z-40 flex w-64 flex-col border bg-white p-5 transition-transform duration-200 ${
                    isArabic
                        ? `right-0 border-l ${
                              isOpen ? "translate-x-0" : "translate-x-full"
                          } md:translate-x-0`
                        : `left-0 border-r ${
                              isOpen ? "translate-x-0" : "-translate-x-full"
                          } md:translate-x-0`
                }`}
            >
                <div className="mb-10 text-2xl font-bold">
                    BookEase
                </div>

                {/* Navigation */}
                <nav className="flex-1 space-y-2">
                    {navItems.map((item) => {
                        const isActive =
                            item.href === "/dashboard"
                                ? pathname === item.href
                                : pathname.startsWith(item.href);

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setIsOpen(false)}
                                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium ${
                                    isActive
                                        ? "bg-black text-white"
                                        : "text-gray-600 hover:bg-gray-100"
                                }`}
                            >
                                <span>{item.icon}</span>
                                {t(item.key)}
                            </Link>
                        );
                    })}
                </nav>

                {/* Logout */}
                <div className="border-t pt-4">
                    <button
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                        <span>↪</span>
                        {loggingOut ? t("loggingOut") : t("logout")}
                    </button>
                </div>
            </aside>

            {/* Mobile backdrop */}
            {isOpen && (
                <button
                    aria-label={t("closeNavigation")}
                    onClick={() => setIsOpen(false)}
                    className="fixed inset-0 z-30 bg-black/30 md:hidden"
                />
            )}
        </>
    );
}

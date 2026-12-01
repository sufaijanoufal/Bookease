
"use client";

import { useEffect, useState, Suspense } from "react";
import { useLocale } from "next-intl";
import { usePathname, useRouter, Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import { useTranslations } from "next-intl";

function PublicHeaderContent() {
    const pathname = usePathname();
    const router = useRouter();
    const locale = useLocale();
    const t = useTranslations("Navigation");

    const [user, setUser] = useState<User | null>(null);
    const [hasBusiness, setHasBusiness] = useState(false);
    const [isSuperAdmin, setIsSuperAdmin] = useState(false);

    useEffect(() => {
        const supabase = createClient();
        let active = true;

        async function checkBusiness(userId: string) {
            const { data, error } = await supabase
                .from("businesses")
                .select("id")
                .eq("owner_id", userId)
                .maybeSingle();

            if (!active) return;
            setHasBusiness(!error && !!data);
        }

        async function checkSuperAdmin(userId: string) {
            const { data, error } = await supabase
                .from("user_roles")
                .select("role")
                .eq("user_id", userId)
                .eq("role", "super_admin")
                .maybeSingle();

            if (!active) return;
            setIsSuperAdmin(!error && !!data);
        }

        async function loadUser() {
            const {
                data: { user },
            } = await supabase.auth.getUser();

            if (!active) return;

            setUser(user);

            if (user) {
                await Promise.all([
                    checkBusiness(user.id),
                    checkSuperAdmin(user.id),
                ]);
            } else {
                setHasBusiness(false);
                setIsSuperAdmin(false);
            }
        }

        loadUser();

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            const currentUser = session?.user ?? null;

            setUser(currentUser);

            if (currentUser) {
                checkBusiness(currentUser.id);
                checkSuperAdmin(currentUser.id);
            } else {
                setHasBusiness(false);
                setIsSuperAdmin(false);
            }
        });

        return () => {
            active = false;
            subscription.unsubscribe();
        };
    }, []);

    async function handleLogout() {
        const supabase = createClient();

        const { error } = await supabase.auth.signOut();

        if (error) {
            console.error("Logout error:", error.message);
            return;
        }

        setUser(null);
        setHasBusiness(false);
        setIsSuperAdmin(false);

        router.push("/");
        router.refresh();
    }

    function switchLanguage() {
        router.replace(pathname, {
            locale: locale === "en" ? "ar" : "en",
        });
    }

    // Don't show the public header inside the owner dashboard.
    if (pathname.startsWith("/dashboard")) {
        return null;
    }

    const loginHref = `/login?next=${encodeURIComponent(pathname)}`;

    const displayName =
        user?.user_metadata?.full_name ||
        user?.user_metadata?.name ||
        user?.email?.split("@")[0] ||
        "User";

    return (
        <header className="w-full border-b bg-white">
            <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
                <Link
                    href="/"
                    className="text-2xl font-bold text-blue-600"
                >
                    BookEase
                </Link>

                <div className="flex items-center gap-6">
                    <button
                        type="button"
                        onClick={switchLanguage}
                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium hover:bg-gray-100"
                    >
                        {locale === "en" ? "العربية" : "English"}
                    </button>

                    <Link
                        href="/book"
                        className="text-sm font-medium text-gray-700 hover:text-blue-600"
                    >
                        {t("explore")}
                    </Link>

                    <Link
                        href="/business/new"
                        className="text-sm font-medium text-gray-700 hover:text-blue-600"
                    >
                        {t("forBusiness")}
                    </Link>

                    {user ? (
                        <>
                            <span className="text-sm font-semibold text-gray-800">
                               {t("greeting", { name: displayName })}
                            </span>

                            {hasBusiness && (
                                <Link
                                    href="/dashboard"
                                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                                >
                                    	{t("dashboard")}
                                </Link>
                            )}

                            {isSuperAdmin && (
                                <Link
                                    href="/super-admin"
                                    className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700"
                                >
                                    {t("superAdmin")}
                                </Link>
                            )}

                            <Link
                                href="/my-bookings"
                                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-100"
                            >
                                {t("myBookings")}
                            </Link>

                            <button
                                onClick={handleLogout}
                                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                            >
                               {t("logout")}
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                href={loginHref}
                                className="text-sm font-medium text-gray-700 hover:text-blue-600"
                            >
                               {t("login")}
                            </Link>

                            <Link
                                href="/signup"
                                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                            >
                              {t("signUp")}
                            </Link>
                        </>
                    )}
                </div>
            </nav>
        </header>
    );
}

export default function PublicHeader() {
    return (
        <Suspense fallback={null}>
            <PublicHeaderContent />
        </Suspense>
    );
}

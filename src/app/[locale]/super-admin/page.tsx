
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import BusinessStatusButton from "./BusinessStatusButton";

type Business = {
    id: string;
    name: string;
    slug: string;
    owner_id: string;
    created_at: string;
    is_active: boolean;
};

export default function SuperAdminPage() {
    return (
        <Suspense fallback={<p className="p-6">Loading dashboard...</p>}>
            <SuperAdminContent />
        </Suspense>
    );
}

async function SuperAdminContent() {
    await connection();

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login?next=/super-admin");
    }

    const { data: role, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

    if (error) {
        throw new Error("Unable to verify admin access.");
    }

    if (role?.role !== "super_admin") {
        redirect("/dashboard");
    }
    const { data: stats, error: statsError } = await supabase.rpc(
    "get_super_admin_stats"
);

if (statsError) {
    console.error("Dashboard stats error:", statsError.message);
    throw new Error("Unable to load dashboard statistics.");
}
const { data: businesses, error: businessesError } = await supabase.rpc(
    "get_super_admin_businesses"
);

if (businessesError) {
    console.error("Businesses error:", businessesError.message);
    throw new Error("Unable to load businesses.");
}
const dashboardStats = stats?.[0];
const businessList = (businesses ?? []) as Business[];



return (
        <main className="min-h-screen bg-gray-50 p-6">
            <div className="mx-auto max-w-6xl">
                <h1 className="text-3xl font-bold">
                    Super Admin Dashboard
                </h1>

                <p className="mt-2 text-gray-600">
                    Welcome to the BookEase platform administration.
                </p>

                <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
    {[
        {
            title: "Total Businesses",
            value: dashboardStats?.total_businesses ?? 0,
        },
        {
            title: "Total Customers",
            value: dashboardStats?.total_customers ?? 0,
        },
        {
            title: "Total Staff",
            value: dashboardStats?.total_staff ?? 0,
        },
        {
            title: "Total Appointments",
            value: dashboardStats?.total_appointments ?? 0,
        },
    ].map((item) => (
        <div
            key={item.title}
            className="rounded-xl border bg-white p-6 shadow-sm"
        >
            <p className="text-sm text-gray-500">{item.title}</p>
            <p className="mt-3 text-2xl font-bold">{item.value}</p>
        </div>
    ))}
</div>
            </div>
            <section className="mt-10">
    <h2 className="mb-4 text-xl font-bold">Business Management</h2>

    <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
            <thead className="bg-gray-100">
                <tr>
                    <th className="p-4">Business</th>
                    <th className="p-4">Slug</th>
                    <th className="p-4">Owner ID</th>
                    <th className="p-4">Created</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Action</th>
                </tr>
            </thead>

            <tbody>
               {businessList.map((business) => (
                    <tr key={business.id} className="border-t">
                        <td className="p-4 font-medium">{business.name}</td>
                        <td className="p-4">{business.slug}</td>
                        <td className="p-4">{business.owner_id}</td>
                        <td className="p-4">
                            {new Date(business.created_at).toLocaleDateString()}
                        </td>
                        <td className="p-4">
                            <span className={business.is_active
                                ? "rounded-full bg-green-100 px-3 py-1 text-green-700"
                                : "rounded-full bg-red-100 px-3 py-1 text-red-700"
                            }>
                                {business.is_active ? "Active" : "Inactive"}
                            </span>
                        </td>
                        <td className="p-4">
    <BusinessStatusButton
        businessId={business.id}
        isActive={business.is_active}
    />
</td>
                    </tr>
                ))}

              {businessList.length === 0 && (
                    <tr>
                        <td colSpan={5} className="p-5 text-center text-gray-500">
                            No businesses found.
                        </td>
                    </tr>
                )}
            </tbody>
        </table>
    </div>
</section>
        </main>
        
    );
}

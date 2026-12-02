
import { createClient } from "@/lib/supabase/server";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

type Business = {
  business_id: string;
  business_name: string;
  business_slug: string;
  business_description: string | null;
  business_phone: string | null;
  business_timezone: string;
};

export const instant = false;

export default function BookPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <BookPageContent />
    </Suspense>
  );
}

async function BookPageContent() {
  await connection();

  const t = await getTranslations("BookPage");
  const supabase = await createClient();

  const { data: businesses, error } = await supabase.rpc(
    "get_public_businesses"
  );

 if (error) {
  console.error("get_public_businesses RPC failed:", {
    message: error.message,
    code: error.code,
    details: error.details,
    hint: error.hint,
  });

  throw new Error("Unable to load businesses.");
}

  const businessList = (businesses ?? []) as Business[];

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 text-center">
          <h1 className="text-3xl font-bold text-gray-900">
            {t("title")}
          </h1>

          <p className="mt-2 text-gray-600">
            {t("description")}
          </p>
        </header>

        {businessList.length === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center shadow-sm">
            <p className="text-gray-600">
              {t("noBusinesses")}
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {businessList.map((business) => (
              <Link
                key={business.business_id}
                href={`/book/${business.business_slug}`}
                className="group rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-md"
              >
                <h2 className="text-xl font-semibold text-gray-900 group-hover:text-blue-600">
                  {business.business_name}
                </h2>

                {business.business_description && (
                  <p className="mt-3 line-clamp-3 text-sm text-gray-600">
                    {business.business_description}
                  </p>
                )}

                {business.business_phone && (
                  <p className="mt-4 text-sm text-gray-500">
                    {business.business_phone}
                  </p>
                )}

                <p className="mt-6 text-sm font-semibold text-blue-600">
                  {t("viewServices")}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}


import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import BookingSelector from "./BookingSelector";
import { getTranslations } from "next-intl/server";

type Business = {
  business_id: string;
  business_name: string;
  business_slug: string;
  business_description: string | null;
  business_phone: string | null;
  business_timezone: string;
};

type Service = {
  service_id: string;
  service_name: string;
  service_description: string | null;
  duration_minutes: number;
  price: number;
};

type PageProps = {
  params: Promise<{
    "business-slug": string;
  }>;
};

async function BookingPageLoading() {
  const t = await getTranslations("BookingPage");

  return <p className="p-6">{t("loading")}</p>;
}

export default function BookingPage({ params }: PageProps) {
  return (
   <Suspense fallback={<BookingPageLoading />}>
      <BookingPageContent params={params} />
    </Suspense>
  );
}

async function BookingPageContent({ params }: PageProps) {
  await connection();

  const t = await getTranslations("BookingPage");
  const { "business-slug": slug } = await params;
  const supabase = await createClient();

  const [businessResult, servicesResult] = await Promise.all([
    supabase.rpc("get_public_business", {
      p_slug: slug,
    }),
    supabase.rpc("get_public_services", {
      p_slug: slug,
    }),
  ]);

  if (businessResult.error || servicesResult.error) {
    throw new Error("Unable to load booking information.");
  }

  const business = (businessResult.data as Business[] | null)?.[0];
  const services = (servicesResult.data ?? []) as Service[];

  if (!business) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            {business.business_name}
          </h1>

          {business.business_description && (
            <p className="mt-2 text-gray-600">
              {business.business_description}
            </p>
          )}

          {business.business_phone && (
            <p className="mt-2 text-sm text-gray-500">
              {t("phone")}: {business.business_phone}
            </p>
          )}
        </header>

        {services.length === 0 ? (
          <p className="rounded-lg bg-white p-6 text-gray-600">
           {t("noServices")}
          </p>
        ) : (
          <BookingSelector
            businessId={business.business_id}
            businessSlug={business.business_slug}
            timezone={business.business_timezone}
            services={services}
          />
        )}
      </div>
    </main>
  );
}

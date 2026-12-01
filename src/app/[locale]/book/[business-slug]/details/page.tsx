
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import CustomerDetailsForm from "./CustomerDetailsForm";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

type Props = {
  params: Promise<{
    "business-slug": string;
  }>;
  searchParams: Promise<{
    serviceId?: string;
    staffId?: string;
    staffName?: string;
    startsAt?: string;
    date?: string;
  }>;
};

async function BookingDetailsContent({
  params,
  searchParams,
}: Props) {
  // Wait for an incoming request before accessing dynamic data.
  await connection();

  const t = await getTranslations("BookingDetailsPage");

  const { "business-slug": slug } = await params;
  const query = await searchParams;

  const serviceId = query.serviceId;
  const staffId = query.staffId;
  const staffName = query.staffName;
  const startsAt = query.startsAt;
  const date = query.date;

  // Check that all required booking details were provided.
  if (!serviceId || !staffId || !startsAt || !date) {
    notFound();
  }

  // Check that the date/time is valid.
  if (Number.isNaN(new Date(startsAt).getTime())) {
    notFound();
  }

  const supabase = await createClient();

  // Load public business and service information.
  const [businessResult, servicesResult] = await Promise.all([
    supabase.rpc("get_public_business", {
      p_slug: slug,
    }),
    supabase.rpc("get_public_services", {
      p_slug: slug,
    }),
  ]);

  if (businessResult.error || servicesResult.error) {
    throw new Error("Unable to load booking details.");
  }

  const business = businessResult.data?.[0];
  const services = servicesResult.data ?? [];

  if (!business) {
    notFound();
  }

  const service = services.find(
    (item: { service_id: string }) => item.service_id === serviceId
  );

  // Make sure this service belongs to the selected business.
  if (!service) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-2 text-2xl font-bold text-gray-900">
          {t("title")}
        </h1>

        <p className="mb-6 text-gray-600">
          {business.business_name}
        </p>

        <CustomerDetailsForm
          businessId={business.business_id}
          timezone={business.business_timezone}
          service={service}
          staffId={staffId}
          staffName={staffName || "Selected staff"}
          startsAt={startsAt}
        />
      </div>
    </main>
  );
}
async function BookingDetailsLoading() {
  const t = await getTranslations("BookingDetailsPage");

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-5xl">
        {t("loading")}
      </div>
    </main>
  );
}
export default function BookingDetailsPage(props: Props) {
  return (
    <Suspense fallback={<BookingDetailsLoading />}>
      <BookingDetailsContent {...props} />
    </Suspense>
  );
}
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  createPublicAppointment,
  type CreatedAppointment,
} from "@/app/[locale]/booking/actions";
import { formatDate, formatTime } from "@/lib/date-time";

type Service = {
  service_id: string;
  service_name: string;
  service_description: string | null;
  duration_minutes: number;
  price: number;
};

type Props = {
  businessId: string;
  timezone: string;
  service: Service;
  staffId: string;
  staffName: string;
  startsAt: string;
};

export default function CustomerDetailsForm({
  businessId,
  timezone,
  service,
  staffId,
  staffName,
  startsAt,
}: Props) {

  const t = useTranslations("CustomerDetailsForm");
  const router = useRouter();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingConfirmation, setBookingConfirmation] =
    useState<CreatedAppointment | null>(null);



  async function handleBookingSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting) return;

    setSubmitting(true);
    setBookingError("");

    const result = await createPublicAppointment({
      businessId,
      serviceId: service.service_id,
      staffId,
      startsAt,
      customerName,
      customerPhone,
      customerEmail,
    });

    setSubmitting(false);

    if (result.error) {
      setBookingError(t("bookingFailed"));
      return;
    }

    if (!result.data) {
      setBookingError(
        t("bookingCouldNotBeConfirmed")
      );
      return;
    }

    setBookingConfirmation(result.data);
  }

 console.log({
  startsAt,
  timezone,
  displayedTime: formatTime(startsAt, timezone),
});
return (
  <main className="min-h-screen bg-gray-50 px-4 py-10">
    <div className="mx-auto max-w-5xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          {t("title")}
        </h1>
        <p className="mt-1 text-gray-600">
          {t("description")}
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">

        {/* LEFT: Appointment summary */}
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-semibold text-gray-900">
            {t("appointmentDetails")}
          </h2>

          <div className="space-y-4 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-gray-500">{t("service")}</span>
              <span className="font-medium text-gray-900">
                {service.service_name}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-gray-500">{t("staff")}</span>
              <span className="font-medium text-gray-900">
                {staffName}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-gray-500">{t("date")}</span>
              <span className="font-medium text-gray-900">
                {formatDate(startsAt, timezone)}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-gray-500">{t("time")}</span>
              <span className="font-medium text-gray-900">
                {formatTime(startsAt, timezone)}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-gray-500">{t("duration")}</span>
              <span className="font-medium text-gray-900">
                {service.duration_minutes} {t("minutes")}
              </span>
            </div>

            <div className="flex justify-between gap-4 border-t border-gray-100 pt-4">
              <span className="font-semibold text-gray-900">{t("price")}</span>
              <span className="font-semibold text-gray-900">
                {service.price}
              </span>
            </div>
          </div>
        </section>

        {/* RIGHT: Customer form or booking confirmation */}
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          {bookingConfirmation ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-5">
              <h2 className="mb-2 text-xl font-semibold text-green-800">
                {t("bookingConfirmed")}
              </h2>

              <p className="mb-4 text-sm text-green-700">
                {t("successDescription")}
              </p>

              <div className="space-y-2 text-sm text-gray-800">
                <p>
                  <strong>{t("bookingId")}:</strong>{" "}
                  {bookingConfirmation.appointment_id}
                </p>

                <p>
                  <strong>{t("service")}:</strong> {service.service_name}
                </p>

                <p>
                  <strong>{t("date")}:</strong>{" "}
                  {formatDate(bookingConfirmation.starts_at, timezone)}
                </p>

                <p>
                  <strong>{t("time")}:</strong>{" "}
                  {formatTime(bookingConfirmation.starts_at,timezone)} –{" "}
                  {formatTime(bookingConfirmation.ends_at, timezone)}
                </p>

                <p>
                  <strong>{t("status")}:</strong>{" "}
                  {bookingConfirmation.booking_status}
                </p>
              </div>
            </div>
          ) : (
            <>
              <h2 className="mb-2 text-lg font-semibold text-gray-900">
                {t("yourDetails")}
              </h2>

              <p className="mb-5 text-sm text-gray-500">
                {t("contactDescription")}
              </p>

              <form
                onSubmit={handleBookingSubmit}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="customer-name"
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                    {t("fullName")} *
                  </label>

                  <input
                    id="customer-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    required
                    maxLength={100}
                    	placeholder={t("namePlaceholder")}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>

                <div>
                  <label
                    htmlFor="customer-phone"
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                   {t("phoneNumber")}
                  </label>

                  <input
                    id="customer-phone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    required
                    maxLength={20}
                    placeholder={t("phonePlaceholder")}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>

                <div>
                  <label
                    htmlFor="customer-email"
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                   {t("emailOptional")}
                  </label>

                  <input
                    id="customer-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    maxLength={254}
                    placeholder={t("emailPlaceholder")}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>

                {bookingError && (
                  <p className="text-sm text-red-600">
                    {bookingError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-black px-4 py-3 font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                >
                  {submitting ? t("confirming") : t("confirmBooking")}
                </button>
              </form>

              <button
                type="button"
                onClick={() => router.back()}
                className="mt-4 text-sm font-medium text-gray-600 hover:text-black"
              >
                	{t("backToTimes")}
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  </main>
);
}
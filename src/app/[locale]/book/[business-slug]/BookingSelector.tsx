"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  getAvailableSlots,
  type AvailableSlot,
} from "../../booking/actions";
import { formatTime } from "@/lib/date-time";

type Service = {
  service_id: string;
  service_name: string;
  service_description: string | null;
  duration_minutes: number;
  price: number;
};

type Props = {
  businessId: string;
  businessSlug: string;
  timezone: string;
  services: Service[];
};

export default function BookingSelector({
  businessId,
  businessSlug,
  timezone,
  services,
}: Props) {
  const t = useTranslations("BookingSelector");
  const router = useRouter();
  const [selectedService, setSelectedService] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);


  const selectedServiceDetails = services.find(
    (service) => service.service_id === selectedService
  );

  // Group available slots by their start time.
  const groupedSlots = slots.reduce<
    { starts_at: string; ends_at: string; staff: AvailableSlot[] }[]
  >((groups, slot) => {
    const existingGroup = groups.find(
      (group) => group.starts_at === slot.starts_at
    );

    if (existingGroup) {
      existingGroup.staff.push(slot);
    } else {
      groups.push({
        starts_at: slot.starts_at,
        ends_at: slot.ends_at,
        staff: [slot],
      });
    }

    return groups;
  }, []);

  async function handleSearch() {
    if (!selectedService || !selectedDate) {
      setError(t("selectServiceDate"));
      return;
    }

    setLoading(true);
    setError("");
    setSlots([]);
    setSelectedSlot(null);
    setSearched(false);

    const result = await getAvailableSlots(
      businessId,
      selectedService,
      selectedDate
    );

    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    const futureSlots = result.data.filter(
      (slot) => new Date(slot.starts_at).getTime() > Date.now()
    );

    setSlots(futureSlots);
    setSearched(true);
  }

 

  
  return (
    <>
      <section className="mb-28 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-xl font-semibold text-gray-900">
          {t("title")}
        </h2>

        <div className="space-y-5">
          {/* Service selection */}
          <div>
            <label className="mb-2 block font-medium text-gray-700">
              {t("selectService")}
            </label>

            <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3">
              {services.map((service) => (
                <button
                  key={service.service_id}
                  type="button"
                  onClick={() => {
                    setSelectedService(service.service_id);
                    setSlots([]);
                    setSelectedSlot(null);
                    setSearched(false);
                    setError("");
                  }}
                  className={`service-card min-w-[220px] max-w-[220px] p-4 text-left transition-all ${
                    selectedService === service.service_id ? "selected" : ""
                  }`}
                >
                  <div className="flex min-h-[105px] flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-gray-900">
                        {service.service_name}
                      </span>

                      {selectedService === service.service_id && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs text-white">
                          ✓
                        </span>
                      )}
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-gray-800">
                        {service.price}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {service.duration_minutes} {t("minutes")}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Date selection */}
          <div>
            <label
              htmlFor="booking-date"
              className="mb-2 block font-medium text-gray-700"
            >
              {t("selectDate")}
            </label>

            <input
              id="booking-date"
              type="date"
              value={selectedDate}
            min={new Intl.DateTimeFormat("en-CA", {
  timeZone: timezone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date())}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setSlots([]);
                setSelectedSlot(null);
                setSearched(false);
                setError("");
              }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>

          {/* Search button */}
          <button
            type="button"
            onClick={handleSearch}
            disabled={loading}
            className="w-full rounded-lg bg-black px-4 py-3 font-medium text-white disabled:opacity-50"
          >
            {loading ? t("checking"): t("findTimes") }
          </button>

          {error && <p className="text-sm text-red-600">{error}</p>}

          {/* Grouped time slots */}
         {/* Grouped time slots */}
{searched && (
  <div>
    <h3 className="mb-2 font-semibold text-gray-900">
      {t("availableSlots")}
    </h3>

    <p className="mb-4 text-sm text-gray-500">
      {t("chooseTimeStaff")}
    </p>

    {groupedSlots.length === 0 ? (
      <p className="text-sm text-gray-600">
        {t("noTimes")}
      </p>
    ) : (
      <div className="space-y-3">
        {groupedSlots.map((group) => (
          <div
            key={group.starts_at}
            className="rounded-xl border border-gray-200 p-4"
          >
            <h4 className="font-semibold text-gray-900">
              {formatTime(group.starts_at, timezone)} –{" "}
              {formatTime(group.ends_at, timezone)}
            </h4>

            <p className="mb-3 mt-1 text-sm text-gray-500">
              {t("availableStaff")}
            </p>

            <div className="flex flex-wrap gap-2">
              {group.staff.map((slot) => {
                const isSelected =
                  selectedSlot?.staff_id === slot.staff_id &&
                  selectedSlot?.starts_at === slot.starts_at;

                return (
                  <button
                    key={slot.staff_id}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${
                      isSelected
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-gray-300 bg-white text-gray-700 hover:border-blue-400"
                    }`}
                  >
                    {slot.staff_name}
                    {isSelected && " ✓"}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
)}
        </div>
      </section>
         

      {/* Sticky booking summary */}
      {selectedSlot && selectedServiceDetails && (
        <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-gray-200 bg-white px-5 py-4 shadow-lg">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-6">
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-gray-900">
                {selectedServiceDetails.service_name}
              </h3>

              <p className="mt-1 text-sm text-gray-600">
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
                  "en-GB",
                  {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }
                )}
                {" · "}
                {formatTime(selectedSlot.starts_at,timezone)}
                {" - "}
                {formatTime(selectedSlot.ends_at,timezone)}
              </p>

             <p className="text-sm text-gray-500">
  {t("staff")}: {selectedSlot.staff_name}
  {" · "}
  {t("price")}: {selectedServiceDetails.price}
</p>
            </div>

            <button
  type="button"
  onClick={() => {
    if (!selectedServiceDetails || !selectedSlot || !selectedDate) {
      return;
    }

    const params = new URLSearchParams({
      serviceId: selectedService,
      staffId: selectedSlot.staff_id,
      staffName: selectedSlot.staff_name,
      startsAt: selectedSlot.starts_at,
      date: selectedDate,
    });

    router.push(
      `/book/${businessSlug}/details?${params.toString()}`
    );
  }}
  className="shrink-0 rounded-lg bg-black px-8 py-3 font-semibold text-white hover:bg-gray-800"
>
  {t("continue")}
</button>
          </div>
        </div>
      )}
    </>
  );
}

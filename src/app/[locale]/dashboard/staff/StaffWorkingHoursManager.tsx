"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";

type WorkingHour = {
    id: string;
    staff_id: string;
    business_id: string;
    day_of_week: number;
    start_time: string | null;
    end_time: string | null;
    is_closed: boolean;
};

type Props = {
  businessId: string;
  staffId: string;
};

const days = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export default function StaffWorkingHoursManager({
    businessId,
    staffId,
}: Props) {

  const t = useTranslations("StaffWorkingHoursManager");

    const supabase = createClient();

   const [hours, setHours] = useState<WorkingHour[]>([]);
  const [selectedDay, setSelectedDay] = useState("1");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  
 const fetchHours = useCallback(async () => {
  const { data, error } = await supabase
    .from("working_hours")
    .select("*")
    .eq("business_id", businessId)
    .eq("staff_id", staffId)
    .order("day_of_week")
    .order("start_time");

  return { data, error };
}, [supabase, businessId, staffId]);

async function refreshHours() {
  setLoading(true);

  const { data, error } = await fetchHours();

  if (error) {
    console.error("Working hours fetch error:", error.message);
    setErrorMessage(t("loadError"));
  } else {
    setHours(data ?? []);
    setErrorMessage("");
  }

  setLoading(false);
}

useEffect(() => {
  let active = true;

  fetchHours().then(({ data, error }) => {
    if (!active) return;

    if (error) {
      console.error("Working hours fetch error:", error.message);
      setErrorMessage(t("loadError"));
    } else {
      setHours(data ?? []);
      setErrorMessage("");
    }

    setLoading(false);
  });

  return () => {
    active = false;
  };
}, [fetchHours, t]);

function resetForm() {
  setStartTime("09:00");
  setEndTime("17:00");
  setEditingId(null);
}

  function handleEdit(record: WorkingHour) {
    if(!record.start_time || !record.end_time) return;

    setSelectedDay(String(record.day_of_week));
    setStartTime(record.start_time.slice(0,5));
    setEndTime(record.end_time.slice(0,5));
    setEditingId(record.id);

    setErrorMessage("");
    setSuccessMessage("");
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    if(endTime <= startTime) {
      setErrorMessage(t("endTimeError"));
      return;
    }
    const day = Number(selectedDay);

    const overlapping = hours.some((record) => {
        if(record.day_of_week !== day ||
            record.is_closed ||
            !record.start_time ||
            !record.end_time ||
            record.id === editingId ) {
                return false;
            }
    return (
     startTime < record.end_time.slice(0, 5) &&
     endTime > record.start_time.slice(0, 5)
     );
    });
    if(overlapping) {
        setErrorMessage(
        t("overlapError")
        );
        return;
    }
    setSaving(true);

     let error;

    if (editingId) {
      const result = await supabase
        .from("working_hours")
        .update({
          day_of_week: day,
          start_time: startTime,
          end_time: endTime,
          is_closed: false,
        })
        .eq("id", editingId)
        .eq("business_id", businessId)
        .eq("staff_id", staffId);

      error = result.error;
    } else {
      const result = await supabase
        .from("working_hours")
        .insert({
          business_id: businessId,
          staff_id: staffId,
          day_of_week: day,
          start_time: startTime,
          end_time: endTime,
          is_closed: false,
        });

      error = result.error;
    }

    setSaving(false);

   if (error) {
  console.error("Working hours save error:", error.message);
  setErrorMessage(t("saveError"));
  return;
}
 // Remove a previous closed-day marker if this day
    // now has a working period.
    const { error: reopenError } = await supabase
      .from("working_hours")
      .delete()
      .eq("business_id", businessId)
      .eq("staff_id", staffId)
      .eq("day_of_week", day)
      .eq("is_closed", true);

    if (reopenError) {
  console.error("Working hours reopen error:", reopenError.message);
  setErrorMessage(t("reopenError"));
} else {
  setSuccessMessage(editingId ? t("updated") : t("added"));
}

    resetForm();
   await refreshHours();
  }

async function handleDelete(record: WorkingHour) {
  const confirmed = window.confirm(t("confirmDelete"));

  if (!confirmed) return;
    const { error } = await supabase
      .from("working_hours")
      .delete()
      .eq("id", record.id)
      .eq("business_id", businessId)
      .eq("staff_id", staffId);

   if (error) {
  console.error("Working hours delete error:", error.message);
  setErrorMessage(t("deleteError"));
  return;
}

    if (editingId === record.id) {
      resetForm();
    }

    setSuccessMessage(t("deleted"));
    await refreshHours();
  }

   async function closeDay(day: number) {
  const confirmed = window.confirm(
    t("confirmCloseDay", { day: t(`days.${day}`) })
  );

  if (!confirmed) return;

    setErrorMessage("");
    setSuccessMessage("");

    // Insert the closed marker first.
    const { error: insertError } = await supabase
      .from("working_hours")
      .insert({
        business_id: businessId,
        staff_id: staffId,
        day_of_week: day,
        start_time: null,
        end_time: null,
        is_closed: true,
      });

 if (insertError) {
  console.error("Working hours close error:", insertError.message);
  setErrorMessage(t("closeError"));
  return;
}

    // Then remove the previous working periods.
    const { error: deleteError } = await supabase
      .from("working_hours")
      .delete()
      .eq("business_id", businessId)
      .eq("staff_id", staffId)
      .eq("day_of_week", day)
      .eq("is_closed", false);

  if (deleteError) {
  console.error("Working hours close-day delete error:", deleteError.message);
  setErrorMessage(t("closeError"));
} else {
  setSuccessMessage(t("markedClosed", { day: t(`days.${day}`) }));
}

    if (Number(selectedDay) === day) {
      resetForm();
    }

    await refreshHours();
  }

 async function openDay(day: number) {
  const { error } = await supabase
    .from("working_hours")
    .delete()
    .eq("business_id", businessId)
    .eq("staff_id", staffId)
    .eq("day_of_week", day)
    .eq("is_closed", true);

  if (error) {
    console.error("Working hours reopen error:", error.message);
    setErrorMessage(t("reopenError"));
    return;
  }

  setSuccessMessage(t("reopened", { day: t(`days.${day}`) }));
  await refreshHours();
}

const selectedDayIsClosed = hours.some(
  (record) =>
    record.day_of_week === Number(selectedDay) &&
    record.is_closed
);

  return (
    <div className="mt-4 border-t pt-4">
      <button
        type="button"
        onClick={() => {
          setErrorMessage("");
          setSuccessMessage("");
          setEditingId(null);
          refreshHours();
        }}
        style={{
          backgroundColor: "#2563eb",
          color: "white",
          padding: "8px 12px",
          borderRadius: "6px",
          fontSize: "14px",
        }}
      >
        {t("manageWorkingHours")}
      </button>

      <div className="mt-4 space-y-5">
        <h3 className="font-semibold">{t("weeklySchedule")}</h3>

        {loading ? (
          <p>{t("loading")}</p>
        ) : (
          <div className="space-y-3">
            {days.map((day, index) => {
              const dayRecords = hours.filter(
                (record) => record.day_of_week === index
              );

              const isClosed = dayRecords.some(
                (record) => record.is_closed
              );

              return (
                <div
                  key={day}
                  className="rounded border p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{t(`days.${index}`)}</strong>

                    {isClosed ? (
                      <span className="text-sm text-red-600">
                        {t("closed")}
                      </span>
                    ) : dayRecords.length === 0 ? (
                      <span className="text-sm text-gray-500">
                        {t("noHours")}
                      </span>
                    ) : (
                      <span className="text-sm text-green-600">
                        {t("open")}
                      </span>
                    )}
                  </div>

                  {dayRecords
                    .filter((record) => !record.is_closed)
                    .map((record) => (
                      <div
                        key={record.id}
                        className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <span>
                          {record.start_time?.slice(0, 5)} –{" "}
                          {record.end_time?.slice(0, 5)}
                        </span>

                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={() => handleEdit(record)}
                            className="text-blue-600"
                          >
                            {t("edit")}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(record)}
                            className="text-red-600"
                          >
                            {t("delete")}
                          </button>
                        </div>
                      </div>
                    ))}

                  <div className="mt-3 flex flex-wrap gap-3">
                    {isClosed ? (
                      <button
                        type="button"
                        onClick={() => openDay(index)}
                        className="text-blue-600 text-sm"
                      >
                        {t("reopenDay")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => closeDay(index)}
                        className="text-red-600 text-sm"
                      >
                       {t("markClosed")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <form
          onSubmit={handleSave}
          className="space-y-3 rounded border p-4"
        >
          <h4 className="font-semibold">
            {editingId ? t("editPeriod") : t("addPeriod")}
          </h4>

          <div>
            <label className="mb-1 block text-sm">
                {t("day")}
            </label>

            <select
              value={selectedDay}
              onChange={(e) => {
                setSelectedDay(e.target.value);
                setEditingId(null);
              }}
              className="w-full rounded border p-2"
            >
              {days.map((day, index) => (
  <option key={day} value={index}>
    {t(`days.${index}`)}
  </option>
))}
            </select>
          </div>

          {selectedDayIsClosed ? (
            <p className="text-sm text-red-600">
              {t("dayClosedMessage")}
            </p>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-sm">
                  {t("startTime")}
                </label>

                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                  className="w-full rounded border p-2"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm">
                  {t("endTime")}
                </label>

                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                  className="w-full rounded border p-2"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                >
                  {saving
  ? t("saving")
  : editingId
    ? t("updateHours")
    : t("addHours")}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded border px-4 py-2"
                  >
                    {t("cancel")}
                  </button>
                )}
              </div>
            </>
          )}
        </form>

        {errorMessage && (
          <p className="text-sm text-red-600">
            {errorMessage}
          </p>
        )}

        {successMessage && (
          <p className="text-sm text-green-600">
            {successMessage}
          </p>
        )}
      </div>
    </div>
  );
}

"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";

type TimeOffRecord = {
  id: string;
  business_id: string;
  staff_id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  created_at: string;
};

type Props = {
  businessId: string;
  staffId: string;
};

function toLocalDateTimeValue(value: string) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset();

  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 16);
}

export default function StaffTimeOffManager({
  businessId,
  staffId,
}: Props) {
  const t = useTranslations("StaffTimeOffManager");
  const supabase = createClient();

  const [isOpen, setIsOpen] = useState(false);
  const [records, setRecords] = useState<TimeOffRecord[]>([]);

  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [reason, setReason] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

const loadRecords = useCallback(async () => {
  const { data, error } = await supabase
      .from("staff_time_off")
      .select("*")
      .eq("business_id", businessId)
      .eq("staff_id", staffId)
      .order("starts_at", { ascending: true });

    if (error) {
      console.error("Time-off load error:", error.message);
      setErrorMessage(t("loadError"));
    } else {
      setRecords(data ?? []);
    }

    setLoading(false);
  }, [supabase, businessId, staffId, t]);

  function resetForm() {
    setStartsAt("");
    setEndsAt("");
    setReason("");
    setEditingId(null);
    setErrorMessage("");
  }

  function handleEdit(record: TimeOffRecord) {
    setEditingId(record.id);
    setStartsAt(toLocalDateTimeValue(record.starts_at));
    setEndsAt(toLocalDateTimeValue(record.ends_at));
    setReason(record.reason ?? "");

    setErrorMessage("");
    setSuccessMessage("");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    const startDate = new Date(startsAt);
    const endDate = new Date(endsAt);

    if (
      !startsAt ||
      !endsAt ||
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime())
    ) {
      setErrorMessage(t("validDateError"));
      return;
    }

    if (endDate <= startDate) {
      setErrorMessage(t("endTimeError"));
      return;
    }

    setSaving(true);

    const payload = {
      starts_at: startDate.toISOString(),
      ends_at: endDate.toISOString(),
      reason: reason.trim() || null,
    };

    let error;

    if (editingId) {
      const result = await supabase
        .from("staff_time_off")
        .update(payload)
        .eq("id", editingId)
        .eq("business_id", businessId)
        .eq("staff_id", staffId);

      error = result.error;
    } else {
      const result = await supabase
        .from("staff_time_off")
        .insert({
          ...payload,
          business_id: businessId,
          staff_id: staffId,
        });

      error = result.error;
    }

    setSaving(false);

    if (error) {
      if (error.code === "23P01") {
        setErrorMessage(t("overlapError"));
      } else {
        console.error("Time-off save error:", error.message);
        setErrorMessage(t("saveError"));
      }

      return;
    }

    setSuccessMessage(editingId ? t("updated") : t("added"));

    resetForm();
    await loadRecords();
  }

  async function handleDelete(id: string) {
    const confirmed = window.confirm(t("confirmDelete"));

    if (!confirmed) return;

    setErrorMessage("");
    setSuccessMessage("");

    const { error } = await supabase
      .from("staff_time_off")
      .delete()
      .eq("id", id)
      .eq("business_id", businessId)
      .eq("staff_id", staffId);

    if (error) {
      console.error("Time-off delete error:", error.message);
      setErrorMessage(t("deleteError"));
      return;
    }

    if (editingId === id) {
      resetForm();
    }

    setSuccessMessage(t("deleted"));
    await loadRecords();
  }

  return (
    <div className="mt-4 border-t pt-4">
      <button
        type="button"
       onClick={() => {
  const opening = !isOpen;

  setIsOpen(opening);
  setSuccessMessage("");
  setErrorMessage("");

  if (opening) {
    setLoading(true);
  }
}}
        style={{
          backgroundColor: "#2563eb",
          color: "#ffffff",
          padding: "8px 12px",
          borderRadius: "6px",
          fontSize: "14px",
          marginTop: "12px",
        }}
      >
        {isOpen ? t("hideTimeOff") : t("manageTimeOff")}
      </button>

      {isOpen && (
        <div className="mt-4 space-y-5">
          <h3 className="font-semibold">{t("title")}</h3>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t("startDateTime")}
              </label>

              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                required
                className="w-full rounded border p-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                {t("endDateTime")}
              </label>

              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                required
                className="w-full rounded border p-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                {t("reason")} ({t("optional")})
              </label>

              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t("reasonPlaceholder")}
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
                    ? t("updateTimeOff")
                    : t("addTimeOff")}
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
          </form>

          {errorMessage && (
            <p className="text-sm text-red-600">{errorMessage}</p>
          )}

          {successMessage && (
            <p className="text-sm text-green-600">{successMessage}</p>
          )}

          <div>
            <h4 className="mb-3 font-medium">{t("existingTimeOff")}</h4>

            {loading ? (
              <p className="text-sm text-gray-500">{t("loading")}</p>
            ) : records.length === 0 ? (
              <p className="text-sm text-gray-500">{t("empty")}</p>
            ) : (
              <div className="space-y-3">
                {records.map((record) => (
                  <div
                    key={record.id}
                    className="rounded border p-3 text-sm"
                  >
                    <p>
                      <strong>{t("from")}:</strong>{" "}
                      {new Date(record.starts_at).toLocaleString()}
                    </p>

                    <p>
                      <strong>{t("to")}:</strong>{" "}
                      {new Date(record.ends_at).toLocaleString()}
                    </p>

                    <p>
                      <strong>{t("reason")}:</strong>{" "}
                      {record.reason || t("notSpecified")}
                    </p>

                    <div className="mt-3 flex gap-3">
                      <button
                        type="button"
                        onClick={() => handleEdit(record)}
                        className="text-blue-600"
                      >
                        {t("edit")}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(record.id)}
                        className="text-red-600"
                      >
                        {t("delete")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

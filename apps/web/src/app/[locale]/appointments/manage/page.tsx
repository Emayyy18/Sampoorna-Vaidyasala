"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarClock, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

interface ManagedAppt {
  id: string;
  reference_code: string;
  doctor_id: string;
  doctor_name: string | null;
  location_name: string | null;
  mode: "in_clinic" | "online";
  slot_start: string;
  status: string;
  patient_name: string;
}

function ManageAppointmentContent() {
  const sp = useSearchParams();
  const ref = sp.get("ref") || "";
  const token = sp.get("token") || "";
  const { pushToast } = useToast();

  const [appt, setAppt] = useState<ManagedAppt | null>(null);
  const [loading, setLoading] = useState(true);
  const [newDate, setNewDate] = useState(() => new Date(Date.now() + 2 * 86400 * 1000).toISOString().split("T")[0]);
  const [slots, setSlots] = useState<{ slot_start: string; label_ist: string; available: boolean }[]>([]);
  const [pickedSlot, setPickedSlot] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ref || !token) {
      setLoading(false);
      return;
    }
    apiFetch<{ appointment: ManagedAppt }>(
      `/appointments/manage?ref=${encodeURIComponent(ref)}&token=${encodeURIComponent(token)}`
    )
      .then((res) => setAppt(res.appointment))
      .catch(() => setAppt(null))
      .finally(() => setLoading(false));
  }, [ref, token]);

  useEffect(() => {
    if (!appt) return;
    apiFetch<{ slots: { slot_start: string; label_ist: string; available: boolean }[] }>(
      `/availability?doctor_id=${encodeURIComponent(appt.doctor_id)}&date=${encodeURIComponent(newDate)}&mode=${appt.mode}`
    )
      .then((r) => setSlots(r.slots || []))
      .catch(() => setSlots([]));
  }, [appt, newDate]);

  async function handleReschedule() {
    if (!appt || !pickedSlot) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ appointment: ManagedAppt }>(
        `/appointments/${appt.id}/reschedule`,
        {
          method: "PATCH",
          body: JSON.stringify({ slot_start: pickedSlot, manage_token: token })
        }
      );
      setAppt(res.appointment);
      pushToast({ tone: "success", title: "Rescheduled", description: "Your new time slot is confirmed." });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Reschedule Failed",
        description: err instanceof Error ? err.message : "Could not reschedule."
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!appt) return;
    setBusy(true);
    try {
      await apiFetch(`/appointments/${appt.id}?manage_token=${encodeURIComponent(token)}`, {
        method: "DELETE"
      });
      setAppt({ ...appt, status: "cancelled" });
      pushToast({ tone: "info", title: "Appointment Cancelled", description: "Your slot has been released." });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Cancel Failed",
        description: err instanceof Error ? err.message : "Unable to cancel."
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="container-clinical py-14">
      <div className="mx-auto max-w-2xl surface-card rounded-3xl p-7 sm:p-9 space-y-6">
        <h1 className="font-serif-display text-2xl font-semibold text-[#063D22]">
          Manage Appointment
        </h1>

        {loading ? (
          <Skeleton className="h-32 w-full" />
        ) : !appt ? (
          <p className="text-sm text-[#A62B2B]">
            This appointment link is invalid or missing required parameters.
          </p>
        ) : (
          <>
            <div className="rounded-2xl bg-[#FDF1E4] p-5 space-y-1.5 text-sm">
              <p className="font-semibold text-[#063D22]">
                {appt.reference_code} · <span className="uppercase text-[#006737]">{appt.status}</span>
              </p>
              <p className="text-[#3B5244]">{appt.doctor_name} ({appt.mode})</p>
              <p className="text-[#063D22] font-medium">
                {new Date(appt.slot_start).toLocaleString("en-IN", { dateStyle: "full", timeStyle: "short" })}
              </p>
            </div>

            {appt.status !== "cancelled" && (
              <div className="space-y-4 border-t border-[#063D22]/10 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label htmlFor="resched-date" className="text-sm font-semibold text-[#063D22]">
                    Select New Date
                  </label>
                  <input
                    id="resched-date"
                    type="date"
                    value={newDate}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[#063D22]/15 px-3 text-sm"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {slots.filter((s) => s.available).slice(0, 8).map((s) => (
                    <button
                      key={s.slot_start}
                      type="button"
                      onClick={() => setPickedSlot(s.slot_start)}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                        pickedSlot === s.slot_start
                          ? "bg-[#063D22] text-white border-[#063D22]"
                          : "bg-white text-[#063D22] border-[#063D22]/15"
                      }`}
                    >
                      {s.label_ist}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Button
                    variant="secondary"
                    disabled={!pickedSlot}
                    isLoading={busy}
                    onClick={handleReschedule}
                  >
                    <CalendarClock className="h-4 w-4" aria-hidden="true" />
                    <span>Confirm New Slot</span>
                  </Button>
                  <Button variant="danger" isLoading={busy} onClick={handleCancel}>
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Cancel Appointment</span>
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default function ManageAppointmentPage() {
  return (
    <Suspense fallback={<div className="container-clinical py-14"><Skeleton className="h-48 w-full" /></div>}>
      <ManageAppointmentContent />
    </Suspense>
  );
}

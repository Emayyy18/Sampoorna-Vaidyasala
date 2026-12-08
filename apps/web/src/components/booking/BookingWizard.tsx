"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarCheck2,
  CalendarPlus,
  MapPin,
  Video
} from "lucide-react";
import type { Locale } from "@/config/clinic";
import { apiFetch } from "@/lib/api-client";
import type { DoctorDTO, LocationDTO, TreatmentDTO } from "@/lib/clinic-data";
import { downloadAppointmentIcs } from "@/lib/ics";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

interface SlotItem {
  slot_start: string;
  slot_end: string;
  label_ist: string;
  available: boolean;
}

interface ConfirmedBooking {
  appointment: {
    id: string;
    reference_code: string;
    doctor_name: string | null;
    location_name: string | null;
    mode: "in_clinic" | "online";
    slot_start: string;
    slot_end: string;
    meeting_link?: string | null;
  };
  manage_token: string;
}

export function BookingWizard({
  locale,
  locations,
  doctors,
  treatments,
  initialDoctorId,
  initialTreatmentSlug
}: {
  locale: Locale;
  locations: LocationDTO[];
  doctors: DoctorDTO[];
  treatments: TreatmentDTO[];
  initialDoctorId?: string;
  initialTreatmentSlug?: string;
}) {
  const { pushToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [mode, setMode] = useState<"in_clinic" | "online">("in_clinic");
  const [liveLocations, setLiveLocations] = useState<LocationDTO[]>(locations);
  const [liveDoctors, setLiveDoctors] = useState<DoctorDTO[]>(doctors);
  const [liveTreatments, setLiveTreatments] = useState<TreatmentDTO[]>(treatments);
  const [locationSlug, setLocationSlug] = useState<string>(locations[0]?.slug || "gudiyattam");
  const [treatmentSlug, setTreatmentSlug] = useState<string>(
    initialTreatmentSlug || treatments[0]?.slug || "vitiligo-repigmentation"
  );

  useEffect(() => {
    Promise.all([
      apiFetch<{ items: LocationDTO[] }>("/locations?page_size=20").catch(() => null),
      apiFetch<{ items: DoctorDTO[] }>("/doctors?page_size=50").catch(() => null),
      apiFetch<{ items: TreatmentDTO[] }>("/treatments?page_size=50").catch(() => null)
    ]).then(([lRes, dRes, tRes]) => {
      if (lRes?.items?.length) setLiveLocations(lRes.items);
      if (dRes?.items?.length) setLiveDoctors(dRes.items);
      if (tRes?.items?.length) setLiveTreatments(tRes.items);
    });
  }, []);

  const selectedLocation = useMemo(
    () => liveLocations.find((l) => l.slug === locationSlug) || liveLocations[0],
    [liveLocations, locationSlug]
  );

  const filteredDoctors = useMemo(() => {
    if (mode === "online") return liveDoctors;
    const byLoc = liveDoctors.filter((d) => d.location_id === selectedLocation?.id);
    return byLoc.length > 0 ? byLoc : liveDoctors;
  }, [liveDoctors, mode, selectedLocation]);

  const [doctorId, setDoctorId] = useState<string>(
    initialDoctorId || filteredDoctors[0]?.id || liveDoctors[0]?.id || ""
  );

  useEffect(() => {
    if (!filteredDoctors.some((d) => d.id === doctorId) && filteredDoctors[0]) {
      setDoctorId(filteredDoctors[0].id);
    }
  }, [filteredDoctors, doctorId]);

  const tomorrowIso = useMemo(() => {
    const d = new Date(Date.now() + 86400 * 1000);
    return d.toISOString().split("T")[0];
  }, []);

  const [dateStr, setDateStr] = useState<string>(tomorrowIso);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string>("");

  // Step 2 fields
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [consentMedical, setConsentMedical] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking | null>(null);

  useEffect(() => {
    if (!doctorId || !dateStr) return;
    let active = true;
    setSlotsLoading(true);
    setSelectedSlot("");

    apiFetch<{ slots: SlotItem[] }>(
      `/availability?doctor_id=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(dateStr)}&mode=${mode}`
    )
      .then((res) => {
        if (!active) return;
        setSlots(res.slots || []);
      })
      .catch(() => {
        if (!active) return;
        setSlots([]);
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [doctorId, dateStr, mode]);

  const normalizedIndianPhone = () => {
    const digits = patientPhone.replace(/\D/g, "").replace(/^91/, "");
    return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
  };

  async function handleConfirmBooking(e: React.FormEvent) {
    e.preventDefault();
    const phone = normalizedIndianPhone();
    if (patientName.trim().length < 2 || !phone || !consentMedical) {
      pushToast({
        tone: "error",
        title: "Incomplete Details",
        description: "Please enter your full name, valid 10-digit mobile number, and accept consent."
      });
      return;
    }

    setBookingBusy(true);
    try {
      const idempKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `bk-${Date.now()}`;
      const res = await apiFetch<ConfirmedBooking>("/appointments", {
        method: "POST",
        headers: { "Idempotency-Key": idempKey },
        body: JSON.stringify({
          location_slug: locationSlug,
          doctor_id: doctorId,
          treatment_slug: treatmentSlug,
          mode,
          slot_start: selectedSlot,
          patient_name: patientName.trim(),
          patient_phone: phone,
          patient_email: patientEmail.trim() || null,
          notes: notes.trim() || null,
          consent_medical: consentMedical,
          website_url: honeypot
        })
      });
      setConfirmed(res);
      setStep(3);
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Booking Failed",
        description: err instanceof Error ? err.message : "Unable to book selected slot."
      });
    } finally {
      setBookingBusy(false);
    }
  }

  const progressWidth = step === 1 ? "50%" : "100%";

  return (
    <div className="surface-card rounded-3xl p-6 sm:p-8">
      {/* Progress Header */}
      <div className="space-y-3 border-b border-[#063D22]/10 pb-6">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#006737]">
          <span>
            1. {locale === "ta" ? "விவரங்களைத் தேர்ந்தெடுக்கவும்" : "Choose Details"}
          </span>
          <span>
            2. {locale === "ta" ? "உறுதிப்படுத்தவும்" : "Confirm"}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2F0E8]">
          <motion.div
            className="h-full rounded-full bg-[#006737]"
            animate={{ width: progressWidth }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.22 }}
            className="mt-6 space-y-6"
          >
            {/* Mode Toggle */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#FDF1E4] p-1.5">
              <button
                type="button"
                onClick={() => setMode("in_clinic")}
                className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  mode === "in_clinic"
                    ? "bg-[#063D22] text-white shadow-sm"
                    : "text-[#3B5244] hover:text-[#063D22]"
                }`}
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>{locale === "ta" ? "நேரடி மருத்துவமனை" : "In-clinic Visit"}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("online")}
                className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  mode === "online"
                    ? "bg-[#006737] text-white shadow-sm"
                    : "text-[#3B5244] hover:text-[#063D22]"
                }`}
              >
                <Video className="h-4 w-4" aria-hidden="true" />
                <span>{locale === "ta" ? "ஆன்லைன் வீடியோ" : "Online Video"}</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="bk-loc" className="block text-sm font-medium text-[#063D22]">
                  {locale === "ta" ? "மையம்" : "Clinic Location"}
                </label>
                <select
                  id="bk-loc"
                  value={locationSlug}
                  onChange={(e) => setLocationSlug(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#063D22]/15 bg-white px-4 text-sm text-[#063D22]"
                >
                  {liveLocations.map((l) => (
                    <option key={l.slug} value={l.slug}>
                      {locale === "ta" ? l.name_ta : l.name_en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="bk-treat" className="block text-sm font-medium text-[#063D22]">
                  {locale === "ta" ? "சிகிச்சை பிரிவு" : "Condition / Treatment"}
                </label>
                <select
                  id="bk-treat"
                  value={treatmentSlug}
                  onChange={(e) => setTreatmentSlug(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#063D22]/15 bg-white px-4 text-sm text-[#063D22]"
                >
                  {liveTreatments.map((tr) => (
                    <option key={tr.slug} value={tr.slug}>
                      {(tr.translations[locale] || tr.translations.en).title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="bk-doc" className="block text-sm font-medium text-[#063D22]">
                  {locale === "ta" ? "மருத்துவர்" : "Specialist Physician"}
                </label>
                <select
                  id="bk-doc"
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#063D22]/15 bg-white px-4 text-sm text-[#063D22]"
                >
                  {filteredDoctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {locale === "ta" ? d.name_ta : d.name_en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="bk-date" className="block text-sm font-medium text-[#063D22]">
                  {locale === "ta" ? "தேதி" : "Preferred Date"}
                </label>
                <input
                  id="bk-date"
                  type="date"
                  min={new Date().toISOString().split("T")[0]}
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#063D22]/15 bg-white px-4 text-sm text-[#063D22]"
                />
              </div>
            </div>

            {/* Live Time Slots */}
            <div className="space-y-2.5">
              <p className="text-sm font-medium text-[#063D22]">
                {locale === "ta" ? "கிடைக்கும் நேரங்கள் (IST)" : "Available Time Slots (IST)"}
              </p>
              {slotsLoading ? (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  <Skeleton className="h-11" />
                  <Skeleton className="h-11" />
                  <Skeleton className="h-11" />
                  <Skeleton className="h-11" />
                </div>
              ) : slots.length === 0 ? (
                <p className="rounded-xl bg-[#FDF1E4] p-4 text-sm text-[#3B5244]">
                  {locale === "ta"
                    ? "தேர்ந்தெடுக்கப்பட்ட நாளில் நேரங்கள் இல்லை. வேறு தேதியை முயற்சிக்கவும்."
                    : "No schedule slots on this date for the selected mode. Please pick another date."}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                  {slots.map((s) => {
                    const active = selectedSlot === s.slot_start;
                    return (
                      <button
                        key={s.slot_start}
                        type="button"
                        disabled={!s.available}
                        onClick={() => setSelectedSlot(s.slot_start)}
                        className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition-all active:scale-95 ${
                          !s.available
                            ? "cursor-not-allowed border-[#063D22]/8 bg-neutral-100 text-neutral-400 line-through"
                            : active
                              ? "border-[#063D22] bg-[#063D22] text-white shadow-sm cursor-pointer"
                              : "border-[#063D22]/15 bg-white text-[#063D22] hover:border-[#006737] hover:bg-[#F0F7F3] cursor-pointer"
                        }`}
                      >
                        {s.label_ist}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <Button
              type="button"
              variant="brass"
              size="lg"
              disabled={!selectedSlot}
              onClick={() => setStep(2)}
              className="w-full"
            >
              {locale === "ta" ? "அடுத்த படி: விவரங்களை உறுதிப்படுத்துக" : "Continue to Confirm"}
            </Button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.form
            key="step-2"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 14 }}
            transition={{ duration: 0.22 }}
            onSubmit={handleConfirmBooking}
            className="mt-6 space-y-5"
          >
            <input
              type="text"
              name="website_url"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={locale === "ta" ? "நோயாளி பெயர்" : "Patient Full Name"}
                placeholder="e.g. Anand Krishnan"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                required
              />
              <Input
                label={locale === "ta" ? "கைபேசி எண்" : "Mobile Number"}
                type="tel"
                placeholder="+91 98400 12345"
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                required
              />
            </div>

            <Input
              label={locale === "ta" ? "மின்னஞ்சல் (விருப்பம்)" : "Email (Optional)"}
              type="email"
              placeholder="name@example.com"
              value={patientEmail}
              onChange={(e) => setPatientEmail(e.target.value)}
            />

            <div className="space-y-1.5">
              <label htmlFor="bk-notes" className="block text-sm font-medium text-[#063D22]">
                {locale === "ta" ? "பகுதி / கால அளவு குறிப்பு (விருப்பம்)" : "Condition Notes / Duration (Optional)"}
              </label>
              <textarea
                id="bk-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. White patches on hands for 1 year, seeking Shwitra evaluation."
                className="w-full rounded-xl border border-[#063D22]/15 bg-white p-3.5 text-sm text-[#063D22] focus:border-[#006737] focus:outline-none"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#3B5244] cursor-pointer">
              <input
                type="checkbox"
                checked={consentMedical}
                onChange={(e) => setConsentMedical(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#006737]"
              />
              <span>
                I consent to Sampoorna Vaidyasala processing my consultation details under DPDP health privacy guidelines.
              </span>
            </label>

            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button
                type="submit"
                variant="brass"
                size="lg"
                isLoading={bookingBusy}
                disabled={!consentMedical}
                className="flex-1"
              >
                <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
                <span>{locale === "ta" ? "முன்பதிவை உறுதிப்படுத்துக" : "Confirm Appointment"}</span>
              </Button>
            </div>
          </motion.form>
        )}

        {step === 3 && confirmed && (
          <motion.div
            key="step-3"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative mt-8 space-y-6 overflow-hidden text-center"
          >
            {/* Animated SVG Checkmark Draw */}
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E2F0E8] text-[#006737]">
              <svg viewBox="0 0 36 36" fill="none" className="h-9 w-9" aria-hidden="true">
                <motion.circle
                  cx="18"
                  cy="18"
                  r="15"
                  stroke="#006737"
                  strokeWidth="2"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45 }}
                />
                <motion.path
                  d="M11 18.5L15.8 23L25 13.5"
                  stroke="#006737"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.35, delay: 0.25 }}
                />
              </svg>
            </div>
            <div>
              <span className="inline-flex rounded-full bg-[#FDF1E4] px-3 py-1 text-xs font-semibold text-[#063D22]">
                Ref: {confirmed.appointment.reference_code}
              </span>
              <h2 className="mt-3 font-serif-display text-2xl font-semibold text-[#063D22]">
                {locale === "ta" ? "ஆலோசனை நேரம் உறுதிசெய்யப்பட்டது!" : "Consultation Confirmed"}
              </h2>
              <p className="mt-1.5 text-sm text-[#3B5244]">
                {confirmed.appointment.doctor_name} ·{" "}
                {new Date(confirmed.appointment.slot_start).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short"
                })}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <Button
                variant="secondary"
                onClick={() =>
                  downloadAppointmentIcs({
                    referenceCode: confirmed.appointment.reference_code,
                    title: `Sampoorna Vaidyasala Consultation (${confirmed.appointment.doctor_name || "Specialist"})`,
                    description: `Reference: ${confirmed.appointment.reference_code}`,
                    location: confirmed.appointment.location_name || "Sampoorna Vaidyasala",
                    startIso: confirmed.appointment.slot_start,
                    endIso: confirmed.appointment.slot_end
                  })
                }
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                <span>Add to Calendar (.ics)</span>
              </Button>

              <Link
                href={`/appointments/manage?ref=${encodeURIComponent(confirmed.appointment.reference_code)}&token=${encodeURIComponent(confirmed.manage_token)}`}
              >
                <Button variant="outline">Reschedule / Manage</Button>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

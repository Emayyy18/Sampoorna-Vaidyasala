"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ClipboardPlus, Download, ExternalLink, LogOut, Plus, RefreshCw, ShieldCheck, Table2, Trash2, Upload } from "lucide-react";
import { apiFetch, getAccessToken, resolveApiBase, setAccessToken } from "@/lib/api-client";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

interface DashboardMetrics {
  staff_name: string;
  staff_role: string;
  today_appointments: number;
  new_callbacks: number;
  total_callbacks: number;
  callback_conversion_rate: number;
  total_patients: number;
}

interface AdminCallback {
  id: string;
  name: string;
  phone: string;
  condition_note?: string;
  status: "new" | "called" | "closed";
  created_at: string;
}

interface AdminAppointment {
  id: string;
  reference_code: string;
  patient_id?: string | null;
  patient_name: string;
  mode: string;
  slot_start: string;
  status: string;
}

interface PrescriptionMedicineRow {
  name: string;
  dosage: string;
  timing: string;
  duration: string;
}

interface IssuedPrescriptionDTO {
  id: string;
  patient_id: string;
  patient_code: string;
  patient_name: string;
  doctor_name: string;
  title: string;
  summary: string;
  visit_date: string;
}

interface AuditEntry {
  id: string;
  action: string;
  actor_role: string;
  resource_type: string;
  status: string;
  created_at: string;
}

interface AdminPatient {
  id: string;
  patient_code: string;
  name: string;
  phone: string;
}

interface SheetsStatus {
  mode: string;
  owner_email?: string;
  spreadsheet_id?: string;
  spreadsheet_configured: boolean;
  tabs: string[];
  mock_row_counts: Record<string, number>;
}

export function AdminConsole() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [tab, setTab] = useState<"callbacks" | "appointments" | "prescriptions" | "patients" | "sheets" | "audit">("callbacks");
  const [callbacks, setCallbacks] = useState<AdminCallback[]>([]);
  const [appts, setAppts] = useState<AdminAppointment[]>([]);
  const [patients, setPatients] = useState<AdminPatient[]>([]);
  const [prescriptions, setPrescriptions] = useState<IssuedPrescriptionDTO[]>([]);
  const [audits, setAudits] = useState<AuditEntry[]>([]);
  const [sheetsStatus, setSheetsStatus] = useState<SheetsStatus | null>(null);
  const [syncingSheets, setSyncingSheets] = useState(false);

  // Digital prescription composer state
  const [rxPatientId, setRxPatientId] = useState("");
  const [rxAppointmentId, setRxAppointmentId] = useState("");
  const [rxDiagnosis, setRxDiagnosis] = useState("");
  const [rxMedicines, setRxMedicines] = useState<PrescriptionMedicineRow[]>([
    { name: "", dosage: "", timing: "", duration: "" }
  ]);
  const [rxExternalTherapy, setRxExternalTherapy] = useState("");
  const [rxPathya, setRxPathya] = useState("");
  const [rxFollowUp, setRxFollowUp] = useState("");
  const [rxNotes, setRxNotes] = useState("");
  const [rxNotifyMessage, setRxNotifyMessage] = useState(true);
  const [issuingRx, setIssuingRx] = useState(false);

  // Upload medical record state
  const [recPatientId, setRecPatientId] = useState("");
  const [recType, setRecType] = useState<"prescription" | "lab" | "visit">("prescription");
  const [recTitle, setRecTitle] = useState("");
  const [recSummary, setRecSummary] = useState("");
  const [recFile, setRecFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const dash = await apiFetch<DashboardMetrics>("/admin/dashboard");
      setMetrics(dash);
      const [apRes, cbRes] = await Promise.all([
        apiFetch<{ items: AdminAppointment[] }>("/admin/appointments"),
        dash.staff_role === "admin" || dash.staff_role === "receptionist"
          ? apiFetch<{ items: AdminCallback[] }>("/admin/callbacks")
          : Promise.resolve({ items: [] })
      ]);
      setAppts(apRes.items || []);
      setCallbacks(cbRes.items || []);

      if (dash.staff_role === "doctor") {
        setTab((prev) => (prev === "callbacks" || prev === "audit" ? "prescriptions" : prev));
      }

      if (dash.staff_role === "admin" || dash.staff_role === "doctor") {
        const [ptRes, rxRes] = await Promise.all([
          apiFetch<{ items: AdminPatient[] }>("/admin/patients"),
          apiFetch<{ items: IssuedPrescriptionDTO[] }>("/admin/prescriptions")
        ]);
        setPatients(ptRes.items || []);
        setPrescriptions(rxRes.items || []);
        if (ptRes.items?.[0]) {
          setRecPatientId((prev) => prev || ptRes.items[0].id);
          setRxPatientId((prev) => prev || ptRes.items[0].id);
        }
      }
      if (dash.staff_role === "admin") {
        const logRes = await apiFetch<{ items: AuditEntry[] }>("/admin/audit-logs");
        setAudits(logRes.items || []);
      }
      const shRes = await apiFetch<SheetsStatus>("/admin/sheets/status");
      setSheetsStatus(shRes);
    } catch {
      router.replace("/portal/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (!getAccessToken()) {
      router.replace("/portal/login");
      return;
    }
    void loadData();
  }, [loadData, router]);

  async function updateCallbackStatus(id: string, status: "new" | "called" | "closed") {
    try {
      await apiFetch(`/admin/callbacks/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      setCallbacks((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
      pushToast({ tone: "success", title: `Callback marked ${status}` });
    } catch {
      pushToast({ tone: "error", title: "Update failed" });
    }
  }

  async function updateApptStatus(id: string, status: string) {
    try {
      await apiFetch(`/admin/appointments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      setAppts((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
      pushToast({ tone: "success", title: `Appointment ${status}` });
    } catch {
      pushToast({ tone: "error", title: "Update failed" });
    }
  }

  async function handleUploadRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!recPatientId || !recFile || !recTitle.trim()) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("patient_id", recPatientId);
      fd.append("record_type", recType);
      fd.append("title", recTitle.trim());
      fd.append("summary", recSummary.trim() || "Clinical record uploaded by clinic staff.");
      fd.append("visit_date", new Date().toISOString());
      fd.append("file", recFile);
      await apiFetch("/admin/records", { method: "POST", body: fd });
      setRecTitle("");
      setRecSummary("");
      setRecFile(null);
      pushToast({ tone: "success", title: "Encrypted Record Uploaded" });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Upload Failed",
        description: err instanceof Error ? err.message : "Could not upload record."
      });
    } finally {
      setUploading(false);
    }
  }

  function applyRxTemplate(kind: "vitiligo" | "psoriasis") {
    if (kind === "vitiligo") {
      setRxDiagnosis("Shwitra (Vitiligo) Repigmentation Follow-up");
      setRxMedicines([
        { name: "Bakuchi Churna + Khadirarishta", dosage: "1/2 tsp + 15 ml", timing: "Morning & evening after food", duration: "30 days" },
        { name: "Rakta Shodhana Kashayam", dosage: "20 ml with warm water", timing: "Twice daily before food", duration: "30 days" }
      ]);
      setRxExternalTherapy("Apply thin layer of Bakuchi Lepa on patches around 7:45 AM followed by 10 minutes of soft morning sunlight.");
      setRxPathya("Avoid curd-fish combinations, sour pickles, tamarind, brinjal, and fermented foods. Include warm home-cooked meals.");
      return;
    }
    setRxDiagnosis("Kitibha / Chronic Skin Balance Plan");
    setRxMedicines([
      { name: "Panchatikta Ghrita Guggulu", dosage: "1 tablet", timing: "Twice daily with warm water", duration: "30 days" },
      { name: "Mahamanjisthadi Kashayam", dosage: "15 ml + 15 ml water", timing: "Before lunch & dinner", duration: "30 days" }
    ]);
    setRxExternalTherapy("Apply herbal Neem-Turmeric Lepa externally twice daily after gentle lukewarm wash.");
    setRxPathya("Avoid fried spicy food, cold drinks, and daytime sleep. Stay well hydrated with warm coriander-infused water.");
  }

  function updateMedicineRow(index: number, field: keyof PrescriptionMedicineRow, value: string) {
    setRxMedicines((prev) => prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)));
  }

  function addMedicineRow() {
    setRxMedicines((prev) => [...prev, { name: "", dosage: "", timing: "", duration: "" }]);
  }

  function removeMedicineRow(index: number) {
    setRxMedicines((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  }

  async function handleIssuePrescription(e: React.FormEvent) {
    e.preventDefault();
    const cleanedMeds = rxMedicines
      .map((m) => ({
        name: m.name.trim(),
        dosage: m.dosage.trim(),
        timing: m.timing.trim(),
        duration: m.duration.trim()
      }))
      .filter((m) => m.name && m.dosage && m.timing && m.duration);
    if (!rxPatientId || !rxDiagnosis.trim() || cleanedMeds.length === 0) {
      pushToast({
        tone: "error",
        title: "Incomplete Prescription",
        description: "Select a patient, enter diagnosis, and fill at least one complete medicine row."
      });
      return;
    }
    setIssuingRx(true);
    try {
      const res = await apiFetch<{ patient_code: string; patient_name: string }>("/admin/prescriptions", {
        method: "POST",
        body: JSON.stringify({
          patient_id: rxPatientId,
          appointment_id: rxAppointmentId || null,
          diagnosis: rxDiagnosis.trim(),
          medicines: cleanedMeds,
          external_therapy: rxExternalTherapy.trim() || null,
          pathya_advice: rxPathya.trim() || null,
          follow_up_date: rxFollowUp.trim() || null,
          doctor_notes: rxNotes.trim() || null,
          notify_patient_message: rxNotifyMessage
        })
      });
      setRxDiagnosis("");
      setRxAppointmentId("");
      setRxMedicines([{ name: "", dosage: "", timing: "", duration: "" }]);
      setRxExternalTherapy("");
      setRxPathya("");
      setRxFollowUp("");
      setRxNotes("");
      pushToast({
        tone: "success",
        title: "Digital Prescription Issued",
        description: `Encrypted PDF saved to ${res.patient_name} (${res.patient_code}) portal.`
      });
      const rxRes = await apiFetch<{ items: IssuedPrescriptionDTO[] }>("/admin/prescriptions");
      setPrescriptions(rxRes.items || []);
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Could Not Issue Prescription",
        description: err instanceof Error ? err.message : "Please verify prescription fields."
      });
    } finally {
      setIssuingRx(false);
    }
  }

  async function handleSyncSheets() {
    setSyncingSheets(true);
    try {
      const res = await apiFetch<{ synced: boolean; counts: Record<string, number> }>("/admin/sheets/sync", {
        method: "POST"
      });
      pushToast({
        tone: "success",
        title: "Google Sheets Synced",
        description: `Synced ${Object.values(res.counts).reduce((a, b) => a + b, 0)} rows across tabs.`
      });
      void loadData();
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Sync Failed",
        description: err instanceof Error ? err.message : "Could not sync to Google Sheets."
      });
    } finally {
      setSyncingSheets(false);
    }
  }

  async function handleDownloadTabCsv(tabName: string) {
    try {
      const token = getAccessToken();
      const res = await fetch(`${resolveApiBase()}/admin/sheets/export/${tabName.toLowerCase()}`, {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sampoorna-${tabName.toLowerCase()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      pushToast({ tone: "error", title: "CSV Export Failed" });
    }
  }

  async function handleLogout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setAccessToken(null);
    router.replace("/portal/login");
  }

  if (loading || !metrics) {
    return (
      <section className="container-clinical py-12 space-y-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </section>
    );
  }

  return (
    <section className="container-clinical py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2F0E8] px-3 py-1 text-xs font-semibold uppercase text-[#004E2A]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>RBAC Staff Console · {metrics.staff_role}</span>
          </span>
          <h1 className="mt-2 font-serif-display text-3xl font-semibold text-[#063D22]">
            {metrics.staff_name}
          </h1>
        </div>
        <Button variant="outline" size="sm" onClick={handleLogout}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign Out</span>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#3B5244]">Today&apos;s Appointments</p>
          <p className="mt-1 font-serif-display text-3xl font-semibold text-[#063D22]">
            {metrics.today_appointments}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#3B5244]">New Callbacks</p>
          <p className="mt-1 font-serif-display text-3xl font-semibold text-[#006737]">
            {metrics.new_callbacks}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#3B5244]">Callback Conversion</p>
          <p className="mt-1 font-serif-display text-3xl font-semibold text-[#F28D3D]">
            {metrics.callback_conversion_rate}%
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#3B5244]">Registered Patients</p>
          <p className="mt-1 font-serif-display text-3xl font-semibold text-[#063D22]">
            {metrics.total_patients}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["callbacks", "appointments", "prescriptions", "patients", "sheets", "audit"] as const)
          .filter((key) => {
            if (key === "callbacks") return metrics.staff_role === "admin" || metrics.staff_role === "receptionist";
            if (key === "prescriptions" || key === "patients") return metrics.staff_role === "admin" || metrics.staff_role === "doctor";
            if (key === "audit") return metrics.staff_role === "admin";
            return true;
          })
          .map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold capitalize cursor-pointer ${
              tab === key ? "bg-[#063D22] text-white" : "bg-white border border-[#063D22]/15 text-[#3B5244]"
            }`}
          >
            {key === "audit"
              ? "Audit Logs"
              : key === "patients"
                ? "Patients & Reports"
                : key === "prescriptions"
                  ? "Issue Prescription"
                  : key === "sheets"
                    ? "Google Sheets"
                    : key}
          </button>
        ))}
      </div>

      {tab === "callbacks" && (
        <div className="space-y-3">
          {callbacks.map((cb) => (
            <div key={cb.id} className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
              <div>
                <p className="font-semibold text-[#063D22]">{cb.name} · {cb.phone}</p>
                {cb.condition_note && <p className="text-xs text-[#3B5244]">{cb.condition_note}</p>}
              </div>
              <div className="flex gap-2">
                {(["new", "called", "closed"] as const).map((st) => (
                  <Button
                    key={st}
                    size="sm"
                    variant={cb.status === st ? "secondary" : "outline"}
                    onClick={() => updateCallbackStatus(cb.id, st)}
                  >
                    {st}
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "appointments" && (
        <div className="space-y-3">
          {appts.map((a) => (
            <div key={a.id} className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
              <div>
                <p className="font-semibold text-[#063D22]">
                  {a.reference_code} · {a.patient_name}
                </p>
                <p className="text-xs text-[#3B5244]">
                  {new Date(a.slot_start).toLocaleString("en-IN")} · {a.mode} · {a.status}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => updateApptStatus(a.id, "completed")}>
                  Complete
                </Button>
                <Button size="sm" variant="outline" onClick={() => updateApptStatus(a.id, "cancelled")}>
                  Cancel
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "prescriptions" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleIssuePrescription} className="surface-card rounded-2xl p-6 lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-display text-xl font-semibold text-[#063D22]">
                  Issue Digital Prescription
                </h2>
                <p className="text-xs text-[#3B5244]">
                  Generates an encrypted PDF prescription directly in the patient&apos;s My Care portal.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => applyRxTemplate("vitiligo")}>
                  Vitiligo Template
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => applyRxTemplate("psoriasis")}>
                  Skin Care Template
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="rx-patient" className="block text-sm font-medium text-[#063D22]">
                  Select Patient *
                </label>
                <select
                  id="rx-patient"
                  value={rxPatientId}
                  onChange={(e) => {
                    setRxPatientId(e.target.value);
                    setRxAppointmentId("");
                  }}
                  className="min-h-[46px] w-full rounded-xl border border-[#063D22]/15 bg-white px-3 text-sm"
                  required
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.patient_code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="rx-appt" className="block text-sm font-medium text-[#063D22]">
                  Linked Appointment (Optional)
                </label>
                <select
                  id="rx-appt"
                  value={rxAppointmentId}
                  onChange={(e) => setRxAppointmentId(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#063D22]/15 bg-white px-3 text-sm"
                >
                  <option value="">Standalone / Walk-in Prescription</option>
                  {appts
                    .filter((a) => !a.patient_id || a.patient_id === rxPatientId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.reference_code} · {new Date(a.slot_start).toLocaleDateString("en-IN")} ({a.status})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <Input
              label="Diagnosis / Condition Title *"
              placeholder="e.g., Shwitra (White Patch) Repigmentation Protocol"
              value={rxDiagnosis}
              onChange={(e) => setRxDiagnosis(e.target.value)}
              required
            />

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[#063D22]">Prescribed Medicines *</span>
                <Button type="button" size="sm" variant="outline" onClick={addMedicineRow}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Medicine</span>
                </Button>
              </div>
              <div className="space-y-2.5">
                {rxMedicines.map((med, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-[#063D22]/10 bg-[#FCFBF7] p-3 sm:grid-cols-12"
                  >
                    <input
                      type="text"
                      aria-label={`Medicine ${idx + 1} name`}
                      placeholder="Medicine name"
                      value={med.name}
                      onChange={(e) => updateMedicineRow(idx, "name", e.target.value)}
                      required
                      className="min-h-[40px] rounded-lg border border-[#063D22]/15 bg-white px-3 text-xs sm:col-span-4"
                    />
                    <input
                      type="text"
                      aria-label={`Medicine ${idx + 1} dosage`}
                      placeholder="Dosage (e.g. 1/2 tsp)"
                      value={med.dosage}
                      onChange={(e) => updateMedicineRow(idx, "dosage", e.target.value)}
                      required
                      className="min-h-[40px] rounded-lg border border-[#063D22]/15 bg-white px-3 text-xs sm:col-span-3"
                    />
                    <input
                      type="text"
                      aria-label={`Medicine ${idx + 1} timing`}
                      placeholder="Timing / Anupana"
                      value={med.timing}
                      onChange={(e) => updateMedicineRow(idx, "timing", e.target.value)}
                      required
                      className="min-h-[40px] rounded-lg border border-[#063D22]/15 bg-white px-3 text-xs sm:col-span-3"
                    />
                    <div className="flex items-center gap-1.5 sm:col-span-2">
                      <input
                        type="text"
                        aria-label={`Medicine ${idx + 1} duration`}
                        placeholder="Duration"
                        value={med.duration}
                        onChange={(e) => updateMedicineRow(idx, "duration", e.target.value)}
                        required
                        className="min-h-[40px] w-full rounded-lg border border-[#063D22]/15 bg-white px-2.5 text-xs"
                      />
                      {rxMedicines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMedicineRow(idx)}
                          aria-label={`Remove medicine ${idx + 1}`}
                          className="rounded-lg p-2 text-[#B42318] hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="rx-external" className="block text-sm font-medium text-[#063D22]">
                  External Lepa / Therapy Instructions
                </label>
                <textarea
                  id="rx-external"
                  rows={3}
                  placeholder="Application time, sunlight window, topical precautions..."
                  value={rxExternalTherapy}
                  onChange={(e) => setRxExternalTherapy(e.target.value)}
                  className="w-full rounded-xl border border-[#063D22]/15 bg-white p-3 text-sm text-[#063D22] focus:border-[#006737] focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="rx-pathya" className="block text-sm font-medium text-[#063D22]">
                  Pathya (Diet & Lifestyle Advice)
                </label>
                <textarea
                  id="rx-pathya"
                  rows={3}
                  placeholder="Recommended diet & foods to avoid..."
                  value={rxPathya}
                  onChange={(e) => setRxPathya(e.target.value)}
                  className="w-full rounded-xl border border-[#063D22]/15 bg-white p-3 text-sm text-[#063D22] focus:border-[#006737] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Follow-up Review Date"
                type="date"
                value={rxFollowUp}
                onChange={(e) => setRxFollowUp(e.target.value)}
              />
              <Input
                label="Additional Clinical Notes"
                placeholder="Optional note for patient"
                value={rxNotes}
                onChange={(e) => setRxNotes(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#3B5244] cursor-pointer">
              <input
                type="checkbox"
                checked={rxNotifyMessage}
                onChange={(e) => setRxNotifyMessage(e.target.checked)}
                className="accent-[#006737]"
              />
              <span>Also send prescription summary to patient&apos;s Portal Messages</span>
            </label>

            <Button type="submit" variant="secondary" isLoading={issuingRx}>
              <ClipboardPlus className="h-4 w-4" aria-hidden="true" />
              <span>Issue Digital Prescription (PDF)</span>
            </Button>
          </form>

          <div className="surface-card rounded-2xl p-6 lg:col-span-5 space-y-4">
            <h3 className="font-serif-display text-lg font-semibold text-[#063D22]">
              Recently Issued Prescriptions
            </h3>
            {prescriptions.length === 0 ? (
              <p className="text-sm text-[#3B5244]">No prescriptions issued yet.</p>
            ) : (
              <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
                {prescriptions.map((rx) => (
                  <div key={rx.id} className="rounded-xl border border-[#063D22]/10 bg-[#FCFBF7] p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#006737]">
                      <span>{rx.patient_code} · {rx.patient_name}</span>
                      <span>{new Date(rx.visit_date).toLocaleDateString("en-IN")}</span>
                    </div>
                    <p className="font-semibold text-sm text-[#063D22]">{rx.title}</p>
                    <p className="text-xs text-[#3B5244]">{rx.summary}</p>
                    <p className="text-[11px] text-[#3B5244]/80">Issued by {rx.doctor_name}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "patients" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="surface-card rounded-2xl p-6 lg:col-span-6 space-y-3">
            <h2 className="font-serif-display text-xl font-semibold text-[#063D22]">Registered Patients</h2>
            {patients.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-[#063D22]/10 p-3 text-sm">
                <div>
                  <p className="font-semibold text-[#063D22]">{p.name}</p>
                  <p className="text-xs text-[#3B5244]">{p.patient_code} · {p.phone}</p>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleUploadRecord} className="surface-card rounded-2xl p-6 lg:col-span-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold text-[#063D22]">Upload Encrypted Report</h2>
            <div className="space-y-1.5">
              <label htmlFor="adm-pt" className="block text-sm font-medium text-[#063D22]">Patient</label>
              <select
                id="adm-pt"
                value={recPatientId}
                onChange={(e) => setRecPatientId(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#063D22]/15 bg-white px-3 text-sm"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.patient_code} — {p.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="adm-rt" className="block text-sm font-medium text-[#063D22]">Record Type</label>
              <select
                id="adm-rt"
                value={recType}
                onChange={(e) => setRecType(e.target.value as "prescription" | "lab" | "visit")}
                className="min-h-[46px] w-full rounded-xl border border-[#063D22]/15 bg-white px-3 text-sm"
              >
                <option value="prescription">Prescription</option>
                <option value="lab">Lab Result</option>
                <option value="visit">Visit Summary</option>
              </select>
            </div>
            <Input label="Document Title" value={recTitle} onChange={(e) => setRecTitle(e.target.value)} required />
            <Input label="Clinical Summary" value={recSummary} onChange={(e) => setRecSummary(e.target.value)} required />
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => setRecFile(e.target.files?.[0] || null)}
              required
              className="block w-full text-xs text-[#3B5244]"
            />
            <Button type="submit" variant="secondary" isLoading={uploading}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Encrypt & Upload Report</span>
            </Button>
          </form>
        </div>
      )}

      {tab === "sheets" && (
        <div className="surface-card rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#006737]">
                <Table2 className="h-4 w-4" aria-hidden="true" />
                <span>Google Sheets Live Sync ({sheetsStatus?.mode || "mock"})</span>
              </div>
              <h2 className="font-serif-display text-xl font-semibold text-[#063D22]">
                Forms & Clinic Data Sheet Mirror
              </h2>
              <p className="text-xs text-[#3B5244]">
                Every Callback Request, Booking, and Patient Registration automatically appends to Google Sheets tabs
                {sheetsStatus?.owner_email ? ` (${sheetsStatus.owner_email})` : ""}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {sheetsStatus?.spreadsheet_id && (
                <a
                  href={`https://docs.google.com/spreadsheets/d/${sheetsStatus.spreadsheet_id}/edit`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="outline" size="sm">
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>Open Sheet</span>
                  </Button>
                </a>
              )}
              <Button variant="secondary" isLoading={syncingSheets} onClick={handleSyncSheets}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Sync All Data to Google Sheets</span>
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {(sheetsStatus?.tabs || ["Patients", "Callbacks", "Appointments", "Doctors", "Treatments", "Locations"]).map((tabName) => (
              <div key={tabName} className="flex items-center justify-between rounded-xl border border-[#063D22]/10 bg-[#FCFBF7] p-4">
                <div>
                  <p className="font-semibold text-[#063D22] text-sm">
                    {tabName === "Patients" ? "Patients Info" : tabName}
                  </p>
                  <p className="text-xs text-[#3B5244]">
                    {sheetsStatus?.mock_row_counts?.[tabName] ?? 0} synced rows
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => handleDownloadTabCsv(tabName)}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>CSV</span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="surface-card overflow-x-auto rounded-2xl p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#063D22]/10 text-[#3B5244]">
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Resource</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {audits.map((log) => (
                <tr key={log.id} className="border-b border-[#063D22]/5">
                  <td className="py-2 pr-4">{new Date(log.created_at).toLocaleString("en-IN")}</td>
                  <td className="py-2 pr-4 font-semibold text-[#063D22]">{log.action}</td>
                  <td className="py-2 pr-4">{log.actor_role}</td>
                  <td className="py-2 pr-4">{log.resource_type}</td>
                  <td className="py-2">{log.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

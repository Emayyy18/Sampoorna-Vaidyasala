"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, LogOut, RefreshCw, ShieldCheck, Table2, Upload } from "lucide-react";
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
  patient_name: string;
  mode: string;
  slot_start: string;
  status: string;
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
  spreadsheet_configured: boolean;
  tabs: string[];
  mock_row_counts: Record<string, number>;
}

export function AdminConsole() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [tab, setTab] = useState<"callbacks" | "appointments" | "patients" | "sheets" | "audit">("callbacks");
  const [callbacks, setCallbacks] = useState<AdminCallback[]>([]);
  const [appts, setAppts] = useState<AdminAppointment[]>([]);
  const [patients, setPatients] = useState<AdminPatient[]>([]);
  const [audits, setAudits] = useState<AuditEntry[]>([]);
  const [sheetsStatus, setSheetsStatus] = useState<SheetsStatus | null>(null);
  const [syncingSheets, setSyncingSheets] = useState(false);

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

      if (dash.staff_role === "admin" || dash.staff_role === "doctor") {
        const ptRes = await apiFetch<{ items: AdminPatient[] }>("/admin/patients");
        setPatients(ptRes.items || []);
        if (ptRes.items?.[0]) setRecPatientId(ptRes.items[0].id);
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
        {(["callbacks", "appointments", "patients", "sheets", "audit"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold capitalize cursor-pointer ${
              tab === key ? "bg-[#063D22] text-white" : "bg-white border border-[#063D22]/15 text-[#3B5244]"
            }`}
          >
            {key === "audit" ? "Audit Logs" : key === "patients" ? "Patients & Reports" : key === "sheets" ? "Google Sheets" : key}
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
            <Button variant="secondary" isLoading={syncingSheets} onClick={handleSyncSheets}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Sync All Data to Google Sheets</span>
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {(sheetsStatus?.tabs || ["Callbacks", "Appointments", "Patients", "Doctors", "Treatments", "Locations"]).map((tabName) => (
              <div key={tabName} className="flex items-center justify-between rounded-xl border border-[#063D22]/10 bg-[#FCFBF7] p-4">
                <div>
                  <p className="font-semibold text-[#063D22] text-sm">{tabName}</p>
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

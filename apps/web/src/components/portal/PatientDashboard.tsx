"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarPlus,
  Download,
  FileText,
  LogOut,
  MessageSquare,
  Send,
  ShieldAlert,
  Trash2,
  Video
} from "lucide-react";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";
import { apiFetch, getAccessToken, resolveApiOrigin, setAccessToken } from "@/lib/api-client";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

interface ProfileDTO {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  patient_code: string;
  preferred_language: "en" | "ta";
  consent_whatsapp_updates: boolean;
}

interface AppointmentDTO {
  id: string;
  reference_code: string;
  doctor_name: string | null;
  location_name: string | null;
  mode: "in_clinic" | "online";
  slot_start: string;
  slot_end: string;
  status: string;
  meeting_link?: string | null;
}

interface RecordDTO {
  id: string;
  record_type: "visit" | "prescription" | "lab";
  title: string;
  summary: string | null;
  doctor_name: string | null;
  visit_date: string;
}

interface MessageDTO {
  id: string;
  sender_role: string;
  subject: string;
  body: string;
  attachment_name?: string | null;
  created_at: string;
}

export function PatientDashboard({ locale }: { locale: Locale }) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [appointments, setAppointments] = useState<AppointmentDTO[]>([]);
  const [records, setRecords] = useState<RecordDTO[]>([]);
  const [messages, setMessages] = useState<MessageDTO[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Message composer
  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [msgFile, setMsgFile] = useState<File | null>(null);
  const [msgSending, setMsgSending] = useState(false);

  // Profile edit
  const [editName, setEditName] = useState("");
  const [consentWa, setConsentWa] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [me, appts, recs, msgs] = await Promise.all([
        apiFetch<ProfileDTO>("/me"),
        apiFetch<{ items: AppointmentDTO[] }>("/appointments/me"),
        apiFetch<{ items: RecordDTO[] }>("/me/records"),
        apiFetch<{ items: MessageDTO[] }>("/me/messages")
      ]);
      setProfile(me);
      setEditName(me.name);
      setConsentWa(me.consent_whatsapp_updates);
      setAppointments(appts.items || []);
      setRecords(recs.items || []);
      setMessages(msgs.items || []);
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
    void loadAll();
  }, [loadAll, router]);

  function isVideoJoinEnabled(slotStart: string, slotEnd: string): boolean {
    const now = Date.now();
    const startMs = new Date(slotStart).getTime();
    const endMs = new Date(slotEnd).getTime();
    return now >= startMs - 10 * 60 * 1000 && now <= endMs + 15 * 60 * 1000;
  }

  async function handleDownloadRecord(recordId: string) {
    setDownloadingId(recordId);
    try {
      const { signed_url } = await apiFetch<{ signed_url: string }>(
        `/me/records/${recordId}/download`
      );
      const apiOrigin = resolveApiOrigin();
      window.open(`${apiOrigin}${signed_url}`, "_blank", "noopener,noreferrer");
      pushToast({ tone: "success", title: "Secure Download Ready", description: "Signed URL expires in 60 seconds." });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Download Error",
        description: err instanceof Error ? err.message : "Could not download file."
      });
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleCancelAppointment(id: string) {
    try {
      await apiFetch(`/appointments/${id}`, { method: "DELETE" });
      setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status: "cancelled" } : a)));
      pushToast({ tone: "info", title: "Appointment Cancelled" });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Error",
        description: err instanceof Error ? err.message : "Unable to cancel."
      });
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (msgSubject.trim().length < 2 || msgBody.trim().length < 2) return;
    if (msgFile && msgFile.size > 10 * 1024 * 1024) {
      pushToast({ tone: "error", title: "File Too Large", description: "Attachments must be <= 10 MB." });
      return;
    }
    setMsgSending(true);
    try {
      const fd = new FormData();
      fd.append("subject", msgSubject.trim());
      fd.append("body", msgBody.trim());
      if (msgFile) fd.append("attachment", msgFile);
      await apiFetch("/me/messages", { method: "POST", body: fd });
      setMsgSubject("");
      setMsgBody("");
      setMsgFile(null);
      await loadAll();
      pushToast({ tone: "success", title: "Message Sent to Care Team" });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Message Failed",
        description: err instanceof Error ? err.message : "Could not send message."
      });
    } finally {
      setMsgSending(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/me", {
        method: "PATCH",
        body: JSON.stringify({ name: editName, consent_whatsapp_updates: consentWa })
      });
      pushToast({ tone: "success", title: "Profile & Consents Updated" });
      void loadAll();
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Update Failed",
        description: err instanceof Error ? err.message : "Error saving profile."
      });
    }
  }

  async function handleExportData() {
    try {
      const data = await apiFetch<Record<string, unknown>>("/me/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${profile?.patient_code || "patient"}-dpdp-export.json`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({ tone: "success", title: "DPDP Data Export Downloaded" });
    } catch {
      pushToast({ tone: "error", title: "Export Failed" });
    }
  }

  async function handleDeleteAccount() {
    if (!window.confirm("Are you sure you want to permanently anonymize and delete your portal account under DPDP rights?")) {
      return;
    }
    try {
      await apiFetch("/me", { method: "DELETE" });
      setAccessToken(null);
      router.replace("/");
    } catch {
      pushToast({ tone: "error", title: "Unable to delete account." });
    }
  }

  async function handleLogout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // Ignore error on logout cleanup
    }
    setAccessToken(null);
    router.replace("/portal/login");
  }

  if (loading || !profile) {
    return (
      <section className="container-clinical py-12 space-y-6">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </section>
    );
  }

  return (
    <div className="pb-16">
      {/* Calm Clinical Welcome Header */}
      <div className="bg-gradient-to-r from-[#004E2A] to-[#063D22] py-10 text-white">
        <div className="container-clinical flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#F28D3D] uppercase">
              My Care · {CLINIC_CONFIG.name}
            </p>
            <h1 className="mt-1 font-serif-display text-2xl font-semibold sm:text-3xl">
              {locale === "ta" ? `நல்வரவு, ${profile.name}!` : `Welcome back, ${profile.name}!`}
            </h1>
            <p className="mt-1 text-sm text-[#E2F0E8]">
              Patient ID: <strong>{profile.patient_code}</strong> · {profile.phone}
            </p>
          </div>

          <Button variant="outline" size="sm" onClick={handleLogout} className="border-white/30 bg-white/10 text-white hover:bg-white/20">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </Button>
        </div>
      </div>

      <div className="container-clinical -mt-5 space-y-10">
        {/* Quick Actions */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Link href="/book" className="surface-card flex items-center gap-4 rounded-2xl p-5 hover:border-[#006737]">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E2F0E8] text-[#006737]">
              <CalendarPlus className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="font-semibold text-[#063D22]">Book New Appointment</p>
              <p className="text-xs text-[#3B5244]">In-clinic or Online Video</p>
            </div>
          </Link>

          <a href="#portal-messages" className="surface-card flex items-center gap-4 rounded-2xl p-5 hover:border-[#006737]">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FDF1E4] text-[#F28D3D]">
              <MessageSquare className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="font-semibold text-[#063D22]">Message Doctor</p>
              <p className="text-xs text-[#3B5244]">Secure encrypted thread</p>
            </div>
          </a>

          <a href="#portal-records" className="surface-card flex items-center gap-4 rounded-2xl p-5 hover:border-[#006737]">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E2F0E8] text-[#063D22]">
              <FileText className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="font-semibold text-[#063D22]">Download Reports</p>
              <p className="text-xs text-[#3B5244]">Prescriptions & Lab PDFs</p>
            </div>
          </a>
        </div>

        {/* My Appointments */}
        <section className="space-y-4">
          <h2 className="font-serif-display text-2xl font-semibold text-[#063D22]">My Appointments</h2>
          {appointments.length === 0 ? (
            <p className="surface-card rounded-2xl p-6 text-sm text-[#3B5244]">No appointments scheduled yet.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {appointments.map((a) => {
                const canJoin = a.mode === "online" && a.status !== "cancelled" && isVideoJoinEnabled(a.slot_start, a.slot_end);
                return (
                  <div key={a.id} className="surface-card flex flex-col justify-between rounded-2xl p-5 space-y-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#006737]">{a.reference_code}</span>
                        <span className="rounded-full bg-[#E2F0E8] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#004E2A]">
                          {a.status}
                        </span>
                      </div>
                      <h3 className="mt-2 font-serif-display text-lg font-semibold text-[#063D22]">
                        {a.doctor_name || "Specialist Consultation"}
                      </h3>
                      <p className="text-xs text-[#3B5244]">
                        {new Date(a.slot_start).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · {a.mode === "online" ? "Online Video" : "In-clinic"}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {a.mode === "online" && a.meeting_link && a.status !== "cancelled" && (
                        <a
                          href={canJoin ? a.meeting_link : undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-disabled={!canJoin}
                          onClick={(e) => {
                            if (!canJoin) e.preventDefault();
                          }}
                        >
                          <Button variant="secondary" size="sm" disabled={!canJoin}>
                            <Video className="h-4 w-4" aria-hidden="true" />
                            <span>{canJoin ? "Join Video Call" : "Join opens 10m prior"}</span>
                          </Button>
                        </a>
                      )}
                      {a.status !== "cancelled" && (
                        <Button variant="outline" size="sm" onClick={() => handleCancelAppointment(a.id)}>
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Medical History & Signed PDF Downloads */}
        <section id="portal-records" className="space-y-4">
          <h2 className="font-serif-display text-2xl font-semibold text-[#063D22]">My Medical History</h2>
          <div className="space-y-3">
            {records.map((r) => (
              <div key={r.id} className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#006737]">
                    {r.record_type} · {new Date(r.visit_date).toLocaleDateString("en-IN")}
                  </span>
                  <h3 className="font-semibold text-[#063D22]">{r.title}</h3>
                  {r.summary && <p className="text-xs text-[#3B5244]">{r.summary}</p>}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  isLoading={downloadingId === r.id}
                  onClick={() => handleDownloadRecord(r.id)}
                >
                  <Download className="h-4 w-4 text-[#006737]" aria-hidden="true" />
                  <span>Download PDF</span>
                </Button>
              </div>
            ))}
          </div>
        </section>

        {/* Secure Messaging + DPDP Profile */}
        <div className="grid gap-8 lg:grid-cols-12">
          <section id="portal-messages" className="surface-card rounded-3xl p-6 lg:col-span-7 space-y-5">
            <h2 className="font-serif-display text-xl font-semibold text-[#063D22]">Message Doctor</h2>
            <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl p-4 text-sm ${
                    m.sender_role === "patient" ? "bg-[#F0F7F3] ml-6" : "bg-[#FDF1E4] mr-6"
                  }`}
                >
                  <div className="flex justify-between text-xs font-semibold text-[#006737]">
                    <span>{m.sender_role === "patient" ? "You" : "Sampoorna Care Team"}</span>
                    <span>{new Date(m.created_at).toLocaleDateString("en-IN")}</span>
                  </div>
                  <p className="mt-1 font-semibold text-[#063D22]">{m.subject}</p>
                  <p className="mt-1 text-xs text-[#3B5244]">{m.body}</p>
                  {m.attachment_name && (
                    <p className="mt-1.5 text-[11px] font-medium text-[#004E2A]">
                      Attachment: {m.attachment_name}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleSendMessage} className="space-y-3 border-t border-[#063D22]/10 pt-4">
              <Input
                label="Subject"
                placeholder="e.g. Question about Pathya chart"
                value={msgSubject}
                onChange={(e) => setMsgSubject(e.target.value)}
                required
              />
              <textarea
                rows={3}
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                placeholder="Write a message to your physician…"
                className="w-full rounded-xl border border-[#063D22]/15 bg-white p-3 text-sm"
                required
              />
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setMsgFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-[#3B5244]"
              />
              <Button type="submit" variant="secondary" isLoading={msgSending}>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Send Encrypted Message</span>
              </Button>
            </form>
          </section>

          <section className="surface-card rounded-3xl p-6 lg:col-span-5 space-y-5">
            <h2 className="font-serif-display text-xl font-semibold text-[#063D22]">
              Profile & DPDP Rights
            </h2>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <Input label="Full Name" value={editName} onChange={(e) => setEditName(e.target.value)} />
              <label className="flex items-center gap-2 text-xs text-[#3B5244] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentWa}
                  onChange={(e) => setConsentWa(e.target.checked)}
                  className="h-4 w-4 accent-[#006737]"
                />
                <span>Receive appointment reminders via WhatsApp / SMS</span>
              </label>
              <Button type="submit" variant="primary" size="sm">
                Save Preferences
              </Button>
            </form>

            <div className="space-y-2.5 border-t border-[#063D22]/10 pt-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#063D22]">
                <ShieldAlert className="h-4 w-4 text-[#006737]" aria-hidden="true" />
                <span>DPDP Data Control</span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Button variant="outline" size="sm" onClick={handleExportData}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download My Data</span>
                </Button>
                <Button variant="danger" size="sm" onClick={handleDeleteAccount}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Delete My Account</span>
                </Button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

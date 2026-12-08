"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Clock, PhoneCall } from "lucide-react";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

export function UrgentCallbackCard({ locale }: { locale: Locale }) {
  const t = useTranslations("callbackModal");
  const { pushToast } = useToast();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [secs, setSecs] = useState(15 * 60);

  useEffect(() => {
    if (!submitted) return;
    const id = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [submitted]);

  const formatSecs = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErr: { name?: string; phone?: string } = {};
    if (name.trim().length < 2) nextErr.name = t("nameError");
    const digits = phone.replace(/\D/g, "").replace(/^91/, "");
    if (!/^[6-9]\d{9}$/.test(digits)) nextErr.phone = t("phoneError");

    if (Object.keys(nextErr).length > 0) {
      setErrors(nextErr);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      await apiFetch("/callbacks", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          phone: `+91${digits}`,
          preferred_location_slug: "gudiyattam",
          website_url: honeypot
        })
      });
      setSubmitted(true);
      setSecs(15 * 60);
      pushToast({ tone: "success", title: t("successTitle"), description: t("successBody") });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Callback Request",
        description: err instanceof Error ? err.message : "Unable to submit right now."
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <aside className="rounded-3xl border-2 border-[#F28D3D]/45 bg-gradient-to-br from-[#006737] via-[#063D22] to-[#042A17] p-6 text-white shadow-xl sm:p-7">
      <div className="inline-flex items-center gap-2 rounded-full bg-[#F28D3D] px-3.5 py-1 text-xs font-bold text-[#063D22]">
        <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{locale === "ta" ? "அவசர அழைப்பு உதவி" : "Urgent Callback"}</span>
      </div>

      <h2 className="mt-4 font-serif-display text-2xl font-semibold text-white">
        {t("title")}
      </h2>
      <p className="mt-1.5 text-xs leading-relaxed text-[#E2F0E8]/85">{t("subtitle")}</p>

      {submitted ? (
        <div className="mt-6 rounded-2xl border border-white/15 bg-white/10 p-5 text-center">
          <CheckCircle2 className="mx-auto h-9 w-9 text-[#F28D3D]" aria-hidden="true" />
          <p className="mt-2 font-semibold text-white">{t("successTitle")}</p>
          <p className="mt-1 text-xs text-[#E2F0E8]">{t("successBody")}</p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#063D22] px-3.5 py-2 text-sm font-mono text-[#F28D3D]">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{formatSecs(secs)}</span>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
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
          <div className="space-y-1.5">
            <label htmlFor="urgent-name" className="block text-xs font-medium text-[#E2F0E8]">
              {t("nameLabel")} *
            </label>
            <input
              id="urgent-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("namePlaceholder")}
              className="min-h-[46px] w-full rounded-xl border border-white/20 bg-white px-4 text-sm text-[#063D22] focus:border-[#F28D3D] focus:outline-none"
            />
            {errors.name && <p className="text-xs text-[#FDBA74]">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="urgent-phone" className="block text-xs font-medium text-[#E2F0E8]">
              {t("phoneLabel")} *
            </label>
            <input
              id="urgent-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t("phonePlaceholder")}
              className="min-h-[46px] w-full rounded-xl border border-white/20 bg-white px-4 text-sm text-[#063D22] focus:border-[#F28D3D] focus:outline-none"
            />
            {errors.phone && <p className="text-xs text-[#FDBA74]">{errors.phone}</p>}
          </div>

          <Button type="submit" variant="brass" isLoading={submitting} className="w-full">
            {submitting ? t("submitting") : t("submit")}
          </Button>

          <p className="text-center text-[11px] text-[#E2F0E8]/75">
            {locale === "ta"
              ? `நேரடி உதவி: ${CLINIC_CONFIG.supportPhone}`
              : `Direct Helpline: ${CLINIC_CONFIG.supportPhone} · 04171-229016`}
          </p>
        </form>
      )}
    </aside>
  );
}

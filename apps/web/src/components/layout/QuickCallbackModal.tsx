"use client";

import React, { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Clock, PhoneCall, X } from "lucide-react";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

interface QuickCallbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function QuickCallbackModal({ isOpen, onClose }: QuickCallbackModalProps) {
  const t = useTranslations("callbackModal");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;
  const { pushToast } = useToast();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [locationSlug, setLocationSlug] = useState<string>("gudiyattam");
  const [conditionNote, setConditionNote] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [countdownSecs, setCountdownSecs] = useState(15 * 60);

  useEffect(() => {
    if (!submitted) return;
    const timer = setInterval(() => {
      setCountdownSecs((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [submitted]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const formatCountdown = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: { name?: string; phone?: string } = {};
    if (name.trim().length < 2) nextErrors.name = t("nameError");
    const digits = phone.replace(/\D/g, "").replace(/^91/, "");
    if (!/^[6-9]\d{9}$/.test(digits)) nextErrors.phone = t("phoneError");

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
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
          preferred_location_slug: locationSlug,
          condition_note: conditionNote.trim() || undefined,
          website_url: honeypot
        })
      });

      setSubmitted(true);
      setCountdownSecs(15 * 60);
      pushToast({
        tone: "success",
        title: t("successTitle"),
        description: t("successBody")
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: tc("requestCallback"),
        description: err instanceof Error ? err.message : "Please try again or call our clinic desk."
      });
    } finally {
      setSubmitting(false);
    }
  }

  function resetAndClose() {
    setSubmitted(false);
    setName("");
    setPhone("");
    setConditionNote("");
    setErrors({});
    onClose();
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="callback-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={resetAndClose}
            className="fixed inset-0 bg-[#063D22]/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#063D22]/15 bg-[#FCFBF7] p-6 shadow-[0_28px_60px_-15px_rgba(6,61,34,0.35)] sm:p-7"
          >
            <button
              type="button"
              onClick={resetAndClose}
              aria-label={tc("close")}
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl text-[#3B5244] hover:bg-[#E2F0E8]/60 hover:text-[#063D22]"
            >
              <X className="h-5 w-5" />
            </button>

            {submitted ? (
              <div className="py-4 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E2F0E8] text-[#006737]">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h2 id="callback-modal-title" className="font-serif-display text-2xl font-semibold text-[#063D22]">
                  {t("successTitle")}
                </h2>
                <p className="mt-2 text-sm text-[#3B5244]">{t("successBody")}</p>
                <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#006737]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#063D22]">
                  <Clock className="h-4 w-4 text-[#006737]" aria-hidden="true" />
                  <span>{t("countdownLabel")}:</span>
                  <span className="font-mono text-[#006737]">{formatCountdown(countdownSecs)}</span>
                </div>
                <Button onClick={resetAndClose} variant="primary" className="mt-6 w-full">
                  {tc("close")}
                </Button>
              </div>
            ) : (
              <div>
                <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#E2F0E8] px-3 py-1 text-xs font-semibold text-[#004E2A]">
                  <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>15 Min Care Desk</span>
                </div>
                <h2 id="callback-modal-title" className="font-serif-display text-2xl font-semibold text-[#063D22]">
                  {t("title")}
                </h2>
                <p className="mt-1.5 text-sm text-[#3B5244]">{t("subtitle")}</p>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                  {/* Honeypot field for basic bot protection */}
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

                  <Input
                    label={t("nameLabel")}
                    placeholder={t("namePlaceholder")}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    error={errors.name}
                    required
                  />

                  <Input
                    label={t("phoneLabel")}
                    placeholder={t("phonePlaceholder")}
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    error={errors.phone}
                    required
                  />

                  <div className="space-y-1.5">
                    <label htmlFor="cb-location" className="block text-sm font-medium text-[#063D22]">
                      {t("locationLabel")}
                    </label>
                    <select
                      id="cb-location"
                      value={locationSlug}
                      onChange={(e) => setLocationSlug(e.target.value)}
                      className="min-h-[46px] w-full rounded-xl border border-[#063D22]/15 bg-white px-4 text-sm text-[#063D22] focus:border-[#006737] focus:outline-none"
                    >
                      {CLINIC_CONFIG.locations.map((loc) => (
                        <option key={loc.slug} value={loc.slug}>
                          {loc.name[locale]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Input
                    label={t("conditionLabel")}
                    placeholder={t("conditionPlaceholder")}
                    value={conditionNote}
                    onChange={(e) => setConditionNote(e.target.value)}
                  />

                  <Button type="submit" variant="brass" isLoading={submitting} className="w-full">
                    {submitting ? t("submitting") : t("submit")}
                  </Button>
                </form>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

import React from "react";
import { setRequestLocale } from "next-intl/server";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;

  return (
    <section className="container-clinical py-14 sm:py-20">
      <div className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-[#063D22]/10 bg-white p-8 shadow-[var(--shadow-soft)] sm:p-10">
        <h1 className="font-serif-display text-3xl font-semibold text-[#063D22]">
          {loc === "ta" ? "தனியுரிமை மற்றும் DPDP தரவுப் பாதுகாப்புக் கொள்கை" : "Privacy Policy & DPDP Health Data Notice"}
        </h1>
        <p className="text-sm leading-relaxed text-[#3B5244]">
          {CLINIC_CONFIG.name} processes appointment details, clinical notes, prescriptions, and laboratory reports in strict accordance with India&apos;s Digital Personal Data Protection (DPDP) Act. Sensitive medical records are encrypted at rest, accessed only via authenticated role-based controls, and audited on every read or download.
        </p>
        <div className="space-y-3 text-sm text-[#3B5244]">
          <h2 className="font-serif-display text-xl font-semibold text-[#063D22]">
            {loc === "ta" ? "உங்கள் உரிமைகள்" : "Your Patient Data Rights"}
          </h2>
          <p>
            You may review, export a machine-readable copy of your personal data, manage communication consents, or request account erasure directly inside the My Care Patient Portal or by writing to {CLINIC_CONFIG.supportEmail}.
          </p>
        </div>
      </div>
    </section>
  );
}

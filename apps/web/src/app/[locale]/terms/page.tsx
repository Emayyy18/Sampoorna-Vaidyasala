import React from "react";
import { setRequestLocale } from "next-intl/server";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";

export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;

  return (
    <section className="container-clinical py-14 sm:py-20">
      <div className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-[#063D22]/10 bg-white p-8 shadow-[var(--shadow-soft)] sm:p-10">
        <h1 className="font-serif-display text-3xl font-semibold text-[#063D22]">
          {loc === "ta" ? "விதிமுறைகள் மற்றும் மருத்துவ அறிவிப்பு" : "Terms of Use & Clinical Disclaimer"}
        </h1>
        <p className="text-sm leading-relaxed text-[#3B5244]">
          {CLINIC_CONFIG.medicalDisclaimer[loc]}
        </p>
        <div className="rounded-xl border border-[#A62B2B]/20 bg-[#FDF1E4] p-4 text-sm font-medium text-[#063D22]">
          {CLINIC_CONFIG.emergencyNotice[loc]}
        </div>
        <p className="text-sm leading-relaxed text-[#3B5244]">
          Clinical photographs are never published without explicit documented patient consent. Testimonials displayed during site setup are labeled as sample stories until verified patient reviews are enabled.
        </p>
      </div>
    </section>
  );
}

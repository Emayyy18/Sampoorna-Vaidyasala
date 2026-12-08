import React from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/config/clinic";
import { fetchPublicTreatments } from "@/lib/clinic-data";
import { TreatmentsCatalog } from "@/components/treatments/TreatmentsCatalog";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "ta" ? "தோல் & வெண்புள்ளி சிகிச்சைகள்" : "Skin & White Patch Treatments",
    description:
      locale === "ta"
        ? "சம்பூர்ண வைத்தியசாலையில் வெண்புள்ளி, சொரியாசிஸ், எக்ஸிமா மற்றும் முடி பராமரிப்பு சிகிச்சைகள்."
        : "Evidence-based Ayurvedic & dermatological care for Vitiligo (Shwitra), Psoriasis, Eczema, Acne & Scalp disorders."
  };
}

export default async function TreatmentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;
  const treatments = await fetchPublicTreatments();

  return (
    <section className="container-clinical py-14 sm:py-18">
      <div className="max-w-3xl space-y-3 pb-10">
        <span className="inline-flex rounded-full bg-[#E2F0E8] px-3.5 py-1 text-xs font-semibold tracking-wider text-[#004E2A] uppercase">
          {loc === "ta" ? "சிறப்பு மருத்துவப் பிரிவுகள்" : "Clinical Dermatology Catalog"}
        </span>
        <h1 className="font-serif-display text-[length:var(--text-3xl)] font-semibold text-[#063D22]">
          {loc === "ta"
            ? "வெண்புள்ளி மற்றும் நாள்பட்ட தோல் சிகிச்சைகள்"
            : "Specialized Skin, White Patch & Scalp Treatments"}
        </h1>
        <p className="text-base text-[#3B5244]">
          {loc === "ta"
            ? "உங்கள் தோல் பிரச்சனையின் மூல காரணத்தைக் கண்டறிந்து, தனிப்பயன் மூலிகை மருந்துகள் மற்றும் பத்திய உணவு வழிகாட்டுதலுடன் கூடிய சிகிச்சைகள்."
            : "Every protocol combines Dosha diagnostics, in-house pure herbal preparations, external therapies, and Pathya dietary guidance."}
        </p>
      </div>

      <TreatmentsCatalog treatments={treatments} locale={loc} />
    </section>
  );
}

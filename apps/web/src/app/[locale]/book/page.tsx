import React from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/config/clinic";
import {
  fetchPublicDoctors,
  fetchPublicLocations,
  fetchPublicTreatments
} from "@/lib/clinic-data";
import { BookingWizard } from "@/components/booking/BookingWizard";
import { UrgentCallbackCard } from "@/components/booking/UrgentCallbackCard";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "ta" ? "மருத்துவ ஆலோசனை முன்பதிவு" : "Book Consultation & Urgent Callback"
  };
}

export default async function BookPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ doctor?: string; treatment?: string }>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;

  const [locations, doctors, treatments] = await Promise.all([
    fetchPublicLocations(),
    fetchPublicDoctors(),
    fetchPublicTreatments()
  ]);

  return (
    <section className="container-clinical py-12 sm:py-16">
      <div className="max-w-3xl space-y-2.5 pb-10">
        <span className="inline-flex rounded-full bg-[#E2F0E8] px-3.5 py-1 text-xs font-semibold tracking-wider text-[#004E2A] uppercase">
          {loc === "ta" ? "நேரடி & வீடியோ முன்பதிவு" : "Instant Slot Reservation"}
        </span>
        <h1 className="font-serif-display text-[length:var(--text-3xl)] font-semibold text-[#063D22]">
          {loc === "ta" ? "மருத்துவ ஆலோசனை முன்பதிவு" : "Book Your Dermatology Consultation"}
        </h1>
        <p className="text-base text-[#3B5244]">
          {loc === "ta"
            ? "பாக்கம் (குடியாத்தம்) நேரடி மருத்துவமனை அல்லது ஆன்லைன் வீடியோ ஆலோசனையைத் தேர்ந்தெடுக்கவும்."
            : "Reserve a live slot at Pakkam, Gudiyattam or connect online via video consultation."}
        </p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <BookingWizard
            locale={loc}
            locations={locations}
            doctors={doctors}
            treatments={treatments}
            initialDoctorId={sp.doctor}
            initialTreatmentSlug={sp.treatment}
          />
        </div>
        <div className="lg:col-span-4 lg:sticky lg:top-24">
          <UrgentCallbackCard locale={loc} />
        </div>
      </div>
    </section>
  );
}

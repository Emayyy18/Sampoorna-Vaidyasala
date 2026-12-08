import React from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/config/clinic";
import { fetchPublicDoctors, fetchPublicLocations } from "@/lib/clinic-data";
import { DoctorsDirectory } from "@/components/doctors/DoctorsDirectory";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "ta" ? "எங்கள் தோல் மருத்துவ நிபுணர்கள்" : "Our Specialist Physicians",
    description:
      "Meet Vaidyar N. Ramesh Naidu (34+ years), Dr. R. Mohan BAMS (Reg. No. 2364/A), and our specialist dermatology care team."
  };
}

export default async function DoctorsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;

  const [doctors, locations] = await Promise.all([
    fetchPublicDoctors(),
    fetchPublicLocations()
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": doctors.map((d) => ({
      "@type": "Physician",
      name: d.name_en,
      medicalSpecialty: d.specialty_en,
      description: d.bio_en
    }))
  };

  return (
    <section className="container-clinical py-14 sm:py-18">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="max-w-3xl space-y-3 pb-10">
        <span className="inline-flex rounded-full bg-[#E2F0E8] px-3.5 py-1 text-xs font-semibold tracking-wider text-[#004E2A] uppercase">
          {loc === "ta" ? "மருத்துவக் குழு" : "Specialists & Vaidyars"}
        </span>
        <h1 className="font-serif-display text-[length:var(--text-3xl)] font-semibold text-[#063D22]">
          {loc === "ta"
            ? "சம்பூர்ண வைத்தியசாலை தோல் மருத்துவ நிபுணர்கள்"
            : "Meet Our Ayurvedic & Dermatology Specialists"}
        </h1>
        <p className="text-base text-[#3B5244]">
          {loc === "ta"
            ? "பாக்கம் (குடியாத்தம்) நேரடி மருத்துவமனை மற்றும் ஆன்லைன் வீடியோ ஆலோசனைகளில் அனுபவம் வாய்ந்த நிபுணர்கள்."
            : "Consult in person at Pakkam, Gudiyattam or connect via video/audio consultation from anywhere."}
        </p>
      </div>

      <DoctorsDirectory doctors={doctors} locations={locations} locale={loc} />
    </section>
  );
}

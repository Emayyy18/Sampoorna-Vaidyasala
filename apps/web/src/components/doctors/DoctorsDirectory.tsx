"use client";

import React from "react";
import { Award, CalendarCheck2, CheckCircle2, Clock, Languages, Phone } from "lucide-react";
import type { Locale } from "@/config/clinic";
import type { DoctorDTO, LocationDTO } from "@/lib/clinic-data";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { ClinicalImageSlot } from "@/components/ui/ClinicalImageSlot";

export function DoctorsDirectory({
  doctors,
  locations,
  locale
}: {
  doctors: DoctorDTO[];
  locations: LocationDTO[];
  locale: Locale;
}) {
  const mainLocation = locations[0];

  return (
    <div className="space-y-8">
      {doctors.map((doc) => {
        const expertiseList = doc.expertise?.length
          ? doc.expertise
          : [
              "Shwitra (Vitiligo) Root Care",
              "Pancha-Karma detoxification",
              "Bhrajaka-Pitta restorations",
              "Leucoderma scar therapy"
            ];

        return (
          <article
            key={doc.id}
            className="surface-card grid items-center gap-8 rounded-3xl border-t-4 border-t-[#006737] p-6 sm:p-9 lg:grid-cols-12"
          >
            <div className="space-y-3 lg:col-span-4">
              <div className="rounded-2xl bg-gradient-to-br from-[#006737] via-[#063D22]/35 to-[#F28D3D] p-[3px] shadow-lg">
                <ClinicalImageSlot
                  src={doc.photo_url}
                  alt={locale === "ta" ? doc.name_ta : doc.name_en}
                  title={locale === "ta" ? doc.name_ta : doc.name_en}
                  variant="doctor"
                  aspectClass="aspect-[4/4.6]"
                  className="border-0 shadow-none"
                />
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E2F0E8] px-3 py-1 text-xs font-semibold text-[#004E2A]">
                  <Award className="h-3.5 w-3.5 text-[#006737]" aria-hidden="true" />
                  <span>Ayurvedic Dermatology</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F28D3D] px-3 py-1 text-xs font-bold text-[#063D22]">
                  <span>{doc.experience_years >= 30 ? "Since 1992" : "Experienced"}</span>
                </span>
              </div>
            </div>

            <div className="space-y-5 lg:col-span-8">
              <div className="space-y-1.5">
                <h2 className="font-serif-display text-2xl font-semibold text-[#063D22] sm:text-3xl">
                  {locale === "ta" ? doc.name_ta : doc.name_en}
                </h2>
                {doc.registration_no && (
                  <p className="text-sm font-bold text-[#063D22]">{doc.registration_no}</p>
                )}
                <p className="text-sm font-semibold text-[#006737]">{doc.credentials}</p>
              </div>

              <p className="text-sm leading-relaxed text-[#3B5244] sm:text-base">
                {locale === "ta" ? doc.bio_ta : doc.bio_en}
              </p>

              <div className="rounded-2xl border border-[#063D22]/10 bg-[#FCFBF7] p-5">
                <p className="text-xs font-bold tracking-wider text-[#063D22] uppercase">
                  Primary Consultation Expertise:
                </p>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {expertiseList.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-sm text-[#3B5244]">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#006737]" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#063D22]/10 pt-4">
                <Link href={`/book?doctor=${doc.id}`}>
                  <Button variant="secondary" size="lg">
                    <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {locale === "ta"
                        ? `${doc.name_ta} உடன் நேரம் பதிவு செய்க`
                        : `Book Consultation with ${doc.name_en.split(",")[0]}`}
                    </span>
                  </Button>
                </Link>

                <div className="space-y-1 text-xs text-[#3B5244]">
                  <p className="font-semibold text-[#063D22] flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#006737]" aria-hidden="true" />
                    <span>{doc.timings_label || "Available for clinic consultation · Mon - Sun"}</span>
                  </p>
                  <p className="flex items-center gap-3">
                    {mainLocation && (
                      <span>{locale === "ta" ? mainLocation.name_ta : mainLocation.name_en}</span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Languages className="h-3.5 w-3.5 text-[#006737]" aria-hidden="true" />
                      <span>{doc.languages.map((l) => l.toUpperCase()).join(" · ")}</span>
                    </span>
                    <a
                      href={doc.slug.includes("ramesh") ? "tel:+919865415652" : "tel:+919025957054"}
                      className="inline-flex items-center gap-1 font-semibold text-[#006737] hover:underline"
                    >
                      <Phone className="h-3 w-3" aria-hidden="true" />
                      <span>{doc.slug.includes("ramesh") ? "98654 15652" : "90259 57054"}</span>
                    </a>
                  </p>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

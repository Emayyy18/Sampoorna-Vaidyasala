import React from "react";
import { ArrowRight, Award, CheckCircle2, Clock, Phone } from "lucide-react";
import type { Locale } from "@/config/clinic";
import type { DoctorDTO } from "@/lib/clinic-data";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { ClinicalImageSlot } from "@/components/ui/ClinicalImageSlot";

export function DoctorsShowcase({
  doctors,
  locale
}: {
  doctors: DoctorDTO[];
  locale: Locale;
}) {
  const featured = doctors.slice(0, 2);

  return (
    <section className="container-clinical py-16 sm:py-22">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2.5">
          <span className="inline-flex rounded-full bg-[#E2F0E8] px-3.5 py-1 text-xs font-semibold tracking-wider text-[#004E2A] uppercase">
            {locale === "ta" ? "எங்கள் தலைமை மருத்துவர்கள்" : "Chief & Consultant Physicians"}
          </span>
          <h2 className="font-serif-display text-[length:var(--text-2xl)] font-semibold text-[#063D22]">
            {locale === "ta"
              ? "அனுபவம் வாய்ந்த ஆயுர்வேத தோல் நிபுணர்கள்"
              : "Guided by Over Three Decades of Clinical Mastery"}
          </h2>
        </div>

        <Link href="/doctors">
          <Button variant="outline" size="sm">
            <span>{locale === "ta" ? "மருத்துவர் விவரங்கள்" : "View Full Profiles"}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {featured.map((doc, idx) => {
          const expertiseList = doc.expertise?.length
            ? doc.expertise
            : [
                "Shwitra (Vitiligo) Root Care",
                "Pancha-Karma detoxification",
                "Bhrajaka-Pitta restorations",
                "Leucoderma scar therapy"
              ];
          const isSaffronLead = idx % 2 === 1;

          return (
            <article
              key={doc.id}
              className={`surface-card flex flex-col justify-between overflow-hidden rounded-3xl border-t-4 p-6 sm:p-7 ${
                isSaffronLead ? "border-t-[#F28D3D]" : "border-t-[#006737]"
              }`}
            >
              <div>
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  <div className="w-full sm:w-44 shrink-0 space-y-2.5">
                    <div className="rounded-2xl bg-gradient-to-br from-[#006737] via-[#063D22]/40 to-[#F28D3D] p-[3px] shadow-md">
                      <ClinicalImageSlot
                        src={doc.photo_url}
                        alt={locale === "ta" ? doc.name_ta : doc.name_en}
                        title={locale === "ta" ? doc.name_ta : doc.name_en}
                        variant="doctor"
                        aspectClass="aspect-[4/4.6]"
                        className="border-0 shadow-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E2F0E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#004E2A]">
                        Ayurvedic Dermatology
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F28D3D] px-2.5 py-0.5 text-[11px] font-bold text-[#063D22]">
                        <Award className="h-3 w-3 text-[#063D22]" aria-hidden="true" />
                        <span>{doc.experience_years >= 30 ? "Since 1992" : "Experienced"}</span>
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {doc.registration_no && (
                      <span className="inline-flex rounded-full bg-[#E2F0E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#004E2A]">
                        {doc.registration_no}
                      </span>
                    )}
                    <h3 className="font-serif-display text-xl font-semibold text-[#063D22]">
                      {locale === "ta" ? doc.name_ta : doc.name_en}
                    </h3>
                    <p className="text-xs font-semibold text-[#006737]">{doc.credentials}</p>
                    <p className="text-sm leading-relaxed text-[#3B5244]">
                      {locale === "ta" ? doc.bio_ta : doc.bio_en}
                    </p>
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-[#006737]/15 bg-gradient-to-br from-[#F0F7F3] to-[#FDF1E4]/75 p-4">
                  <p className="text-[11px] font-bold tracking-wider text-[#063D22] uppercase">
                    Primary Consultation Expertise:
                  </p>
                  <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {expertiseList.map((item) => (
                      <li key={item} className="flex items-center gap-2 text-xs text-[#3B5244]">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#006737]" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#063D22]/10 pt-4">
                <div className="space-y-1 text-xs text-[#3B5244]">
                  <p className="inline-flex items-center gap-1.5 font-medium text-[#063D22]">
                    <Clock className="h-3.5 w-3.5 text-[#006737]" aria-hidden="true" />
                    <span>{doc.timings_label || "Mon - Sun · 9:00 AM – 8:00 PM"}</span>
                  </p>
                  <a
                    href={doc.slug.includes("ramesh") ? "tel:+919865415652" : "tel:+919025957054"}
                    className="flex items-center gap-1.5 font-semibold text-[#006737] hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#F28D3D]" aria-hidden="true" />
                    <span>{doc.slug.includes("ramesh") ? "98654 15652" : "90259 57054"}</span>
                  </a>
                </div>
                <Link href={`/book?doctor=${doc.id}`}>
                  <Button variant="secondary" size="sm">
                    {locale === "ta" ? "நேரம் பதிவு செய்க" : "Book Consultation"}
                  </Button>
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

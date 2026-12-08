"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Award, ChevronLeft, ChevronRight, Quote } from "lucide-react";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";

const SAMPLE_TESTIMONIALS = [
  {
    id: "st-1",
    patient: "R. Sundar · Gudiyattam",
    condition: { en: "Vitiligo (Early Patch Care)", ta: "வெண்புள்ளி (ஆரம்ப நிலை)" },
    quote: {
      en: "After following Vaidyar Ramesh Naidu's herbal Lepa and strict Pathya food guidance for five months, my cheek patches stabilized and began repigmenting steadily.",
      ta: "வைத்தியர் ரமேஷ் நாயுடு அவர்களின் மூலிகை லேபம் மற்றும் பத்திய உணவு முறையை 5 மாதங்கள் பின்பற்றியதில் வெண்புள்ளிகள் விரிவடைவது நின்று இயற்கை நிறம் திரும்பியது."
    }
  },
  {
    id: "st-2",
    patient: "L. Priya · Vellore",
    condition: { en: "Online Video Consultation", ta: "ஆன்லைன் வீடியோ ஆலோசனை" },
    quote: {
      en: "Dr. Mohan BAMS reviewed my photos over video call and arranged herbal medicine courier directly to our home with clear morning sunlight instructions.",
      ta: "மரு. மோகன் BAMS வீடியோ அழைப்பில் என் சரும நிலையைப் பரிசோதித்து, வீட்டிற்கே மூலிகை மருந்துகளைக் கூரியர் மூலம் அனுப்பி வழிகாட்டினார்."
    }
  },
  {
    id: "st-3",
    patient: "M. Karthikeyan · Chennai",
    condition: { en: "Chronic Scalp Psoriasis", ta: "நாள்பட்ட தலைச்சரும சொரியாசிஸ்" },
    quote: {
      en: "Decades of scaling calmed without steroid dependency thanks to internal Rakta Shodhana herbs and the compassionate clinic follow-up desk.",
      ta: "ஸ்டீராய்டு மருந்துகள் இன்றி ரத்த சுத்திகரிப்பு மூலிகைகள் மூலம் என் நாள்பட்ட சொரியாசிஸ் அரிப்பு மற்றும் செதில்கள் முழுமையாகக் குறைந்தன."
    }
  }
];

export function AwardsAndTestimonials() {
  const locale = useLocale() as Locale;
  const tc = useTranslations("common");
  const [idx, setIdx] = useState(0);

  const active = SAMPLE_TESTIMONIALS[idx];

  return (
    <section className="bg-[#063D22] py-16 text-white sm:py-22">
      <div className="container-clinical space-y-16">
        {/* Real Mayan Awards 2011, 2016, 2017 */}
        <div>
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F28D3D] px-3.5 py-1 text-xs font-bold tracking-wider text-[#063D22] uppercase">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === "ta" ? "அங்கீகாரங்கள் & விருதுகள்" : "State & International Honours"}</span>
            </span>
            <h2 className="font-serif-display text-[length:var(--text-2xl)] font-semibold text-white">
              {locale === "ta"
                ? "ஆயுர்வேத மருத்துவச் சேவைக்கான மயன் விருதுகள்"
                : "Recognized for Three Decades of Ayurvedic Service"}
            </h2>
          </div>

          <div className="mt-9 grid gap-6 md:grid-cols-3">
            {CLINIC_CONFIG.awards.map((award) => (
              <div
                key={award.id}
                className="overflow-hidden rounded-2xl border border-[#F28D3D]/30 bg-white/[0.04] transition-transform duration-300 hover:-translate-y-1 hover:border-[#F28D3D]/60"
              >
                <div className="relative aspect-[16/10] w-full bg-[#0B542F]">
                  <Image
                    src={award.image}
                    alt={`${award.title[locale]} ${award.year}`}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover"
                  />
                  <span className="absolute left-3 top-3 rounded-full bg-[#F28D3D] px-3 py-1 text-xs font-bold text-[#063D22] shadow-sm">
                    {award.year}
                  </span>
                </div>
                <div className="p-5 space-y-2">
                  <h3 className="font-serif-display text-lg font-semibold text-white">
                    {award.title[locale]}
                  </h3>
                  <p className="text-xs font-medium text-[#F28D3D]">{award.presenter[locale]}</p>
                  <p className="text-xs leading-relaxed text-[#E2F0E8]/85">
                    {award.description[locale]}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sample Testimonials Carousel (clearly flagged as sample until real verified reviews are added) */}
        <div className="rounded-3xl border border-[#F28D3D]/35 border-l-4 border-l-[#F28D3D] bg-gradient-to-r from-[#F28D3D]/15 via-white/[0.05] to-white/[0.03] p-6 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex rounded-full border border-[#F28D3D]/50 bg-[#F28D3D]/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#FDF1E4]">
                {tc("sampleBadge")}
              </span>
              <h2 className="mt-3 font-serif-display text-2xl font-semibold text-white">
                {locale === "ta" ? "நோயாளிகளின் சிகிச்சை அனுபவங்கள்" : "Patient Care Stories"}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIdx((i) => (i - 1 + SAMPLE_TESTIMONIALS.length) % SAMPLE_TESTIMONIALS.length)}
                aria-label="Previous story"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 text-white hover:bg-white/10 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setIdx((i) => (i + 1) % SAMPLE_TESTIMONIALS.length)}
                aria-label="Next story"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 text-white hover:bg-white/10 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="mt-6 flex items-start gap-4">
            <Quote className="mt-1 h-8 w-8 shrink-0 text-[#F28D3D]" aria-hidden="true" />
            <div>
              <p className="text-base leading-relaxed text-[#FDF1E4] sm:text-lg">
                &ldquo;{active.quote[locale]}&rdquo;
              </p>
              <p className="mt-4 text-sm font-semibold text-white">
                {active.patient} ·{" "}
                <span className="text-[#F28D3D]">{active.condition[locale]}</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

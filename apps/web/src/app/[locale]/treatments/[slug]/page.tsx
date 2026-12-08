import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ArrowLeft, CalendarCheck2, CheckCircle2, Clock } from "lucide-react";
import type { Locale } from "@/config/clinic";
import { fetchTreatmentDetail, getTreatmentTitle } from "@/lib/clinic-data";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { ClinicalImageSlot } from "@/components/ui/ClinicalImageSlot";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = (locale === "ta" ? "ta" : "en") as Locale;
  const data = await fetchTreatmentDetail(slug);
  if (!data) return { title: "Treatment Not Found" };
  const tr = data.treatment.translations[loc] || data.treatment.translations.en;
  return {
    title: tr.title,
    description: tr.subtitle
  };
}

export default async function TreatmentDetailPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;

  const data = await fetchTreatmentDetail(slug);
  if (!data) notFound();

  const { treatment, related } = data;
  const tr = treatment.translations[loc] || treatment.translations.en;

  return (
    <section className="container-clinical py-12 sm:py-16">
      <Link
        href="/treatments"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#006737] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{loc === "ta" ? "அனைத்து சிகிச்சைகள்" : "Back to Treatments"}</span>
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          <div className="space-y-3">
            <h1 className="font-serif-display text-[length:var(--text-3xl)] font-semibold text-[#063D22]">
              {tr.title}
            </h1>
            <p className="text-lg font-medium text-[#006737]">{tr.subtitle}</p>
            <div className="prose max-w-none text-base leading-relaxed text-[#3B5244]">
              <p>{tr.overview.replace(/<[^>]+>/g, "")}</p>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            {tr.symptoms.length > 0 && (
              <div className="surface-card rounded-2xl p-6">
                <h2 className="font-serif-display text-lg font-semibold text-[#063D22]">
                  {loc === "ta" ? "பொதுவான அறிகுறிகள்" : "Key Symptoms"}
                </h2>
                <ul className="mt-3 space-y-2 text-sm text-[#3B5244]">
                  {tr.symptoms.map((s) => (
                    <li key={s} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#006737]" aria-hidden="true" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tr.causes.length > 0 && (
              <div className="surface-card rounded-2xl p-6">
                <h2 className="font-serif-display text-lg font-semibold text-[#063D22]">
                  {loc === "ta" ? "மூல காரணங்கள்" : "Underlying Causes"}
                </h2>
                <ul className="mt-3 space-y-2 text-sm text-[#3B5244]">
                  {tr.causes.map((c) => (
                    <li key={c} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F28D3D]" aria-hidden="true" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {tr.options.length > 0 && (
            <div className="surface-card rounded-2xl p-6">
              <h2 className="font-serif-display text-xl font-semibold text-[#063D22]">
                {loc === "ta" ? "சிகிச்சை முறைகள்" : "Therapeutic Options"}
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {tr.options.map((opt) => (
                  <li
                    key={opt}
                    className="flex items-start gap-2.5 rounded-xl bg-[#F0F7F3] p-3.5 text-sm font-medium text-[#063D22]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#006737]" aria-hidden="true" />
                    <span>{opt}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tr.faqs.length > 0 && (
            <div className="space-y-4">
              <h2 className="font-serif-display text-xl font-semibold text-[#063D22]">
                {loc === "ta" ? "சிகிச்சை குறித்த கேள்விகள்" : "Treatment FAQs"}
              </h2>
              <div className="space-y-3">
                {tr.faqs.map((faq) => (
                  <div key={faq.question} className="surface-card rounded-2xl p-5">
                    <h3 className="font-semibold text-[#063D22]">{faq.question}</h3>
                    <p className="mt-1.5 text-sm text-[#3B5244]">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Sidebar CTA */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="surface-card sticky top-24 space-y-5 rounded-3xl p-6">
            <ClinicalImageSlot
              src={treatment.image_url}
              alt={tr.title}
              title={tr.title}
              subtitle={loc === "ta" ? "சிறப்பு சிகிச்சை" : "Specialist Protocol"}
              variant="botanical"
            />
            <div className="flex items-start gap-3 rounded-xl bg-[#FDF1E4] p-4">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#F28D3D]" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#063D22]">
                  {loc === "ta" ? "சிகிச்சை கால அளவு" : "Typical Duration"}
                </p>
                <p className="mt-0.5 text-sm text-[#3B5244]">{tr.duration}</p>
              </div>
            </div>
            <Link href={`/book?treatment=${treatment.slug}`} className="block">
              <Button variant="brass" size="lg" className="w-full">
                <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
                <span>
                  {loc === "ta" ? "இந்த சிகிச்சைக்கு நேரம் பதிவு செய்க" : "Book Consultation"}
                </span>
              </Button>
            </Link>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <div className="mt-16 border-t border-[#063D22]/10 pt-10">
          <h2 className="font-serif-display text-2xl font-semibold text-[#063D22]">
            {loc === "ta" ? "தொடர்புடைய சிகிச்சைகள்" : "Related Protocols"}
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.slug}
                href={`/treatments/${r.slug}`}
                className="surface-card rounded-2xl p-5 hover:border-[#006737]/40"
              >
                <h3 className="font-serif-display text-lg font-semibold text-[#063D22]">
                  {getTreatmentTitle(r, loc)}
                </h3>
                <p className="mt-1.5 text-xs text-[#3B5244]">
                  {(r.translations[loc] || r.translations.en).subtitle}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

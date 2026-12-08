import React from "react";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, CalendarCheck2, PhoneCall, ShieldCheck } from "lucide-react";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";
import { CLINIC_FAQS, fetchPublicDoctors, fetchPublicTreatments } from "@/lib/clinic-data";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { OrganicDivider } from "@/components/ui/OrganicDivider";
import { TreatmentIcon } from "@/components/icons/DermatologyIcons";
import { StatsStrip } from "@/components/home/StatsStrip";
import { CareTimeline } from "@/components/home/CareTimeline";
import { DoctorsShowcase } from "@/components/home/DoctorsShowcase";
import { AwardsAndTestimonials } from "@/components/home/AwardsAndTestimonials";
import { FaqAccordion } from "@/components/home/FaqAccordion";
import { HeroMotionWrapper, HeroStaggerLine } from "@/components/home/HeroMotion";
import { TiltCard } from "@/components/ui/TiltCard";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;
  const t = await getTranslations("homePreview");
  const tc = await getTranslations("common");

  const [allTreatments, doctors] = await Promise.all([
    fetchPublicTreatments(),
    fetchPublicDoctors()
  ]);

  const featuredConditions = allTreatments.filter((tr) => tr.is_featured).slice(0, 6);

  const stats = [
    { target: 80000, suffix: "+", label: t("statPatientsLabel") },
    { target: 100000, suffix: "+", label: t("statBenefitedLabel") },
    { target: 34, suffix: "+", label: t("statExperienceLabel") },
    { staticValue: "Since 1992", label: t("statSuccessLabel") }
  ];

  // JSON-LD Structured Data (MedicalClinic + FAQPage)
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "MedicalClinic",
        name: CLINIC_CONFIG.name,
        url: CLINIC_CONFIG.siteUrl,
        telephone: CLINIC_CONFIG.supportPhone,
        email: CLINIC_CONFIG.supportEmail,
        foundingDate: "1992",
        medicalSpecialty: "Dermatology",
        address: {
          "@type": "PostalAddress",
          streetAddress: "P.O. Pakkam, Near Vaideeshwaran Temple",
          addressLocality: "Gudiyattam",
          addressRegion: "Tamil Nadu",
          postalCode: "632601",
          addressCountry: "IN"
        },
        openingHours: "Mo-Su 09:00-20:00"
      },
      {
        "@type": "FAQPage",
        mainEntity: CLINIC_FAQS.map((faq) => ({
          "@type": "Question",
          name: faq.q[loc],
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.a[loc]
          }
        }))
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Asymmetric Editorial Hero */}
      <HeroMotionWrapper>
        <section className="relative overflow-hidden bg-gradient-to-br from-[#005B30] via-[#063D22] to-[#042916] text-white">
          <div
            data-parallax-orb
            className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#006737]/45 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -left-20 bottom-10 h-72 w-72 rounded-full bg-[#F28D3D]/24 blur-3xl"
            aria-hidden="true"
          />
          <div className="container-clinical relative grid items-center gap-10 py-14 lg:grid-cols-12 lg:py-20">
            <div className="space-y-6 lg:col-span-7">
              <HeroStaggerLine delay={0}>
                <span className="inline-flex items-center gap-2 rounded-full border border-[#F28D3D]/70 bg-[#F28D3D]/20 px-4 py-1.5 text-xs font-semibold tracking-wide text-[#FFE6CF]">
                  <ShieldCheck className="h-4 w-4 text-[#FF904D]" aria-hidden="true" />
                  <span>{t("eyebrow")}</span>
                </span>
              </HeroStaggerLine>

              <HeroStaggerLine delay={0.08}>
                <h1 className="font-serif-display text-[length:var(--text-3xl)] font-semibold leading-[1.12] text-white">
                  {t("heroTitle")}
                </h1>
              </HeroStaggerLine>

              <HeroStaggerLine delay={0.16}>
                <p className="max-w-2xl text-[length:var(--text-lg)] leading-relaxed text-[#E2F0E8]/90">
                  {t("heroSubtitle")}
                </p>
              </HeroStaggerLine>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link href="/book">
                <Button variant="brass" size="lg">
                  <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
                  <span>{tc("bookAppointment")}</span>
                </Button>
              </Link>
              <a href="tel:+919025957054">
                <Button
                  variant="outline"
                  size="lg"
                  className="!border-[#F28D3D]/80 !bg-[#063D22]/75 !text-white hover:!bg-[#006737] hover:!border-[#F28D3D]"
                >
                  <PhoneCall className="h-4 w-4 text-[#F28D3D]" aria-hidden="true" />
                  <span>90259 57054</span>
                </Button>
              </a>
            </div>

            <StatsStrip items={stats} />
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-gradient-to-br from-[#006737] via-[#063D22] to-[#F28D3D] p-1.5 shadow-2xl">
              <div className="relative flex aspect-[4/4.4] flex-col items-center justify-between overflow-hidden rounded-[calc(1.5rem-4px)] bg-gradient-to-br from-[#FCFBF7] via-[#FFF6EC] to-[#E2F0E8] p-7 text-center sm:p-9">
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F28D3D]/18 blur-2xl"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute inset-6 rounded-full border border-dashed border-[#006737]/15"
                  aria-hidden="true"
                />

                <span className="relative z-10 inline-flex items-center gap-2 rounded-full border border-[#F28D3D]/45 bg-[#FDF1E4] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#C25E14] uppercase">
                  <span className="h-2 w-2 rounded-full bg-[#006737]" aria-hidden="true" />
                  <span>{loc === "ta" ? "1992 முதல் · பாக்கம், குடியாத்தம்" : "Est. 1992 · Pakkam, Gudiyattam"}</span>
                </span>

                <div className="relative z-10 my-4 h-56 w-56 sm:h-64 sm:w-64">
                  <Image
                    src={CLINIC_CONFIG.logoSlotPath}
                    alt={`${CLINIC_CONFIG.name} official emblem`}
                    fill
                    priority
                    sizes="(max-width: 768px) 240px, 280px"
                    className="object-contain drop-shadow-[0_12px_24px_rgba(6,61,34,0.12)]"
                  />
                </div>

                <div className="relative z-10 space-y-1">
                  <p className="font-serif-display text-xl font-semibold text-[#063D22] sm:text-2xl">
                    {loc === "ta" ? CLINIC_CONFIG.tamilName : CLINIC_CONFIG.name}
                  </p>
                  <p className="text-[11px] font-bold tracking-wider text-[#006737] uppercase">
                    {CLINIC_CONFIG.subtitle[loc]}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
        <OrganicDivider fill="#FCFBF7" />
      </section>
      </HeroMotionWrapper>

      {/* Clinically Specialized Section */}
      <section className="container-clinical py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex rounded-full border border-[#F28D3D]/40 bg-[#FDF1E4] px-3.5 py-1 text-xs font-semibold tracking-wider text-[#C25E14] uppercase">
              {loc === "ta" ? "சிறப்பு ஆயுர்வேத சிகிச்சைகள்" : "Specialized Herbal Care"}
            </span>
            <h2 className="font-serif-display text-[length:var(--text-2xl)] font-semibold text-[#063D22]">
              {t("sectionTitle")}
            </h2>
            <p className="text-base text-[#3B5244]">{t("sectionLead")}</p>
          </div>
          <Link href="/treatments">
            <Button variant="brass" size="sm">
              <span>{tc("viewAll")}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredConditions.map((item, idx) => {
            const tr = item.translations[loc] || item.translations.en;
            const isSaffronAccent = idx % 2 === 1;
            return (
              <TiltCard key={item.slug} className="h-full">
                <Link
                  href={`/treatments/${item.slug}`}
                  className={`surface-card group flex h-full flex-col justify-between rounded-2xl border-t-4 p-6 transition-all duration-300 hover:shadow-[var(--shadow-elevated)] ${
                    isSaffronAccent
                      ? "border-t-[#F28D3D] bg-gradient-to-b from-[#FFF8F0] to-white hover:border-[#F28D3D]"
                      : "border-t-[#006737] bg-gradient-to-b from-[#F5FAF7] to-white hover:border-[#006737]"
                  }`}
                >
                  <div>
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
                        isSaffronAccent
                          ? "bg-[#F28D3D] text-[#063D22] group-hover:bg-[#DE7B2E]"
                          : "bg-[#E2F0E8] text-[#006737] group-hover:bg-[#006737] group-hover:text-white"
                      }`}
                    >
                      <TreatmentIcon iconKey={item.icon_key} className="h-6 w-6" />
                    </div>
                    <h3 className="mt-5 font-serif-display text-xl font-semibold text-[#063D22]">
                      {tr.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#3B5244]">{tr.subtitle}</p>
                  </div>
                  <span
                    className={`mt-6 inline-flex items-center gap-1.5 text-sm font-semibold ${
                      isSaffronAccent ? "text-[#C25E14]" : "text-[#006737]"
                    }`}
                  >
                    <span>{tc("learnMore")}</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </Link>
              </TiltCard>
            );
          })}
        </div>
      </section>

      <CareTimeline />
      <DoctorsShowcase doctors={doctors} locale={loc} />
      <AwardsAndTestimonials />
      <FaqAccordion />

      {/* Final CTA Band */}
      <section className="container-clinical pb-20">
        <div className="relative overflow-hidden rounded-3xl border-2 border-[#F28D3D]/60 bg-gradient-to-r from-[#006737] via-[#0B542F] to-[#D97224] p-8 text-white shadow-2xl sm:p-12">
          <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-[#F28D3D]/25 blur-3xl" aria-hidden="true" />
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2.5">
              <h2 className="font-serif-display text-2xl font-semibold sm:text-3xl">
                {loc === "ta"
                  ? "நேரடி அல்லது ஆன்லைன் ஆலோசனையை இன்றே பதிவு செய்யுங்கள்"
                  : "Begin Your Personalized Skin Recovery Journey Today"}
              </h2>
              <p className="text-sm text-[#E2F0E8]/90 sm:text-base">
                {loc === "ta"
                  ? "குடியாத்தம் (பாக்கம்) மையத்தில் நேரடியாகவோ அல்லது தமிழ்நாடு முழுவதும் வீடியோ அழைப்பு மூலமாகவோ ஆலோசனை பெறுங்கள்."
                  : "Visit our heritage Pakkam, Gudiyattam centre (Mon–Sun 9 AM – 8 PM) or schedule an online video/audio consultation from anywhere in India."}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/book">
                <Button variant="brass" size="lg">
                  {tc("bookAppointment")}
                </Button>
              </Link>
              <Link href="/portal/login">
                <Button
                  variant="outline"
                  size="lg"
                  className="!border-white/40 !bg-[#063D22]/60 !text-white hover:!bg-[#006737]"
                >
                  {tc("patientLogin")}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

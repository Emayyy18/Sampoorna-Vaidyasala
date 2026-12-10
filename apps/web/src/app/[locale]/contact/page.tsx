import React from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Bus, Clock, ExternalLink, Mail, MapPin, Phone, Train } from "lucide-react";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "ta" ? "தொடர்பு & முகவரி" : "Contact & Directions",
    description:
      "Visit Sampoorna Vaidyasala in Pakkam, Gudiyattam (near Vaideeshwaran Temple), or call +91 90259 57054 / 04171-229016."
  };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;
  const mainBranch = CLINIC_CONFIG.locations[0];

  return (
    <section className="container-clinical py-14 sm:py-18 space-y-12">
      <div className="max-w-3xl space-y-3">
        <span className="inline-flex rounded-full bg-[#E2F0E8] px-3.5 py-1 text-xs font-semibold tracking-wider text-[#004E2A] uppercase">
          {loc === "ta" ? "நேரடி உதவி & வழித்தடம்" : "Visit & Direct Helplines"}
        </span>
        <h1 className="font-serif-display text-[length:var(--text-3xl)] font-semibold text-[#063D22]">
          {loc === "ta" ? "சம்பூர்ண வைத்தியசாலை — தொடர்பு & முகவரி" : "Contact & Clinic Directions"}
        </h1>
        <p className="text-base text-[#3B5244]">
          {loc === "ta"
            ? "நேரடி வருகையைத் திட்டமிடுங்கள் அல்லது எங்கள் உதவி எண்களைத் தொடர்பு கொள்ளுங்கள்."
            : "Plan your visit to Pakkam, Gudiyattam or reach our direct clinical helplines."}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold text-[#063D22]">
              {mainBranch.name[loc]}
            </h2>
            <p className="flex items-start gap-2.5 text-sm text-[#3B5244]">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#006737]" aria-hidden="true" />
              <span>{mainBranch.address[loc]}</span>
            </p>
            <p className="flex items-center gap-2.5 text-sm text-[#3B5244]">
              <Clock className="h-5 w-5 shrink-0 text-[#F28D3D]" aria-hidden="true" />
              <span>{mainBranch.hours[loc]}</span>
            </p>
            <a
              href={mainBranch.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex"
            >
              <Button variant="secondary" size="sm">
                <span>{loc === "ta" ? "கூகுள் மேப்ஸில் வழி காண்க" : "Get Directions on Google Maps"}</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Button>
            </a>
          </div>

          <div className="surface-card rounded-3xl p-6 space-y-3">
            <h3 className="font-serif-display text-lg font-semibold text-[#063D22]">
              {loc === "ta" ? "நேரடி தொலைபேசி எண்கள்" : "Direct Helpdesk Dialers"}
            </h3>
            <div className="space-y-2.5">
              {CLINIC_CONFIG.phoneLines.map((line) => (
                <a
                  key={line.raw}
                  href={`tel:${line.raw}`}
                  className="flex items-center justify-between rounded-xl border border-[#063D22]/10 bg-[#FCFBF7] px-4 py-3 text-sm transition-colors hover:border-[#006737]"
                >
                  <span className="text-[#3B5244]">{line.label[loc]}</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#063D22]">
                    <Phone className="h-3.5 w-3.5 text-[#006737]" aria-hidden="true" />
                    <span>{line.display}</span>
                  </span>
                </a>
              ))}
              <a
                href={`mailto:${CLINIC_CONFIG.supportEmail}`}
                className="flex items-center justify-between rounded-xl border border-[#063D22]/10 bg-[#FCFBF7] px-4 py-3 text-sm transition-colors hover:border-[#006737]"
              >
                <span className="text-[#3B5244]">{loc === "ta" ? "மின்னஞ்சல் (Gmail)" : "Clinic Email"}</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#063D22]">
                  <Mail className="h-3.5 w-3.5 text-[#F28D3D]" aria-hidden="true" />
                  <span>{CLINIC_CONFIG.supportEmail}</span>
                </span>
              </a>
            </div>
          </div>

          <div className="surface-card rounded-3xl p-6 space-y-3">
            <h3 className="font-serif-display text-lg font-semibold text-[#063D22]">
              {loc === "ta" ? "பயண வழிகாட்டி" : "How to Reach Pakkam, Gudiyattam"}
            </h3>
            <div className="flex items-start gap-3 text-sm text-[#3B5244]">
              <Bus className="mt-0.5 h-5 w-5 shrink-0 text-[#006737]" aria-hidden="true" />
              <p>
                {loc === "ta"
                  ? "குடியாத்தம் பேருந்து நிலையத்திலிருந்து பாக்கத்திற்குத் தினசரி அடிக்கடி பேருந்துகள் மற்றும் ஆட்டோக்கள் உள்ளன."
                  : "By Bus: Frequent daily buses connect Gudiyattam Bus Stand to Pakkam; auto-rickshaws are readily available."}
              </p>
            </div>
            <div className="flex items-start gap-3 text-sm text-[#3B5244]">
              <Train className="mt-0.5 h-5 w-5 shrink-0 text-[#F28D3D]" aria-hidden="true" />
              <p>
                {loc === "ta"
                  ? "அருகிலுள்ள ரயில் நிலையங்கள்: குடியாத்தம் (GYM) மற்றும் காட்பாடி சந்திப்பு (KPD)."
                  : "By Train: Gudiyattam (GYM) and Katpadi Junction (KPD) are the nearest railway stations."}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="surface-card overflow-hidden rounded-3xl">
            <iframe
              title="Sampoorna Vaidyasala Location Map"
              src={mainBranch.mapsEmbedUrl}
              className="h-[420px] w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          <div className="rounded-3xl bg-[#063D22] p-7 text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-serif-display text-xl font-semibold">
                {loc === "ta" ? "முன்கூட்டியே நேரம் பதிவு செய்ய வேண்டுமா?" : "Need a Confirmed Consultation Slot?"}
              </h3>
              <p className="mt-1 text-sm text-[#E2F0E8]/85">
                {loc === "ta"
                  ? "இரண்டு எளிய படிகளில் நேரடி அல்லது ஆன்லைன் ஆலோசனை பதிவு செய்யுங்கள்."
                  : "Reserve an in-clinic visit or online video slot in under a minute."}
              </p>
            </div>
            <Link href="/book">
              <Button variant="brass" size="lg">
                {loc === "ta" ? "முன்பதிவு செய்க" : "Book Appointment"}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

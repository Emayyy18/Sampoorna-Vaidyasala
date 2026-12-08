import React from "react";
import Image from "next/image";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { CheckCircle2, Leaf, ShieldCheck } from "lucide-react";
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
    title: locale === "ta" ? "எங்களைப் பற்றி" : "About Sampoorna Vaidyasala",
    description:
      "34+ years of Ayurvedic white-patch (Vitiligo / Shwitra) & chronic skin care heritage in Pakkam, Gudiyattam since 1992."
  };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;

  const pillars = [
    {
      en: "Natural & Safe Ayurvedic Treatment rooted in classical Shwitra texts",
      ta: "பண்டைய ஸ்வித்ரா நூல்களின் அடிப்படையிலான பாதுகாப்பான ஆயுர்வேத சிகிச்சை"
    },
    {
      en: "Authentic Western Ghats roots & freshly ground herbal preparations",
      ta: "மேற்குத் தொடர்ச்சி மலை மூலிகைகள் கொண்டு தயாரிக்கப்படும் தூய மருந்துகள்"
    },
    {
      en: "Personalized Pathya dietary blueprints avoiding incompatible foods",
      ta: "பொருந்தாத உணவுகளைத் தவிர்க்கும் தனிப்பயன் பத்திய உணவு வழிகாட்டுதல்"
    },
    {
      en: "Long-term relapse prevention & accessible video follow-ups",
      ta: "நோய் மீளாதபடி தொடர் கண்காணிப்பு மற்றும் வீடியோ ஆலோசனை வசதி"
    }
  ];

  return (
    <section className="container-clinical py-14 sm:py-18 space-y-16">
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#E2F0E8] px-3.5 py-1 text-xs font-semibold tracking-wider text-[#004E2A] uppercase">
            <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loc === "ta" ? "1992 முதல் பாரம்பரிய மருத்துவம்" : "Trusted Ayurvedic Care Since 1992"}</span>
          </span>
          <h1 className="font-serif-display text-[length:var(--text-3xl)] font-semibold text-[#063D22]">
            {loc === "ta"
              ? "பாக்கம், குடியாத்தத்தில் சம்பூர்ண வைத்தியசாலை"
              : "Sampoorna Vaidyasala in Pakkam, Gudiyattam"}
          </h1>
          <p className="text-base leading-relaxed text-[#3B5244]">
            {loc === "ta"
              ? "1989-ல் குருமார்கள் வைத்தியர் ஸ்ரீ ஜொல்லார்பிரசாத் மற்றும் வைத்தியர் ஸ்ரீ ஷ்யாம் ஆகியோரின் வழிகாட்டுதலில் தொடங்கி, 1992 முதல் வைத்தியர் என். ரமேஷ் நாயுடு மற்றும் மரு. ஆர். மோகன் (BAMS, பதிவு எண்: 2364/A) ஆகியோர் தமிழ்நாடு, கேரளா, ஆந்திரா மற்றும் கர்நாடகா முழுவதிலுமிருந்து வரும் ஆயிரக்கணக்கான நோயாளிகளுக்கு வெண்புள்ளி மற்றும் நாள்பட்ட தோல் நோய்களுக்கு சிகிச்சை அளித்து வருகின்றனர்."
              : "Beginning his clinical journey in 1989 under revered gurus Vaidyar Sri Jollarprasath and Vaidyar Sri Shyam, Vaidyar N. Ramesh Naidu established Sampoorna Vaidyasala's dedicated white-patch practice in 1992. Together with Dr. R. Mohan, BAMS (Reg. No. 2364/A), the centre serves patients from across Tamil Nadu, Kerala, Andhra Pradesh, Karnataka, and beyond."}
          </p>

          <ul className="grid gap-3 pt-2 sm:grid-cols-2">
            {pillars.map((p) => (
              <li key={p.en} className="surface-card flex items-start gap-2.5 rounded-2xl p-4 text-sm text-[#063D22]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#006737]" aria-hidden="true" />
                <span>{p[loc]}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link href="/book">
              <Button variant="brass" size="lg">
                {loc === "ta" ? "நேரம் பதிவு செய்க" : "Schedule a Consultation"}
              </Button>
            </Link>
            <Link href="/doctors">
              <Button variant="outline" size="lg">
                {loc === "ta" ? "மருத்துவர்களைச் சந்திக்க" : "Meet Our Physicians"}
              </Button>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="relative aspect-[4/4.2] overflow-hidden rounded-3xl border border-[#063D22]/10 shadow-xl">
            <Image
              src="/images/clinic/clinic-banner.jpg"
              alt="Ayurvedic herbal preparations at Sampoorna Vaidyasala"
              fill
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover"
            />
          </div>
          <div className="surface-card flex items-center gap-3 rounded-2xl p-4 text-xs text-[#3B5244]">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#006737]" aria-hidden="true" />
            <span>
              {loc === "ta"
                ? "வைதீஸ்வரன் கோவில் அருகில், பாக்கம், குடியாத்தம் — திங்கள் முதல் ஞாயிறு வரை காலை 9:00 – இரவு 8:00."
                : "Situated near the historic Vaideeshwaran Temple, P.O. Pakkam, Gudiyattam — open Mon–Sun 9:00 AM – 8:00 PM."}
            </span>
          </div>
        </div>
      </div>

      {/* Awards Row */}
      <div className="space-y-6">
        <h2 className="font-serif-display text-2xl font-semibold text-[#063D22]">
          {loc === "ta" ? "விருதுகள் & அங்கீகாரம்" : "Mayan Awards & State Honours"}
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          {CLINIC_CONFIG.awards.map((award) => (
            <div key={award.id} className="surface-card overflow-hidden rounded-2xl">
              <div className="relative aspect-[16/10]">
                <Image
                  src={award.image}
                  alt={award.title[loc]}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover"
                />
              </div>
              <div className="p-5 space-y-1.5">
                <span className="text-xs font-bold text-[#F28D3D]">{award.year}</span>
                <h3 className="font-serif-display text-lg font-semibold text-[#063D22]">
                  {award.title[loc]}
                </h3>
                <p className="text-xs font-medium text-[#006737]">{award.presenter[loc]}</p>
                <p className="text-xs text-[#3B5244]">{award.description[loc]}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

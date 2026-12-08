"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import { MapPin, PhoneCall, Globe } from "lucide-react";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";
import { Link, usePathname } from "@/i18n/navigation";

interface UtilityBarProps {
  onOpenCallback: () => void;
}

export function UtilityBar({ onOpenCallback }: UtilityBarProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("utilityBar");
  const tc = useTranslations("common");
  const pathname = usePathname();

  const nextLocale: Locale = locale === "en" ? "ta" : "en";

  return (
    <div className="bg-[#063D22] text-xs text-[#E2F0E8]">
      <div className="container-clinical flex min-h-[38px] flex-wrap items-center justify-between gap-2 py-1.5">
        <div className="flex items-center gap-4">
          <span className="font-medium tracking-wide text-white">
            {CLINIC_CONFIG.tagline[locale]}
          </span>
          <span className="hidden items-center gap-1.5 text-[#E2F0E8]/85 md:inline-flex">
            <MapPin className="h-3.5 w-3.5 text-[#F28D3D]" aria-hidden="true" />
            <span>
              {tc("chennai")} · {tc("madurai")} · {tc("coimbatore")}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onOpenCallback}
            className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full bg-[#F28D3D] px-3 py-0.5 font-semibold text-[#063D22] transition-colors hover:bg-[#FF904D] cursor-pointer"
          >
            <PhoneCall className="h-3.5 w-3.5 text-[#063D22]" aria-hidden="true" />
            <span>{tc("requestCallback")}</span>
          </button>

          <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />

          <Link
            href={pathname || "/"}
            locale={nextLocale}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-semibold text-white transition-colors hover:border-[#F28D3D] hover:bg-white/15 cursor-pointer"
            aria-label={locale === "en" ? "Switch language to Tamil" : "Switch language to English"}
          >
            <Globe className="h-3 w-3 text-[#F28D3D]" aria-hidden="true" />
            <span>{locale === "en" ? `${t("switchToTamil")} / EN` : `EN / ${t("switchToTamil")}`}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

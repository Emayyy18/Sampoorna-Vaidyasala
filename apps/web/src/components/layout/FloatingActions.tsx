"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import { MessageCircle, PhoneCall } from "lucide-react";
import { getWhatsAppUrl, type Locale } from "@/config/clinic";
import { Button } from "@/components/ui/Button";

export function BottomCTAStrip({ onOpenCallback }: { onOpenCallback: () => void }) {
  const t = useTranslations("bottomCta");

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-t-[#F28D3D] bg-[#063D22]/95 py-2.5 text-white backdrop-blur-md">
      <div className="container-clinical flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-[#FDF1E4] sm:text-sm">{t("prompt")}</p>
        <Button onClick={onOpenCallback} variant="brass" size="sm" className="shrink-0">
          <PhoneCall className="h-4 w-4" aria-hidden="true" />
          <span>{t("action")}</span>
        </Button>
      </div>
    </div>
  );
}

export function FloatingActions({ onOpenCallback }: { onOpenCallback: () => void }) {
  const t = useTranslations("floating");
  const locale = useLocale() as Locale;

  return (
    <div className="fixed bottom-18 right-4 z-30 flex flex-col items-end gap-2.5 sm:right-6">
      <button
        type="button"
        onClick={onOpenCallback}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#063D22]/15 bg-gradient-to-r from-[#F28D3D] to-[#FF904D] px-4 py-2 text-xs font-semibold text-[#063D22] shadow-[0_14px_30px_-10px_rgba(242,141,61,0.6)] transition-transform hover:-translate-y-0.5 cursor-pointer"
      >
        <PhoneCall className="h-4 w-4 text-[#063D22]" aria-hidden="true" />
        <span className="hidden sm:inline">{t("urgentHelp")}</span>
        <span className="sm:hidden">15m Callback</span>
      </button>

      <a
        href={getWhatsAppUrl(locale)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("whatsappLabel")}
        className="group relative flex h-12 w-12 items-center justify-center rounded-full bg-[#006737] text-white shadow-[0_14px_30px_-8px_rgba(0,103,55,0.5)] transition-transform hover:scale-105"
      >
        <span className="absolute inset-0 animate-ping rounded-full bg-[#006737]/30 group-hover:animate-none" aria-hidden="true" />
        <MessageCircle className="relative h-6 w-6" aria-hidden="true" />
      </a>
    </div>
  );
}

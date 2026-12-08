"use client";

import React, { useState } from "react";
import { useLocale } from "next-intl";
import { ChevronDown } from "lucide-react";
import type { Locale } from "@/config/clinic";
import { CLINIC_FAQS } from "@/lib/clinic-data";

export function FaqAccordion() {
  const locale = useLocale() as Locale;
  const [openId, setOpenId] = useState<string | null>("faq-1");

  return (
    <section className="container-clinical py-16 sm:py-22">
      <div className="mx-auto max-w-3xl">
        <div className="text-center space-y-2.5">
          <span className="inline-flex rounded-full bg-[#E2F0E8] px-3.5 py-1 text-xs font-semibold tracking-wider text-[#004E2A] uppercase">
            {locale === "ta" ? "பொதுவான கேள்விகள்" : "Patient Questions Answered"}
          </span>
          <h2 className="font-serif-display text-[length:var(--text-2xl)] font-semibold text-[#063D22]">
            {locale === "ta" ? "அடிக்கடி கேட்கப்படும் கேள்விகள்" : "Frequently Asked Questions"}
          </h2>
        </div>

        <div className="mt-10 space-y-3">
          {CLINIC_FAQS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                className={`surface-card overflow-hidden rounded-2xl transition-colors ${
                  isOpen
                    ? "border-[#006737]/35 bg-gradient-to-br from-[#F0F7F3]/70 to-[#FDF1E4]/50"
                    : "hover:border-[#F28D3D]/40"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="flex min-h-[56px] w-full items-center justify-between gap-4 px-6 py-4 text-left font-serif-display text-base font-semibold text-[#063D22] sm:text-lg cursor-pointer"
                >
                  <span>{item.q[locale]}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-[#C25E14]" : "text-[#006737]"
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#063D22]/8 px-6 py-4 text-sm leading-relaxed text-[#3B5244]">
                    {item.a[locale]}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

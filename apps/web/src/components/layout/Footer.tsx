"use client";

import React from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { ExternalLink, MapPin, Phone } from "lucide-react";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";
import { Link } from "@/i18n/navigation";
import { AccreditationSeal } from "@/components/icons/DermatologyIcons";

export function Footer() {
  const t = useTranslations("footer");
  const tn = useTranslations("nav");
  const locale = useLocale() as Locale;

  return (
    <footer className="bg-[#063D22] text-[#E2F0E8] pb-24 lg:pb-16">
      <div className="container-clinical py-14">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Brand + Accreditations */}
          <div className="space-y-5 lg:col-span-4">
            <div className="flex items-center gap-3">
              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-white p-1">
                <Image
                  src={CLINIC_CONFIG.logoSlotPath}
                  alt={`${CLINIC_CONFIG.name} logo`}
                  fill
                  sizes="44px"
                  className="object-contain"
                />
              </div>
              <div>
                <p className="font-serif-display text-xl font-semibold text-white">
                  {locale === "ta" ? CLINIC_CONFIG.tamilName : CLINIC_CONFIG.name}
                </p>
                <p className="text-xs text-[#E2F0E8]/80">{CLINIC_CONFIG.tagline[locale]}</p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-semibold tracking-wider text-[#F28D3D] uppercase">
                {t("accreditationHeading")}
              </p>
              <div className="grid gap-2.5">
                {CLINIC_CONFIG.accreditations.map((badge) => (
                  <div
                    key={badge.id}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FCFBF7]">
                      <AccreditationSeal className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white">{badge.label[locale]}</p>
                      <p className="text-[11px] text-[#E2F0E8]/75">{badge.sublabel[locale]}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 3 Locations */}
          <div className="lg:col-span-5">
            <h2 className="text-xs font-semibold tracking-wider text-[#F28D3D] uppercase">
              {t("centresHeading")}
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-1">
              {CLINIC_CONFIG.locations.map((loc) => (
                <div
                  key={loc.slug}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-semibold text-white">{loc.name[locale]}</p>
                    <a
                      href={loc.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#F28D3D] hover:underline"
                    >
                      <span>{t("viewMap")}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                  <p className="mt-1 flex items-start gap-1.5 text-xs text-[#E2F0E8]/80">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#006737]" aria-hidden="true" />
                    <span>{loc.address[locale]}</span>
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#E2F0E8]/75">
                    <a href={`tel:${loc.phone}`} className="inline-flex items-center gap-1 hover:text-white">
                      <Phone className="h-3 w-3 text-[#F28D3D]" aria-hidden="true" />
                      <span>{loc.phone}</span>
                    </a>
                    <span>{loc.hours[locale]}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Links */}
          <div className="lg:col-span-3 space-y-5">
            <h2 className="text-xs font-semibold tracking-wider text-[#F28D3D] uppercase">
              {t("linksHeading")}
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/treatments" className="hover:text-white">
                  {tn("treatments")}
                </Link>
              </li>
              <li>
                <Link href="/doctors" className="hover:text-white">
                  {tn("doctors")}
                </Link>
              </li>
              <li>
                <Link href="/book" className="hover:text-white">
                  {tn("book")}
                </Link>
              </li>
              <li>
                <Link href="/portal/login" className="hover:text-white">
                  My Care Portal
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white">
                  {tn("about")}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white">
                  {tn("contact")}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white">
                  {tn("privacy")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white">
                  {tn("terms")}
                </Link>
              </li>
            </ul>

            <div className="pt-2">
              <p className="text-xs font-semibold tracking-wider text-[#F28D3D] uppercase">
                {t("connect")}
              </p>
              <div className="mt-2 space-y-1.5 text-xs">
                {CLINIC_CONFIG.phoneLines.map((line) => (
                  <a
                    key={line.raw}
                    href={`tel:${line.raw}`}
                    className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-1.5 hover:border-[#F28D3D] hover:text-white"
                  >
                    <span className="text-[#E2F0E8]/80">{line.label[locale]}</span>
                    <span className="font-semibold text-white">{line.display}</span>
                  </a>
                ))}
                <a
                  href={`mailto:${CLINIC_CONFIG.supportEmail}`}
                  className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-1.5 hover:border-[#F28D3D] hover:text-white"
                >
                  <span className="text-[#E2F0E8]/80">Gmail</span>
                  <span className="font-semibold text-white">{CLINIC_CONFIG.supportEmail}</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Medical Disclaimer & Emergency Notice */}
        <div className="mt-10 rounded-xl border border-white/12 bg-white/[0.04] p-4 text-xs leading-relaxed text-[#E2F0E8]/85">
          <p>{CLINIC_CONFIG.medicalDisclaimer[locale]}</p>
          <p className="mt-1.5 font-medium text-[#FDF1E4]">
            {CLINIC_CONFIG.emergencyNotice[locale]}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-5 text-xs text-[#E2F0E8]/70">
          <p>
            © {new Date().getFullYear()} {CLINIC_CONFIG.name}. {t("rights")}
          </p>
          <p>
            <a
              href={`mailto:${CLINIC_CONFIG.supportEmail}`}
              className="hover:text-white underline-offset-2 hover:underline"
            >
              {CLINIC_CONFIG.supportEmail}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

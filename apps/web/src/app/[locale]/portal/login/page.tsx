import React from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/config/clinic";
import { AuthPortalCard } from "@/components/portal/AuthPortalCard";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "ta" ? "நோயாளி உள்நுழைவு" : "Patient Portal Login"
  };
}

export default async function PatientLoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#006737] via-[#063D22] to-[#042A17] py-16 sm:py-22">
      <div
        className="pointer-events-none absolute left-1/4 top-10 h-72 w-72 rounded-full bg-[#F28D3D]/15 blur-3xl"
        aria-hidden="true"
      />
      <div className="container-clinical relative z-10">
        <AuthPortalCard locale={loc} />
      </div>
    </section>
  );
}

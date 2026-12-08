import React from "react";
import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/config/clinic";
import { PatientDashboard } from "@/components/portal/PatientDashboard";

export default async function PortalPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = (locale === "ta" ? "ta" : "en") as Locale;

  return <PatientDashboard locale={loc} />;
}

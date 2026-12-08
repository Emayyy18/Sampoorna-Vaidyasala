import React from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { Fraunces, Plus_Jakarta_Sans, Noto_Sans_Tamil, Noto_Serif_Tamil } from "next/font/google";
import { routing } from "@/i18n/routing";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";
import { AppShell } from "@/components/layout/AppShell";
import "../globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap"
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap"
});

const notoSansTamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-tamil-sans",
  display: "swap"
});

const notoSerifTamil = Noto_Serif_Tamil({
  subsets: ["tamil"],
  weight: ["500", "600", "700"],
  variable: "--font-tamil-serif",
  display: "swap"
});

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "ta" ? "ta" : "en") as Locale;

  return {
    title: {
      default: `${CLINIC_CONFIG.name} — ${CLINIC_CONFIG.tagline[loc]}`,
      template: `%s | ${CLINIC_CONFIG.name}`
    },
    description:
      loc === "ta"
        ? "சொரியாசிஸ், வெண்புள்ளி, எக்ஸிமா மற்றும் நாள்பட்ட தோல் நோய்களுக்கான சிறப்பு மருத்துவமனை — சென்னை, மதுரை, கோயம்புத்தூர்."
        : "Specialist clinical dermatology for Psoriasis, Vitiligo, Eczema, Severe Acne & Hair disorders across Chennai, Madurai & Coimbatore.",
    alternates: {
      languages: {
        en: `${CLINIC_CONFIG.siteUrl}/en`,
        ta: `${CLINIC_CONFIG.siteUrl}/ta`
      }
    }
  };
}

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as Locale)) {
    notFound();
  }
  const reqHeaders = await headers();
  const nonce = reqHeaders.get("x-nonce") || undefined;
  void nonce;
  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${fraunces.variable} ${plusJakarta.variable} ${notoSansTamil.variable} ${notoSerifTamil.variable}`}
    >
      <body>
        <NextIntlClientProvider messages={messages}>
          <AppShell>{children}</AppShell>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

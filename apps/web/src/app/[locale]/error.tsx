"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errors");

  return (
    <section className="container-clinical py-20 sm:py-28">
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#A62B2B]/20 bg-white p-8 text-center shadow-[0_24px_50px_-18px_rgba(6,61,34,0.12)] sm:p-12">
        <span className="inline-flex rounded-full bg-[#FDF1E4] px-4 py-1 text-xs font-semibold tracking-wider text-[#A62B2B]">
          HTTP {t("serverCode")}
        </span>
        <h1 className="mt-5 font-serif-display text-3xl font-semibold text-[#063D22] sm:text-4xl">
          {t("serverTitle")}
        </h1>
        <p className="mt-3 text-base text-[#3B5244]">{t("serverBody")}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={reset} variant="secondary">
            {t("retry")}
          </Button>
          <Link href="/">
            <Button variant="outline">{t("backHome")}</Button>
          </Link>
        </div>
      </div>
    </section>
  );
}

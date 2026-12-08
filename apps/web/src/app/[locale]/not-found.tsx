import React from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";

export default function NotFoundPage() {
  const t = useTranslations("errors");

  return (
    <section className="container-clinical py-20 sm:py-28">
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#063D22]/10 bg-white p-8 text-center shadow-[0_24px_50px_-18px_rgba(6,61,34,0.12)] sm:p-12">
        <span className="inline-flex rounded-full bg-[#E2F0E8] px-4 py-1 text-xs font-semibold tracking-wider text-[#004E2A]">
          HTTP {t("notFoundCode")}
        </span>
        <h1 className="mt-5 font-serif-display text-3xl font-semibold text-[#063D22] sm:text-4xl">
          {t("notFoundTitle")}
        </h1>
        <p className="mt-3 text-base text-[#3B5244]">{t("notFoundBody")}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/">
            <Button variant="primary">{t("backHome")}</Button>
          </Link>
          <Link href="/treatments">
            <Button variant="outline">{t("exploreTreatments")}</Button>
          </Link>
        </div>
      </div>
    </section>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";

const CONSENT_STORAGE_KEY = "siri_clinic_cookie_consent_v1";

export function CookieBanner() {
  const t = useTranslations("cookie");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!saved) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  function saveChoice(choice: "accepted" | "declined") {
    try {
      window.localStorage.setItem(
        CONSENT_STORAGE_KEY,
        JSON.stringify({ choice, timestamp: new Date().toISOString() })
      );
    } catch {
      // Ignore storage failures in strict privacy mode
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside
      aria-label={t("title")}
      className="fixed bottom-16 left-4 right-4 z-40 mx-auto max-w-2xl rounded-2xl border border-[#063D22]/15 bg-white p-4 shadow-[0_24px_50px_-14px_rgba(6,61,34,0.28)] sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E2F0E8] text-[#006737]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#063D22]">{t("title")}</p>
            <p className="mt-0.5 text-xs text-[#3B5244]">{t("description")}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => saveChoice("declined")}>
            {t("decline")}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => saveChoice("accepted")}>
            {t("accept")}
          </Button>
        </div>
      </div>
    </aside>
  );
}

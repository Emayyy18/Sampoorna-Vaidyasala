"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Search } from "lucide-react";
import type { Locale } from "@/config/clinic";
import type { TreatmentDTO } from "@/lib/clinic-data";
import { Link } from "@/i18n/navigation";
import { TreatmentIcon } from "@/components/icons/DermatologyIcons";

const CATEGORIES: { id: string; label: Record<Locale, string> }[] = [
  { id: "all", label: { en: "All Treatments", ta: "அனைத்து சிகிச்சைகள்" } },
  {
    id: "white_patch_vitiligo",
    label: { en: "White Patch & Vitiligo", ta: "வெண்புள்ளி & ஸ்வித்ரா" }
  },
  { id: "chronic_skin", label: { en: "Chronic Skin Diseases", ta: "நாள்பட்ட தோல் நோய்கள்" } },
  { id: "hair_scalp", label: { en: "Hair & Scalp Care", ta: "முடி & தலைச்சருமம்" } },
  {
    id: "pigmentation_acne",
    label: { en: "Acne, Scars & Pigmentation", ta: "முகப்பரு & நிறமி மாற்றம்" }
  }
];

export function TreatmentsCatalog({
  treatments,
  locale
}: {
  treatments: TreatmentDTO[];
  locale: Locale;
}) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return treatments.filter((t) => {
      if (selectedCategory !== "all" && t.category !== selectedCategory) return false;
      if (!q) return true;
      const tr = t.translations[locale] || t.translations.en;
      return (
        tr.title.toLowerCase().includes(q) ||
        tr.subtitle.toLowerCase().includes(q) ||
        tr.overview.toLowerCase().includes(q)
      );
    });
  }, [treatments, selectedCategory, search, locale]);

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Desktop sticky sidebar + Mobile horizontal scroll-chips */}
      <aside className="lg:col-span-3">
        <div className="lg:sticky lg:top-24 space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3B5244]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                locale === "ta" ? "சிகிச்சையைத் தேடவும்…" : "Search conditions…"
              }
              aria-label={locale === "ta" ? "சிகிச்சையைத் தேடவும்" : "Search treatments"}
              className="min-h-[46px] w-full rounded-xl border border-[#063D22]/15 bg-white pl-10 pr-4 text-sm text-[#063D22] focus:border-[#006737] focus:outline-none"
            />
          </div>

          <nav
            aria-label={locale === "ta" ? "சிகிச்சை வகைகள்" : "Treatment categories"}
            className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[44px] shrink-0 rounded-xl px-4 py-2.5 text-left text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-[#006737] to-[#063D22] text-white border-l-4 border-l-[#F28D3D] shadow-sm"
                      : "bg-white text-[#3B5244] border border-[#006737]/15 hover:bg-[#E2F0E8]/60 hover:text-[#063D22]"
                  }`}
                >
                  {cat.label[locale]}
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Treatments Grid with Framer Motion Layout */}
      <div className="lg:col-span-9">
        {filtered.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center">
            <p className="font-serif-display text-xl font-semibold text-[#063D22]">
              {locale === "ta" ? "சிகிச்சைகள் எதுவும் கிடைக்கவில்லை" : "No matching treatments found"}
            </p>
            <p className="mt-2 text-sm text-[#3B5244]">
              {locale === "ta"
                ? "வேறு தேடல் சொல்லைப் பயன்படுத்தவும் அல்லது அனைத்தையும் காண்க."
                : "Try clearing your search or selecting another clinical category."}
            </p>
          </div>
        ) : (
          <motion.div layout className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {filtered.map((item, idx) => {
                const tr = item.translations[locale] || item.translations.en;
                const isSaffron = idx % 2 === 1;
                return (
                  <motion.div
                    layout
                    key={item.id}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.22 }}
                  >
                    <Link
                      href={`/treatments/${item.slug}`}
                      className={`surface-card group flex h-full flex-col justify-between rounded-2xl border-t-[3px] p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-elevated)] ${
                        isSaffron
                          ? "border-t-[#F28D3D] hover:border-[#F28D3D]"
                          : "border-t-[#006737] hover:border-[#006737]"
                      }`}
                    >
                      <div>
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
                            isSaffron
                              ? "bg-[#FDF1E4] text-[#C25E14] group-hover:bg-[#F28D3D] group-hover:text-[#063D22]"
                              : "bg-[#E2F0E8] text-[#006737] group-hover:bg-[#006737] group-hover:text-white"
                          }`}
                        >
                          <TreatmentIcon iconKey={item.icon_key} className="h-6 w-6" />
                        </div>
                        <h2 className="mt-4 font-serif-display text-lg font-semibold text-[#063D22]">
                          {tr.title}
                        </h2>
                        <p className="mt-1.5 text-xs font-medium text-[#006737]">{tr.subtitle}</p>
                        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#3B5244]">
                          {tr.overview.replace(/<[^>]+>/g, "")}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-[#063D22]/8 pt-4 text-xs font-semibold text-[#006737]">
                        <span>{locale === "ta" ? "விரிவாகக் காண்க" : "View Protocol"}</span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </div>
  );
}

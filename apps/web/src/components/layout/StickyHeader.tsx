"use client";

import React, { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import { Menu, UserCheck, X } from "lucide-react";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";
import { Link, usePathname } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";

export function StickyHeader() {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;
  const pathname = usePathname();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const [elevated, setElevated] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const currentY = window.scrollY;
      setElevated(currentY > 24);
      if (currentY > 140 && currentY > lastScrollY.current + 6) {
        setHiddenOnScroll(true);
      } else if (currentY < lastScrollY.current - 6 || currentY <= 80) {
        setHiddenOnScroll(false);
      }
      lastScrollY.current = currentY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const navItems = [
    { href: "/", label: t("home") },
    { href: "/treatments", label: t("treatments") },
    { href: "/doctors", label: t("doctors") },
    { href: "/book", label: t("book") },
    { href: "/about", label: t("about") },
    { href: "/contact", label: t("contact") }
  ];

  return (
    <header
      className={`sticky top-0 z-40 border-t-[3px] border-t-[#F28D3D] border-b transition-all duration-300 ${
        hiddenOnScroll ? "-translate-y-full" : "translate-y-0"
      } ${
        elevated
          ? "border-b-[#006737]/15 bg-[#FCFBF7]/92 py-2.5 backdrop-blur-md shadow-[0_8px_24px_-16px_rgba(0,103,55,0.25)]"
          : "border-b-[#006737]/10 bg-[#FCFBF7]/95 py-3.5"
      }`}
    >
      <div className="container-clinical flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 rounded-xl focus-visible:outline-none">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#006737]/20 bg-gradient-to-br from-[#F0F7F3] to-[#FDF1E4] p-0.5 ring-2 ring-[#F28D3D]/35">
            <Image
              src={CLINIC_CONFIG.logoSlotPath}
              alt={`${CLINIC_CONFIG.name} logo`}
              fill
              sizes="40px"
              className="object-contain"
              priority
            />
          </div>
          <div className="leading-tight">
            <span className="font-serif-display block text-lg font-semibold text-[#063D22]">
              {locale === "ta" ? CLINIC_CONFIG.tamilName : CLINIC_CONFIG.name}
            </span>
            <span className="block text-[10px] font-semibold tracking-wider text-[#006737] uppercase">
              {CLINIC_CONFIG.subtitle[locale]}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                  active ? "text-[#006737] font-semibold" : "text-[#3B5244] hover:text-[#006737]"
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    className="absolute inset-x-3 bottom-0.5 h-0.5 rounded-full bg-gradient-to-r from-[#006737] to-[#F28D3D]"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link href="/portal/login" className="hidden sm:inline-flex">
            <Button variant="brass" size="sm">
              <UserCheck className="h-4 w-4 text-[#063D22]" aria-hidden="true" />
              <span>{tc("patientLogin")}</span>
            </Button>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={t("menuOpen")}
            aria-expanded={mobileOpen}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#063D22]/15 bg-white text-[#063D22] lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile Slide-in Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#063D22]/50 backdrop-blur-xs"
            />
            <motion.nav
              aria-label="Mobile navigation"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="fixed right-0 top-0 flex h-full w-80 max-w-[85vw] flex-col justify-between bg-[#FCFBF7] p-6 shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between border-b border-[#063D22]/10 pb-4">
                  <span className="font-serif-display text-lg font-semibold text-[#063D22]">
                    {CLINIC_CONFIG.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label={t("menuClose")}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-[#063D22] hover:bg-[#E2F0E8]/60"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <ul className="mt-5 space-y-1.5">
                  {navItems.map((item) => {
                    const active =
                      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className={`flex min-h-[44px] items-center rounded-xl px-4 text-base font-medium ${
                            active
                              ? "bg-[#E2F0E8] text-[#063D22]"
                              : "text-[#3B5244] hover:bg-[#F0F7F3]"
                          }`}
                        >
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="space-y-3 border-t border-[#063D22]/10 pt-5">
                <Link href="/portal/login" className="block">
                  <Button variant="primary" className="w-full">
                    <UserCheck className="h-4 w-4 text-[#F28D3D]" aria-hidden="true" />
                    <span>{tc("patientLogin")}</span>
                  </Button>
                </Link>
                <Link href="/book" className="block">
                  <Button variant="brass" className="w-full">
                    {tc("bookAppointment")}
                  </Button>
                </Link>
              </div>
            </motion.nav>
          </div>
        )}
      </AnimatePresence>
    </header>
  );
}

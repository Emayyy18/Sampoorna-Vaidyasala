"use client";

import React, { useRef } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import { useLocale } from "next-intl";
import { Leaf, SunMedium, Stethoscope, Utensils } from "lucide-react";
import type { Locale } from "@/config/clinic";

export function CareTimeline() {
  const locale = useLocale() as Locale;
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 80%", "end 60%"]
  });
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });

  const steps = [
    {
      num: "01",
      icon: <Stethoscope className="h-5 w-5" aria-hidden="true" />,
      title:
        locale === "ta"
          ? "ஆலோசனை & நாடிப் பரிசோதனை"
          : "Consult & Dosha Diagnostics",
      desc:
        locale === "ta"
          ? "பிராஜக பித்தம், அக்னி மற்றும் நச்சுத் தேக்கத்தை (ஆமம்) துல்லியமாக மதிப்பீடு செய்தல்."
          : "Determining the state of Bhrajaka Pitta, Agni (digestive fire), and accumulated deep Ama."
    },
    {
      num: "02",
      icon: <Leaf className="h-5 w-5" aria-hidden="true" />,
      title:
        locale === "ta"
          ? "உள்ளுறுப்பு மூலிகை சமநிலை"
          : "Internal Herbal Rebalancing",
      desc:
        locale === "ta"
          ? "ரத்த தாதுவைச் சுத்திகரிக்கும் மேற்குத் தொடர்ச்சி மலை மூலிகை கஷாயங்கள்."
          : "Customized bitter & liver-supportive herbs (Tikta Rasa) that purify Rakta Dhatu and stabilize immunity."
    },
    {
      num: "03",
      icon: <SunMedium className="h-5 w-5" aria-hidden="true" />,
      title:
        locale === "ta"
          ? "வெளிப்புற லேபம் & காலை ஒளி"
          : "Stimulating Lepa & Morning Sun",
      desc:
        locale === "ta"
          ? "பாக்குச்சி சாறு மற்றும் மூலிகை லேபம் மூலம் மெலனோசைட் செல்களைத் தூண்டுதல்."
          : "Applying classical herbal pastes & Bakuchi oil that activate dormant melanocytes in gentle morning sunlight."
    },
    {
      num: "04",
      icon: <Utensils className="h-5 w-5" aria-hidden="true" />,
      title:
        locale === "ta"
          ? "பத்திய உணவு ஒழுங்கு (Pathya)"
          : "Dietary Strictness (Pathya)",
      desc:
        locale === "ta"
          ? "புளி, அதிக உப்பு மற்றும் பொருந்தாத உணவுகளை (விருத்த ஆகாரம்) தவிர்த்து நிரந்தர பலன் பெறுதல்."
          : "Eliminating sour triggers, curd-fish combinations, and Viruddha Aahara for lasting repigmentation."
    }
  ];

  return (
    <section ref={containerRef} className="bg-gradient-to-b from-[#FFEBD6]/80 via-[#FDF1E4] to-[#FCFBF7] py-16 sm:py-22">
      <div className="container-clinical">
        <div className="max-w-2xl space-y-3">
          <span className="inline-flex rounded-full bg-[#F28D3D] px-3.5 py-1 text-xs font-bold tracking-wider text-[#063D22] uppercase shadow-xs">
            {locale === "ta" ? "எங்கள் சிகிச்சை முறை" : "How Sampoorna Care Works"}
          </span>
          <h2 className="font-serif-display text-[length:var(--text-2xl)] font-semibold text-[#063D22]">
            {locale === "ta"
              ? "பரிசோதனை → மூலிகை சமநிலை → சிகிச்சை"
              : "Consult → Diagnose → Treat → Sustain"}
          </h2>
          <p className="text-sm sm:text-base text-[#3B5244]">
            {locale === "ta"
              ? "1992 முதல் வைத்தியர் என். ரமேஷ் நாயுடு வடிவமைத்த பாரம்பரிய 4-நிலை வெண்புள்ளி மற்றும் தோல் பராமரிப்பு நெறிமுறை."
              : "A disciplined 4-stage Ayurvedic protocol refined since 1992 for Shwitra (vitiligo) and chronic skin remission."}
          </p>
        </div>

        <div className="relative mt-12">
          {/* Desktop scroll-drawn horizontal progress bar */}
          <div className="pointer-events-none absolute left-8 right-8 top-9 hidden h-0.5 bg-[#063D22]/10 lg:block" aria-hidden="true">
            <motion.div
              style={{ scaleX, transformOrigin: "left" }}
              className="h-full bg-gradient-to-r from-[#006737] to-[#F28D3D]"
            />
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, i) => {
              const isSaffron = i % 2 === 1;
              return (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.35, delay: i * 0.08 }}
                  className={`surface-card relative rounded-2xl border-t-[3px] p-6 ${
                    isSaffron ? "border-t-[#F28D3D]" : "border-t-[#006737]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                        isSaffron
                          ? "bg-[#F28D3D] text-[#063D22]"
                          : "bg-[#006737] text-[#FF904D]"
                      }`}
                    >
                      {step.icon}
                    </div>
                    <span
                      className={`font-serif-display text-2xl font-semibold ${
                        isSaffron ? "text-[#C25E14]/45" : "text-[#006737]/40"
                      }`}
                    >
                      {step.num}
                    </span>
                  </div>
                  <h3 className="mt-5 font-serif-display text-lg font-semibold text-[#063D22]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#3B5244]">{step.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

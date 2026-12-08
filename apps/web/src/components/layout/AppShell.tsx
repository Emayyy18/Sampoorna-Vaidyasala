"use client";

import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { useTranslations } from "next-intl";
import { ToastProvider } from "@/components/ui/Toast";
import { UtilityBar } from "./UtilityBar";
import { StickyHeader } from "./StickyHeader";
import { Footer } from "./Footer";
import { BottomCTAStrip, FloatingActions } from "./FloatingActions";
import { CookieBanner } from "./CookieBanner";
import { QuickCallbackModal } from "./QuickCallbackModal";

export function AppShell({ children }: { children: React.ReactNode }) {
  const tc = useTranslations("common");
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1
          }
        }
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <a href="#main-content" className="skip-link">
            {tc("skipToContent")}
          </a>
          <div className="flex min-h-screen flex-col">
            <UtilityBar onOpenCallback={() => setCallbackOpen(true)} />
            <StickyHeader />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer />
          </div>
          <BottomCTAStrip onOpenCallback={() => setCallbackOpen(true)} />
          <FloatingActions onOpenCallback={() => setCallbackOpen(true)} />
          <CookieBanner />
          <QuickCallbackModal isOpen={callbackOpen} onClose={() => setCallbackOpen(false)} />
        </ToastProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}

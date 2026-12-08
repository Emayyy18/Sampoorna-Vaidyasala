import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import enMessages from "@/i18n/messages/en.json";
import { FALLBACK_TREATMENTS } from "@/lib/clinic-data";
import { TreatmentsCatalog } from "@/components/treatments/TreatmentsCatalog";
import { FaqAccordion } from "@/components/home/FaqAccordion";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  usePathname: () => "/treatments",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() })
}));

describe("Phase 3 Public Pages Components", () => {
  it("filters treatments by category and search query", async () => {
    render(<TreatmentsCatalog treatments={FALLBACK_TREATMENTS} locale="en" />);
    expect(screen.getByText("Vitiligo / Leucoderma (Shwitra) Care")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hair & Scalp Care" }));
    expect(screen.getByText("Alopecia & Hair Scalp Care (Indralupta)")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Chronic Psoriasis (Kitibha) Management")).not.toBeInTheDocument();
    });
  });

  it("toggles authentic clinic FAQ accordion items", () => {
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <FaqAccordion />
      </NextIntlClientProvider>
    );
    const q2 = screen.getByRole("button", { name: /Is vitiligo called Shwitra in Ayurveda/i });
    fireEvent.click(q2);
    expect(screen.getByText(/Bhrajaka Pitta/i)).toBeInTheDocument();
  });
});

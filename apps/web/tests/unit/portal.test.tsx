import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/Toast";
import { AuthPortalCard } from "@/components/portal/AuthPortalCard";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
  usePathname: () => "/portal/login",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() })
}));

describe("Phase 5 Bilingual Patient Portal Card", () => {
  it("renders bilingual heading and switches between Sign In (Email/Phone + Password) and Register tabs", () => {
    render(
      <ToastProvider>
        <AuthPortalCard locale="en" />
      </ToastProvider>
    );

    expect(screen.getByText("Patient Portal")).toBeInTheDocument();
    expect(screen.getByText("நோயாளி உள்நுழைவு")).toBeInTheDocument();
    expect(screen.getByLabelText(/Email or Mobile Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Register" }));
    expect(screen.getByRole("button", { name: /Register as a Patient/i })).toBeInTheDocument();
  });
});

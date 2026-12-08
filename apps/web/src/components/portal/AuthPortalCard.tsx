"use client";

import React, { useState } from "react";
import Image from "next/image";
import { HelpCircle, KeyRound, Lock, UserPlus } from "lucide-react";
import { CLINIC_CONFIG, type Locale } from "@/config/clinic";
import { apiFetch, setAccessToken } from "@/lib/api-client";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

interface AuthResponse {
  access_token: string;
  user: {
    id: string;
    role: "patient" | "receptionist" | "doctor" | "admin";
    name: string;
    patient_code?: string | null;
  };
}

export function AuthPortalCard({ locale }: { locale: Locale }) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [consentDpdp, setConsentDpdp] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  function routeUser(res: AuthResponse) {
    setAccessToken(res.access_token);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("sv_user_role", res.user.role);
      window.sessionStorage.setItem("sv_user_name", res.user.name);
    }
    pushToast({
      tone: "success",
      title: locale === "ta" ? "வரவேற்கிறோம்!" : `Welcome, ${res.user.name}`,
      description:
        res.user.role === "patient"
          ? "Opening your My Care dashboard."
          : "Opening Staff Care Console."
    });
    if (res.user.role === "patient") {
      router.push("/portal");
    } else {
      router.push("/admin");
    }
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          totp_code: totpCode.trim() || null
        })
      });
      routeUser(res);
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Sign-In Failed",
        description: err instanceof Error ? err.message : "Invalid email, mobile number, or password."
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!consentDpdp) {
      pushToast({ tone: "error", title: "Consent Required", description: "Please accept DPDP privacy consent." });
      return;
    }
    if (password.length < 8) {
      pushToast({
        tone: "error",
        title: "Password Too Short",
        description: "Please create a password of at least 8 characters."
      });
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: regName.trim(),
          phone: identifier.trim(),
          email: regEmail.trim() || null,
          password,
          preferred_language: locale,
          consent_dpdp: consentDpdp,
          website_url: honeypot
        })
      });
      routeUser(res);
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Registration Failed",
        description: err instanceof Error ? err.message : "Unable to register."
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-white/20 bg-[#FCFBF7] p-7 text-[#063D22] shadow-[0_32px_70px_-20px_rgba(6,61,34,0.45)] sm:p-9">
      <div className="flex flex-col items-center text-center">
        <div className="relative h-14 w-14 overflow-hidden rounded-2xl border border-[#063D22]/10 bg-white p-1 shadow-xs">
          <Image
            src={CLINIC_CONFIG.logoSlotPath}
            alt={CLINIC_CONFIG.name}
            fill
            sizes="56px"
            className="object-contain"
          />
        </div>
        <p className="mt-3 text-xs font-bold tracking-widest text-[#006737] uppercase">
          {CLINIC_CONFIG.name}
        </p>
        <h1 className="mt-1 font-serif-display text-2xl font-semibold text-[#063D22]">
          Patient Portal
        </h1>
        <p className="text-sm font-semibold text-[#004E2A]">நோயாளி உள்நுழைவு</p>
        <p className="mt-1.5 text-xs text-[#3B5244]">
          {locale === "ta"
            ? "மின்னஞ்சல் அல்லது கைபேசி எண் மற்றும் கடவுச்சொல் மூலம் உள்நுழையவும்"
            : "Sign in with your email or mobile number and password"}
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#E2F0E8]/70 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setTab("login")}
          className={`min-h-[42px] rounded-xl transition-all cursor-pointer ${
            tab === "login"
              ? "bg-[#063D22] text-white shadow-xs"
              : "text-[#3B5244] hover:text-[#063D22]"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => setTab("register")}
          className={`min-h-[42px] rounded-xl transition-all cursor-pointer ${
            tab === "register"
              ? "bg-[#063D22] text-white shadow-xs"
              : "text-[#3B5244] hover:text-[#063D22]"
          }`}
        >
          Register
        </button>
      </div>

      {/* Honeypot */}
      <input
        type="text"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
      />

      {tab === "login" && (
        <form onSubmit={handlePasswordLogin} className="mt-5 space-y-4">
          <Input
            label="Email or Mobile Number"
            placeholder="name@example.com or +91 98400 11223"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />
          <Input
            label="Password"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Input
            label="Staff 2FA Code (If enabled)"
            placeholder="6-digit authenticator code"
            maxLength={6}
            value={totpCode}
            onChange={(e) => setTotpCode(e.target.value)}
          />
          <Button type="submit" variant="brass" isLoading={busy} className="w-full">
            <KeyRound className="h-4 w-4 text-[#063D22]" aria-hidden="true" />
            <span>Sign In</span>
          </Button>
        </form>
      )}

      {tab === "register" && (
        <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
          <Input
            label="Full Name"
            placeholder="e.g. Anand Krishnan"
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            required
          />
          <Input
            label="Mobile Number"
            type="tel"
            placeholder="+91 98400 12345"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />
          <Input
            label="Email (Optional)"
            type="email"
            placeholder="name@example.com"
            value={regEmail}
            onChange={(e) => setRegEmail(e.target.value)}
          />
          <Input
            label="Password (min 8 chars)"
            type="password"
            placeholder="Create a strong password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <label className="flex items-start gap-2 text-xs text-[#3B5244] cursor-pointer">
            <input
              type="checkbox"
              checked={consentDpdp}
              onChange={(e) => setConsentDpdp(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#006737]"
            />
            <span>I consent to encrypted DPDP medical record storage at {CLINIC_CONFIG.name}.</span>
          </label>

          <Button type="submit" variant="secondary" isLoading={busy} className="w-full">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Register as a Patient</span>
          </Button>
        </form>
      )}

      <div className="mt-6 flex items-center justify-between border-t border-[#063D22]/10 pt-4 text-xs text-[#3B5244]">
        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          className="inline-flex items-center gap-1 font-medium text-[#006737] hover:underline cursor-pointer"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Need login help? Contact support</span>
        </button>
        <span className="inline-flex items-center gap-1 text-[#063D22]/70">
          <Lock className="h-3 w-3" aria-hidden="true" />
          <span>Encrypted</span>
        </span>
      </div>

      {showHelp && (
        <div className="mt-3 rounded-xl bg-[#F0F7F3] p-3 text-xs text-[#063D22]">
          Call our Pakkam care desk at <strong>90259 57054</strong> or{" "}
          <strong>04171-229016</strong> (Mon–Sun, 9 AM – 8 PM) for portal assistance.
        </div>
      )}
    </div>
  );
}

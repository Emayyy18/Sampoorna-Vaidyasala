import React from "react";
import { setRequestLocale } from "next-intl/server";
import { AdminConsole } from "@/components/admin/AdminConsole";

export default async function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminConsole />;
}

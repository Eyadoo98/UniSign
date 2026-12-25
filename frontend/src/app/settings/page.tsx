import type { Metadata } from "next";

import { SettingsScreen } from "@/components/Settings";

export const metadata: Metadata = { title: "Account settings" };

export default function SettingsPage() {
  return <SettingsScreen />;
}

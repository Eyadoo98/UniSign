import type { Metadata } from "next";

import { AdminScreen } from "@/components/admin/AdminConsole";

export const metadata: Metadata = { title: "Review console" };

export default function AdminPage() {
  return <AdminScreen />;
}

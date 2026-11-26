import type { Metadata } from "next";
import { Suspense } from "react";
import { FormPageSkeleton } from "@/components/AdminSkeletons";
import { requireAdminSession } from "@/lib/session";
import AccountSettingsClient from "./AccountSettingsClient";

export const metadata: Metadata = {
  title: "Account Settings | leRhem Portal",
};

async function AccountContent() {
  const { user } = await requireAdminSession();

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your admin login credentials and personal profile.
        </p>
      </header>

      <AccountSettingsClient user={user} />
    </div>
  );
}

export default function AdminAccountSettingsPage() {
  return (
    <Suspense
      fallback={
        <FormPageSkeleton label="Loading account settings" layout="two-col" />
      }
    >
      <AccountContent />
    </Suspense>
  );
}

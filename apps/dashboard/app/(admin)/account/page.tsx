import type { Metadata } from "next";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { FormPageSkeleton } from "@/components/AdminSkeletons";
import { requireAdminSession } from "@/lib/session";
import AccountSettingsClient from "./AccountSettingsClient";

export const metadata: Metadata = {
  title: "Account & Sessions | leRhem Portal",
};

async function AccountContent() {
  const { user, accessToken } = await requireAdminSession();
  const sessions = await createApiClient({ accessToken }).listSessions();

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your admin profile, password, and active signed-in devices.
        </p>
      </header>

      <AccountSettingsClient user={user} sessions={sessions} />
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

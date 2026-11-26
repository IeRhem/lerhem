import type { Metadata } from "next";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { FormPageSkeleton } from "@/components/AdminSkeletons";
import { requireAdminSession } from "@/lib/session";
import SettingsFormClient from "./SettingsFormClient";

export const metadata: Metadata = {
  title: "Contact Settings | leRhem Portal",
};

async function SettingsContent() {
  const { accessToken } = await requireAdminSession();
  const settings = await createApiClient({
    accessToken,
  }).adminGetSiteSettings();

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
          Contact &amp; WhatsApp Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage the email, WhatsApp chat link, and visitor phone prompt shown
          on lerhem.dev/contact.
        </p>
      </header>

      <SettingsFormClient settings={settings} />
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <FormPageSkeleton label="Loading contact settings" layout="split" />
      }
    >
      <SettingsContent />
    </Suspense>
  );
}

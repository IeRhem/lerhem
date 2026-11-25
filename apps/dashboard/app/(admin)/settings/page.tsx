import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";
import SettingsFormClient from "./SettingsFormClient";

async function SettingsContent() {
  const { accessToken } = await requireAdminSession();
  const settings = await createApiClient({
    accessToken,
  }).adminGetSiteSettings();

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-semibold tracking-wider text-secondary uppercase">
          Public Profile & Contact
        </p>
        <h1 className="mt-1 font-heading text-3xl font-bold text-foreground">
          Contact & WhatsApp Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage the email, WhatsApp chat link, and visitor phone prompt shown
          on `lerhem.dev/contact`.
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
        <p className="text-sm text-muted-foreground">Loading settings…</p>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}

"use client";

import { useActionState } from "react";
import type { SiteSettingsOut } from "@lerhem/api-client";
import { Button, Card, Input } from "@lerhem/ui";
import {
  updateSiteSettingsAction,
  type ActionResult,
} from "@/app/actions/admin";

const initialResult: ActionResult = { ok: false };

export default function SettingsFormClient({
  settings,
}: {
  settings: SiteSettingsOut;
}) {
  const [state, action, pending] = useActionState(
    updateSiteSettingsAction,
    initialResult,
  );

  return (
    <Card className="max-w-2xl p-6 sm:p-8">
      <form action={action} method="POST" className="space-y-6">
        {state.message && (
          <p
            role="status"
            aria-live="polite"
            className={`rounded-xl p-4 text-sm font-medium ${
              state.ok
                ? "bg-primary/20 text-foreground"
                : "bg-destructive/10 text-destructive"
            }`}
          >
            {state.message}
          </p>
        )}

        <Input
          type="email"
          name="contact_email"
          label="Public Contact Email"
          defaultValue={settings.contact_email}
          identifierField
          hint="Displayed on the Email card at lerhem.dev/contact. Leave blank to hide."
        />

        <Input
          type="tel"
          name="whatsapp_number"
          label="Public WhatsApp Number"
          defaultValue={settings.whatsapp_number}
          inputMode="tel"
          identifierField
          hint="Include your country code (e.g. +234 801 234 5678). Renders a direct wa.me chat card on lerhem.dev/contact when set, or stays hidden when blank."
        />

        <Input
          name="location"
          label="Public Location"
          defaultValue={settings.location}
          hint="Displayed on the Based in card at lerhem.dev/contact."
        />

        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4">
          <input
            type="checkbox"
            id="prefer_whatsapp_on_contact"
            name="prefer_whatsapp_on_contact"
            defaultChecked={settings.prefer_whatsapp_on_contact}
            className="mt-1 size-4 accent-secondary"
          />
          <div>
            <label
              htmlFor="prefer_whatsapp_on_contact"
              className="cursor-pointer text-sm font-medium text-foreground"
            >
              Ask visitors specifically for a WhatsApp number (not just any phone number)
            </label>
            <p className="mt-1 text-xs text-muted-foreground">
              When enabled, the contact form labels the field &ldquo;WhatsApp
              Number&rdquo; and prompts leads to include their country code so
              you can message them directly on WhatsApp.
            </p>
          </div>
        </div>

        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Saving settings…" : "Save Contact Settings"}
        </Button>
      </form>
    </Card>
  );
}

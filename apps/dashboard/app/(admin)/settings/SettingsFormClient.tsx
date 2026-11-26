"use client";

import { useActionState, useId, useState } from "react";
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
  const hintId = useId();
  const [contactEmail, setContactEmail] = useState(settings.contact_email);
  const [whatsappNumber, setWhatsappNumber] = useState(
    settings.whatsapp_number,
  );
  const [location, setLocation] = useState(settings.location);
  const [preferWhatsapp, setPreferWhatsapp] = useState(
    settings.prefer_whatsapp_on_contact,
  );

  const [state, action, pending] = useActionState(
    updateSiteSettingsAction,
    initialResult,
  );

  return (
    <Card className="max-w-2xl p-6 sm:p-8">
      <form action={action} method="POST" className="space-y-6">
        {state.message && (
          <p
            role={state.ok ? "status" : "alert"}
            aria-live="polite"
            className={`rounded-xl p-4 text-sm font-medium ${
              state.ok
                ? "bg-primary/20 text-foreground"
                : "border border-destructive/30 bg-destructive/10 text-destructive"
            }`}
          >
            {state.message}
          </p>
        )}

        <Input
          type="email"
          name="contact_email"
          label="Public Contact Email"
          value={contactEmail}
          onChange={(e) => setContactEmail(e.currentTarget.value)}
          autoComplete="email"
          identifierField
          hint="Displayed on the Email card at lerhem.dev/contact. Leave blank to hide."
        />

        <Input
          type="tel"
          name="whatsapp_number"
          label="Public WhatsApp Number"
          value={whatsappNumber}
          onChange={(e) => setWhatsappNumber(e.currentTarget.value)}
          inputMode="tel"
          autoComplete="tel"
          identifierField
          hint="Include your country code (e.g. +234 801 234 5678). Renders a direct wa.me chat card on lerhem.dev/contact when set, or stays hidden when blank."
        />

        <Input
          name="location"
          label="Public Location"
          value={location}
          onChange={(e) => setLocation(e.currentTarget.value)}
          hint="Displayed on the Based in card at lerhem.dev/contact."
        />

        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4">
          <input
            type="checkbox"
            id="prefer_whatsapp_on_contact"
            name="prefer_whatsapp_on_contact"
            checked={preferWhatsapp}
            onChange={(e) => setPreferWhatsapp(e.currentTarget.checked)}
            aria-describedby={hintId}
            className="mt-1 size-4 accent-secondary"
          />
          <div className="min-w-0">
            <label
              htmlFor="prefer_whatsapp_on_contact"
              className="cursor-pointer text-sm font-medium text-foreground"
            >
              Ask visitors specifically for a WhatsApp number (not just any phone
              number)
            </label>
            <p id={hintId} className="mt-1 text-xs text-muted-foreground">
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

"use client";

import { useActionState, useId, useState } from "react";
import {
  IconBrandWhatsapp,
  IconCalendarEvent,
  IconCheck,
  IconEye,
  IconMail,
  IconMapPin,
  IconPhone,
} from "@tabler/icons-react";
import type { SiteSettingsOut } from "@lerhem/api-client";
import { Button, Card, Input } from "@lerhem/ui";
import {
  updateSiteSettingsAction,
  type ActionResult,
} from "@/app/actions/admin";
import { StatusBadge } from "@/components/StatusBadge";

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
  const [availabilityStatus, setAvailabilityStatus] = useState(
    settings.availability_status || "AVAILABLE",
  );
  const [availabilityNote, setAvailabilityNote] = useState(
    settings.availability_note || "",
  );
  const [preferWhatsapp, setPreferWhatsapp] = useState(
    settings.prefer_whatsapp_on_contact,
  );

  const [state, action, pending] = useActionState(
    updateSiteSettingsAction,
    initialResult,
  );

  const whatsappDigits = whatsappNumber.replace(/\D/g, "");

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
      {/* Start Column: Settings Form */}
      <Card className="min-w-0 p-6 sm:p-8 lg:col-span-7">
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

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <IconMail size={15} stroke={1.75} aria-hidden="true" />
              <span>Email Channel</span>
            </div>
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
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <IconBrandWhatsapp size={15} stroke={1.75} aria-hidden="true" />
              <span>WhatsApp Direct Link</span>
            </div>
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
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <IconMapPin size={15} stroke={1.75} aria-hidden="true" />
              <span>Location Card</span>
            </div>
            <Input
              name="location"
              label="Public Location"
              value={location}
              onChange={(e) => setLocation(e.currentTarget.value)}
              hint="Displayed on the Based in card at lerhem.dev/contact."
            />
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <IconCalendarEvent size={15} stroke={1.75} aria-hidden="true" />
              <span>Booking Availability (shown on lerhem.dev &amp; contact)</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={`${hintId}-avail`}
                  className="text-sm font-medium text-foreground"
                >
                  Availability status
                </label>
                <select
                  id={`${hintId}-avail`}
                  name="availability_status"
                  value={availabilityStatus}
                  onChange={(e) => setAvailabilityStatus(e.currentTarget.value)}
                  className="form-control rounded-xl border border-input bg-background px-4 py-3 text-foreground"
                >
                  <option value="AVAILABLE">Available for new projects</option>
                  <option value="LIMITED">Limited availability</option>
                  <option value="BOOKED">Currently booked</option>
                </select>
              </div>
              <Input
                name="availability_note"
                label="Custom status note (optional)"
                value={availabilityNote}
                onChange={(e) => setAvailabilityNote(e.currentTarget.value)}
                hint="e.g. Booking January builds"
              />
            </div>
          </div>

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
                Ask visitors specifically for a WhatsApp number (not just any
                phone number)
              </label>
              <p id={hintId} className="mt-1 text-xs text-muted-foreground">
                When enabled, the contact form labels the field &ldquo;WhatsApp
                Number&rdquo; and prompts leads to include their country code so
                you can message them directly on WhatsApp.
              </p>
            </div>
          </div>

          <Button type="submit" variant="primary" disabled={pending}>
            <IconCheck size={16} stroke={2} aria-hidden="true" />
            <span>
              {pending ? "Saving settings…" : "Save Contact Settings"}
            </span>
          </Button>
        </form>
      </Card>

      {/* End Column: Live Public Contact Preview */}
      <aside
        aria-labelledby="public-contact-preview-heading"
        className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-xs lg:col-span-5"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/25 px-6 py-4">
          <div className="flex items-center gap-2">
            <IconEye
              size={18}
              stroke={1.75}
              className="text-secondary"
              aria-hidden="true"
            />
            <h2
              id="public-contact-preview-heading"
              className="font-heading text-base font-bold text-foreground"
            >
              Public Contact Preview
            </h2>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            lerhem.dev/contact
          </span>
        </div>

        <ul className="divide-y divide-border">
          <li className="flex items-start justify-between gap-3 px-6 py-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                <IconCalendarEvent size={16} stroke={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">
                  Availability
                </p>
                <p className="mt-0.5 text-sm font-medium text-foreground break-words">
                  {availabilityNote.trim() ||
                    (availabilityStatus === "AVAILABLE"
                      ? "Available for new projects"
                      : availabilityStatus === "LIMITED"
                        ? "Limited availability"
                        : "Currently booked")}
                </p>
              </div>
            </div>
            <StatusBadge
              tone={
                availabilityStatus === "AVAILABLE"
                  ? "primary"
                  : availabilityStatus === "LIMITED"
                    ? "secondary"
                    : "neutral"
              }
            >
              {availabilityStatus}
            </StatusBadge>
          </li>

          <li className="flex items-start justify-between gap-3 px-6 py-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                <IconMail size={16} stroke={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">
                  Email Us
                </p>
                <p className="mt-0.5 text-sm font-medium text-foreground break-all">
                  {contactEmail.trim() || "Hidden when blank"}
                </p>
              </div>
            </div>
            <StatusBadge tone={contactEmail.trim() ? "primary" : "neutral"}>
              {contactEmail.trim() ? "Visible" : "Hidden"}
            </StatusBadge>
          </li>

          <li className="flex items-start justify-between gap-3 px-6 py-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                <IconBrandWhatsapp
                  size={16}
                  stroke={1.75}
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">
                  WhatsApp Chat
                </p>
                <p className="mt-0.5 text-sm font-medium text-foreground break-words tabular-nums">
                  {whatsappNumber.trim() || "Hidden when blank"}
                </p>
                {whatsappDigits && (
                  <p className="mt-0.5 truncate font-mono text-xs text-secondary">
                    wa.me/{whatsappDigits}
                  </p>
                )}
              </div>
            </div>
            <StatusBadge tone={whatsappDigits ? "primary" : "neutral"}>
              {whatsappDigits ? "Visible" : "Hidden"}
            </StatusBadge>
          </li>

          <li className="flex items-start justify-between gap-3 px-6 py-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                <IconMapPin size={16} stroke={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">
                  Based in
                </p>
                <p className="mt-0.5 text-sm font-medium text-foreground break-words">
                  {location.trim() || "Hidden when blank"}
                </p>
              </div>
            </div>
            <StatusBadge tone={location.trim() ? "primary" : "neutral"}>
              {location.trim() ? "Visible" : "Hidden"}
            </StatusBadge>
          </li>

          <li className="flex items-start justify-between gap-3 px-6 py-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                {preferWhatsapp ? (
                  <IconBrandWhatsapp
                    size={16}
                    stroke={1.75}
                    aria-hidden="true"
                  />
                ) : (
                  <IconPhone size={16} stroke={1.75} aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">
                  Form Field Prompt
                </p>
                <p className="mt-0.5 text-sm font-medium text-foreground">
                  {preferWhatsapp
                    ? "WhatsApp Number (with country code)"
                    : "Phone Number"}
                </p>
              </div>
            </div>
          </li>
        </ul>
      </aside>
    </div>
  );
}

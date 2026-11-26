import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { Badge, Card, ResponsiveTable } from "@lerhem/ui";
import { updateInquiryStatusAction } from "@/app/actions/admin";
import { TablePageSkeleton } from "@/components/AdminSkeletons";
import SubmitButton from "@/components/SubmitButton";
import { formatStatusLabel } from "@/lib/formatters";
import { requireAdminSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Project Inquiries | leRhem Portal",
};

const statuses = [
  "NEW",
  "IN_REVIEW",
  "PROPOSAL_SENT",
  "CONVERTED",
  "ARCHIVED",
] as const;

async function InquiriesContent() {
  const { accessToken } = await requireAdminSession();
  const inquiries = await createApiClient({ accessToken }).listInquiries();

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
            Project Inquiries
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Leads captured from the public contact page on lerhem.dev.
          </p>
        </div>
        <Link
          href="/settings"
          className="inline-flex min-h-10 w-fit shrink-0 items-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Contact Settings
        </Link>
      </header>

      {inquiries.length === 0 ? (
        <Card className="space-y-2 p-8 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">No inquiries yet</p>
          <p>
            Submissions from lerhem.dev/contact land here instantly with direct
            WhatsApp follow-up links.
          </p>
        </Card>
      ) : (
        <ResponsiveTable
          caption="Submitted project inquiries"
          headers={["Lead", "Budget & Timeline", "Summary", "Status", "Update"]}
        >
          {inquiries.map((lead) => (
            <tr key={lead.id}>
              <th
                scope="row"
                className="min-w-44 px-4 py-4 text-start font-medium text-foreground"
              >
                <div className="break-words">{lead.name}</div>
                <div className="text-xs font-normal text-muted-foreground break-all">
                  {lead.email}
                  {lead.company ? ` • ${lead.company}` : ""}
                </div>
                {lead.phone && (
                  <div className="mt-1 text-xs font-medium">
                    <a
                      href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-sm text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      WhatsApp: {lead.phone} &nearr;
                    </a>
                  </div>
                )}
              </th>
              <td
                data-label="Budget & Timeline"
                className="px-4 py-4 text-muted-foreground"
              >
                <div className="tabular-nums">
                  {lead.budget_range || "Unspecified"}
                </div>
                {lead.timeline && (
                  <div className="text-xs">{lead.timeline}</div>
                )}
              </td>
              <td
                data-label="Summary"
                className="max-w-md px-4 py-4 text-foreground"
              >
                <p className="line-clamp-3 break-words">
                  {lead.project_summary}
                </p>
              </td>
              <td data-label="Status" className="px-4 py-4">
                <Badge variant={lead.status === "NEW" ? "primary" : "outline"}>
                  {formatStatusLabel(lead.status)}
                </Badge>
              </td>
              <td data-label="Update" className="px-4 py-4">
                <form
                  action={updateInquiryStatusAction}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input type="hidden" name="inquiry_id" value={lead.id} />
                  <label
                    htmlFor={`status-${lead.id}`}
                    className="visually-hidden"
                  >
                    Status for {lead.name}
                  </label>
                  <select
                    id={`status-${lead.id}`}
                    name="status"
                    defaultValue={lead.status}
                    className="min-h-10 rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {statuses.map((st) => (
                      <option key={st} value={st}>
                        {formatStatusLabel(st)}
                      </option>
                    ))}
                  </select>
                  <SubmitButton
                    variant="outline"
                    size="sm"
                    pendingLabel="Saving…"
                    aria-label={`Save status for ${lead.name}`}
                  >
                    Save
                  </SubmitButton>
                </form>
              </td>
            </tr>
          ))}
        </ResponsiveTable>
      )}
    </div>
  );
}

export default function InquiriesPage() {
  return (
    <Suspense fallback={<TablePageSkeleton label="Loading inquiries" />}>
      <InquiriesContent />
    </Suspense>
  );
}

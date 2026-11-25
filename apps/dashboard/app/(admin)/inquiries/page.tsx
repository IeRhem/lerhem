import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { Badge, Button, Card, ResponsiveTable } from "@lerhem/ui";
import { updateInquiryStatusAction } from "@/app/actions/admin";
import { requireAdminSession } from "@/lib/session";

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
      <header>
        <p className="text-xs font-semibold tracking-wider text-secondary uppercase">
          Lead Pipeline
        </p>
        <h1 className="mt-1 font-heading text-3xl font-bold text-foreground">
          Project Inquiries
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Leads captured from the public `/contact` page on `lerhem.dev`.
        </p>
      </header>

      {inquiries.length === 0 ? (
        <Card className="p-8 text-muted-foreground">
          No inquiries yet. Submissions on `lerhem.dev/contact` land here
          instantly.
        </Card>
      ) : (
        <ResponsiveTable
          caption="Submitted project inquiries"
          headers={["Lead", "Budget & Timeline", "Summary", "Status", "Update"]}
        >
          {inquiries.map((lead) => (
            <tr key={lead.id}>
              <th scope="row" className="px-4 py-4 text-left font-medium text-foreground">
                <div>{lead.name}</div>
                <div className="text-xs font-normal text-muted-foreground">
                  {lead.email}
                  {lead.company ? ` • ${lead.company}` : ""}
                </div>
                {lead.phone && (
                  <div className="mt-1 text-xs font-medium">
                    <a
                      href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-secondary hover:underline"
                    >
                      WhatsApp: {lead.phone} &nearr;
                    </a>
                  </div>
                )}
              </th>
              <td data-label="Budget & Timeline" className="px-4 py-4 text-muted-foreground">
                <div>{lead.budget_range || "Unspecified"}</div>
                {lead.timeline && (
                  <div className="text-xs">{lead.timeline}</div>
                )}
              </td>
              <td data-label="Summary" className="max-w-md px-4 py-4 text-foreground">
                <p className="line-clamp-3">{lead.project_summary}</p>
              </td>
              <td data-label="Status" className="px-4 py-4">
                <Badge variant={lead.status === "NEW" ? "primary" : "outline"}>
                  {lead.status}
                </Badge>
              </td>
              <td data-label="Update" className="px-4 py-4">
                <form
                  action={updateInquiryStatusAction}
                  className="flex items-center gap-2"
                >
                  <input type="hidden" name="inquiry_id" value={lead.id} />
                  <label htmlFor={`status-${lead.id}`} className="visually-hidden">
                    Status for {lead.name}
                  </label>
                  <select
                    id={`status-${lead.id}`}
                    name="status"
                    defaultValue={lead.status}
                    className="min-h-10 rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                  >
                    {statuses.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" variant="outline" size="sm">
                    Save
                  </Button>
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
    <Suspense
      fallback={
        <p className="text-sm text-muted-foreground">Loading inquiries…</p>
      }
    >
      <InquiriesContent />
    </Suspense>
  );
}

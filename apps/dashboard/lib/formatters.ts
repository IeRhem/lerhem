const STATUS_LABELS: Record<string, string> = {
  NEW: "New",
  IN_REVIEW: "In review",
  PROPOSAL_SENT: "Proposal sent",
  CONVERTED: "Converted",
  ARCHIVED: "Archived",
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  DONE: "Done",
  ACTIVE: "Active",
  PAUSED: "Paused",
  DRAFT: "Draft",
  PUBLISHED: "Published",
};

export function formatStatusLabel(status: string): string {
  if (STATUS_LABELS[status]) {
    return STATUS_LABELS[status];
  }
  return status
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

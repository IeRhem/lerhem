import type { components } from "./schema";

export type Schemas = components["schemas"];
export type UserOut = Schemas["UserOut"];
export type TokenPairOut = Schemas["TokenPairOut"];
export type SessionOut = Schemas["SessionOut"];
export type RevokeSessionOut = Schemas["RevokeSessionOut"];
export type RevokeOtherSessionsOut = Schemas["RevokeOtherSessionsOut"];
export type InviteOut = Schemas["InviteOut"];
export type InviteListOut = Schemas["InviteListOut"];
export type ActionDetailOut = Schemas["ActionDetailOut"];
export type CaseStudyPublicOut = Schemas["CaseStudyPublicOut"];
export type CaseStudyAdminOut = Schemas["CaseStudyAdminOut"];
export type CaseStudyWriteIn = Schemas["CaseStudyWriteIn"];
export type JournalEntryPublicOut = Schemas["JournalEntryPublicOut"];
export type JournalEntryAdminOut = Schemas["JournalEntryAdminOut"];
export type JournalEntryWriteIn = Schemas["JournalEntryWriteIn"];
export type SiteSettingsOut = Schemas["SiteSettingsOut"];
export type SiteSettingsUpdateIn = Schemas["SiteSettingsUpdateIn"];
export type TestimonialPublicOut = Schemas["TestimonialPublicOut"];
export type TestimonialAdminOut = Schemas["TestimonialAdminOut"];
export type TestimonialWriteIn = Schemas["TestimonialWriteIn"];
export type PortalTestimonialIn = Schemas["PortalTestimonialIn"];
export type InquiryCreateIn = Schemas["InquiryCreateIn"];
export type InquirySubmittedOut = Schemas["InquirySubmittedOut"];
export type InquiryAdminOut = Schemas["InquiryAdminOut"];
export type ClientOrganizationOut = Schemas["ClientOrganizationOut"];
export type ClientOrganizationCreateIn = Schemas["ClientOrganizationCreateIn"];
export type ClientOrganizationUpdateIn = Schemas["ClientOrganizationUpdateIn"];
export type AdminOverviewOut = Schemas["AdminOverviewOut"];
export type AdminProjectOut = Schemas["AdminProjectOut"];
export type GitHubRepoOut = Schemas["GitHubRepoOut"];
export type GitHubRepoListOut = Schemas["GitHubRepoListOut"];
export type ProjectCreateIn = Schemas["ProjectCreateIn"];
export type MilestoneOut = Schemas["MilestoneOut"];
export type MilestoneCreateIn = Schemas["MilestoneCreateIn"];
export type ProjectDocumentOut = Schemas["ProjectDocumentOut"];
export type AdminTaskOut = Schemas["AdminTaskOut"];
export type TaskCreateIn = Schemas["TaskCreateIn"];
export type TaskDetailOut = Schemas["TaskDetailOut"];
export type SubtaskOut = Schemas["SubtaskOut"];
export type SubtaskCreateIn = WithOptional<
  Schemas["SubtaskCreateIn"],
  "notes" | "status" | "duration_minutes" | "depends_on_id" | "order"
>;
export type SubtaskUpdateIn = Schemas["SubtaskUpdateIn"];
export type StandaloneTaskCreateIn = WithOptional<
  Schemas["StandaloneTaskCreateIn"],
  | "project_id"
  | "milestone_id"
  | "plan_goal_id"
  | "description"
  | "status"
  | "priority"
  | "category"
  | "is_client_visible"
  | "internal_notes"
  | "scheduled_date"
  | "start_time"
  | "duration_minutes"
  | "due_date"
>;
export type StandaloneTaskUpdateIn = Schemas["StandaloneTaskUpdateIn"];
export type PlanGoalOut = Schemas["PlanGoalOut"];
export type PlanGoalCreateIn = WithOptional<
  Schemas["PlanGoalCreateIn"],
  "parent_id" | "description" | "period_type" | "category" | "status"
>;
export type PlanGoalUpdateIn = Schemas["PlanGoalUpdateIn"];
export type PortalProjectOut = Schemas["PortalProjectOut"];
export type PortalEndpointStatusOut = Schemas["PortalEndpointStatusOut"];
export type PortalBillingOut = Schemas["PortalBillingOut"];
export type PortalProposalOut = Schemas["PortalProposalOut"];
export type PortalStandaloneInvoiceOut = Schemas["PortalStandaloneInvoiceOut"];
export type PortalTaskOut = Schemas["PortalTaskOut"];
export type NotificationOut = Schemas["NotificationOut"];
export type TrackedRepositorySummaryOut = Schemas["TrackedRepositorySummaryOut"];
export type TrackedRepositoryDetailOut = Schemas["TrackedRepositoryDetailOut"];
export type PackageDependencyOut = Schemas["PackageDependencyOut"];
export type SecurityAlertOut = Schemas["SecurityAlertOut"];
export type RepoSyncOut = Schemas["RepoSyncOut"];
export type RepoScanResultOut = Schemas["RepoScanResultOut"];
export type ScanAllReposOut = Schemas["ScanAllReposOut"];
type WithOptional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type EndpointMonitorOut = Schemas["EndpointMonitorOut"];
export type EndpointMonitorCreateIn = WithOptional<
  Schemas["EndpointMonitorCreateIn"],
  "environment" | "project_id"
>;
export type ProposalOut = Schemas["ProposalOut"];
export type PublicProposalOut = Schemas["PublicProposalOut"];
export type ProposalLineItemIn = WithOptional<
  Schemas["ProposalLineItemIn"],
  "description" | "due_date"
>;
export type ProposalCreateIn = Omit<
  WithOptional<
    Schemas["ProposalCreateIn"],
    | "organization_id"
    | "inquiry_id"
    | "summary"
    | "scope_markdown"
    | "currency"
    | "valid_until"
    | "items"
  >,
  "items"
> & { items?: ProposalLineItemIn[] };
export type ProposalUpdateIn = Schemas["ProposalUpdateIn"];
export type ProposalRespondIn = WithOptional<
  Schemas["ProposalRespondIn"],
  "signer_name" | "feedback"
>;
export type ProposalConvertOut = Schemas["ProposalConvertOut"];
export type BillingInvoiceItemOut = Schemas["BillingInvoiceItemOut"];
export type StandaloneInvoiceCreateIn = WithOptional<
  Schemas["StandaloneInvoiceCreateIn"],
  "project_id" | "description" | "currency" | "status" | "due_date" | "payment_url"
>;
export type StandaloneInvoiceUpdateIn = Schemas["StandaloneInvoiceUpdateIn"];
export type AnalyticsSummaryOut = Schemas["AnalyticsSummaryOut"];
export type PageViewIn = WithOptional<Schemas["PageViewIn"], "referrer">;

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export interface ApiClientOptions {
  baseUrl?: string;
  accessToken?: string;
  fetchInit?: RequestInit;
}

function readEnv(key: string): string | undefined {
  const proc = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process;
  return proc?.env?.[key];
}

export function getDefaultApiBaseUrl(): string {
  if (typeof window === "undefined") {
    return (
      readEnv("API_INTERNAL_URL") ||
      readEnv("NEXT_PUBLIC_API_URL") ||
      "http://127.0.0.1:8000"
    ).replace(/\/$/, "");
  }
  return (readEnv("NEXT_PUBLIC_API_URL") || "http://localhost:8000").replace(
    /\/$/,
    "",
  );
}

export function createApiClient(options: ApiClientOptions = {}) {
  const baseUrl = (options.baseUrl || getDefaultApiBaseUrl()).replace(/\/$/, "");

  async function request<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const headers = new Headers(options.fetchInit?.headers);
    if (init.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }
    if (options.accessToken) {
      headers.set("Authorization", `Bearer ${options.accessToken}`);
    }
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`${baseUrl}${path}`, {
      ...options.fetchInit,
      ...init,
      headers,
    });

    if (!response.ok) {
      let detail = `Request failed (${response.status})`;
      try {
        const body = (await response.json()) as { detail?: unknown };
        if (typeof body?.detail === "string") {
          detail = body.detail;
        } else if (Array.isArray(body?.detail)) {
          detail = body.detail
            .map((item: { loc?: unknown[]; msg?: string }) => {
              const field = Array.isArray(item?.loc)
                ? String(item.loc[item.loc.length - 1] ?? "")
                : "";
              return field && item?.msg
                ? `${field}: ${item.msg}`
                : item?.msg || JSON.stringify(item);
            })
            .join(" | ");
        }
      } catch {
        // Ignore non-JSON error payloads
      }
      throw new ApiError(response.status, detail);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  return {
    health: () => request<Schemas["HealthOut"]>("/api/v1/health"),

    // Auth
    login: (payload: Schemas["LoginIn"]) =>
      request<TokenPairOut>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    refresh: (refresh: string) =>
      request<TokenPairOut>("/api/v1/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refresh }),
      }),
    logout: (refresh?: string) =>
      request<{ ok: boolean }>("/api/v1/auth/logout", {
        method: "POST",
        body: JSON.stringify(refresh ? { refresh } : {}),
      }),
    listSessions: () => request<SessionOut[]>("/api/v1/auth/sessions"),
    revokeSession: (sessionId: string) =>
      request<RevokeSessionOut>(
        `/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`,
        {
          method: "DELETE",
        },
      ),
    revokeOtherSessions: () =>
      request<RevokeOtherSessionsOut>("/api/v1/auth/sessions/revoke-others", {
        method: "POST",
      }),
    verifyMagicLink: (payload: Schemas["MagicLinkVerifyIn"]) =>
      request<TokenPairOut>("/api/v1/auth/magic-link/verify", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    getMe: () => request<UserOut>("/api/v1/auth/me"),
    updateMe: (payload: Schemas["AccountUpdateIn"]) =>
      request<UserOut>("/api/v1/auth/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    changePassword: (payload: Schemas["PasswordChangeIn"]) =>
      request<{ ok: boolean }>("/api/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    createInvite: (payload: Schemas["InviteCreateIn"]) =>
      request<InviteOut>("/api/v1/auth/invites", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    listInvites: (params?: { limit?: number; offset?: number }) => {
      const search = new URLSearchParams();
      if (params?.limit !== undefined) {
        search.set("limit", String(params.limit));
      }
      if (params?.offset !== undefined) {
        search.set("offset", String(params.offset));
      }
      const suffix = search.toString();
      return request<InviteListOut>(
        `/api/v1/auth/invites${suffix ? `?${suffix}` : ""}`,
      );
    },
    revokeInvite: (inviteId: string) =>
      request<void>(`/api/v1/auth/invites/${inviteId}`, {
        method: "DELETE",
      }),
    resendInvite: (inviteId: string) =>
      request<InviteOut>(`/api/v1/auth/invites/${inviteId}/resend`, {
        method: "POST",
      }),
    requestPasswordReset: (email: string) =>
      request<ActionDetailOut>("/api/v1/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    confirmPasswordReset: (payload: Schemas["PasswordResetConfirmIn"]) =>
      request<ActionDetailOut>("/api/v1/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    // Public Portfolio & Inquiries
    getSiteSettings: () =>
      request<SiteSettingsOut>("/api/v1/content/site-settings"),
    listPublishedCaseStudies: () =>
      request<CaseStudyPublicOut[]>("/api/v1/content/case-studies"),
    getPublishedCaseStudy: (slug: string) =>
      request<CaseStudyPublicOut>(
        `/api/v1/content/case-studies/${encodeURIComponent(slug)}`,
      ),
    listPublishedJournalEntries: () =>
      request<JournalEntryPublicOut[]>("/api/v1/content/journal"),
    listPublishedTestimonials: () =>
      request<TestimonialPublicOut[]>("/api/v1/content/testimonials"),
    getPublishedJournalEntry: (slug: string) =>
      request<JournalEntryPublicOut>(
        `/api/v1/content/journal/${encodeURIComponent(slug)}`,
      ),
    submitInquiry: (payload: InquiryCreateIn) =>
      request<InquirySubmittedOut>("/api/v1/inquiries", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    // Notifications
    listNotifications: () => request<NotificationOut[]>("/api/v1/notifications"),
    markNotificationRead: (id: string) =>
      request<NotificationOut>(`/api/v1/notifications/${id}/read`, {
        method: "POST",
      }),
    markAllNotificationsRead: () =>
      request<Schemas["MarkAllReadOut"]>("/api/v1/notifications/read-all", {
        method: "POST",
      }),

    // Admin Overview & CRM
    getAdminOverview: () => request<AdminOverviewOut>("/api/v1/admin/overview"),
    listInquiries: () => request<InquiryAdminOut[]>("/api/v1/admin/inquiries"),
    updateInquiryStatus: (id: string, status: string) =>
      request<InquiryAdminOut>(`/api/v1/admin/inquiries/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    adminConvertInquiry: (
      inquiryId: string,
      payload: Schemas["InquiryConvertIn"],
    ) =>
      request<Schemas["InquiryConvertOut"]>(
        `/api/v1/admin/inquiries/${inquiryId}/convert`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      ),
    listClients: () => request<ClientOrganizationOut[]>("/api/v1/admin/clients"),
    createClient: (payload: ClientOrganizationCreateIn) =>
      request<ClientOrganizationOut>("/api/v1/admin/clients", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    updateClient: (
      orgId: string,
      payload: Schemas["ClientOrganizationUpdateIn"],
    ) =>
      request<ClientOrganizationOut>(`/api/v1/admin/clients/${orgId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    deleteClient: (orgId: string) =>
      request<void>(`/api/v1/admin/clients/${orgId}`, {
        method: "DELETE",
      }),

    // Admin Content CMS
    adminGetSiteSettings: () =>
      request<SiteSettingsOut>("/api/v1/admin/site-settings"),
    adminUpdateSiteSettings: (payload: SiteSettingsUpdateIn) =>
      request<SiteSettingsOut>("/api/v1/admin/site-settings", {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    adminListCaseStudies: () =>
      request<CaseStudyAdminOut[]>("/api/v1/admin/case-studies"),
    adminCreateCaseStudy: (payload: CaseStudyWriteIn) =>
      request<CaseStudyAdminOut>("/api/v1/admin/case-studies", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminImportCaseStudyFromGithub: (
      payload: Schemas["CaseStudyGitHubImportIn"],
    ) =>
      request<CaseStudyAdminOut>("/api/v1/admin/case-studies/import-github", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminUpdateCaseStudy: (id: string, payload: Schemas["CaseStudyPatchIn"]) =>
      request<CaseStudyAdminOut>(`/api/v1/admin/case-studies/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminDeleteCaseStudy: (id: string) =>
      request<void>(`/api/v1/admin/case-studies/${id}`, {
        method: "DELETE",
      }),
    adminSyncCaseStudyGithubReadme: (id: string) =>
      request<CaseStudyAdminOut>(
        `/api/v1/admin/case-studies/${id}/sync-github`,
        { method: "POST" },
      ),
    adminDraftCaseStudyFromProject: (projectId: string) =>
      request<CaseStudyAdminOut>(
        `/api/v1/admin/projects/${projectId}/draft-case-study`,
        { method: "POST" },
      ),
    adminListJournalEntries: () =>
      request<JournalEntryAdminOut[]>("/api/v1/admin/journal"),
    adminCreateJournalEntry: (payload: JournalEntryWriteIn) =>
      request<JournalEntryAdminOut>("/api/v1/admin/journal", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminUpdateJournalEntry: (
      id: string,
      payload: Schemas["JournalEntryPatchIn"],
    ) =>
      request<JournalEntryAdminOut>(`/api/v1/admin/journal/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminDeleteJournalEntry: (id: string) =>
      request<void>(`/api/v1/admin/journal/${id}`, {
        method: "DELETE",
      }),
    adminListTestimonials: () =>
      request<TestimonialAdminOut[]>("/api/v1/admin/testimonials"),
    adminCreateTestimonial: (payload: TestimonialWriteIn) =>
      request<TestimonialAdminOut>("/api/v1/admin/testimonials", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminUpdateTestimonial: (
      id: string,
      payload: Schemas["TestimonialPatchIn"],
    ) =>
      request<TestimonialAdminOut>(`/api/v1/admin/testimonials/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminDeleteTestimonial: (id: string) =>
      request<void>(`/api/v1/admin/testimonials/${id}`, {
        method: "DELETE",
      }),

    // Admin Projects, Milestones & Tasks
    adminListProjects: () =>
      request<AdminProjectOut[]>("/api/v1/admin/projects"),
    adminListGithubRepos: (includeForks = false) =>
      request<GitHubRepoListOut>(
        `/api/v1/admin/github/repos${includeForks ? "?include_forks=true" : ""}`,
      ),
    adminCreateProject: (payload: ProjectCreateIn) =>
      request<AdminProjectOut>("/api/v1/admin/projects", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminUpdateProject: (
      projectId: string,
      payload: Schemas["ProjectUpdateIn"],
    ) =>
      request<AdminProjectOut>(`/api/v1/admin/projects/${projectId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminDeleteProject: (projectId: string) =>
      request<void>(`/api/v1/admin/projects/${projectId}`, {
        method: "DELETE",
      }),
    adminCreateMilestone: (projectId: string, payload: MilestoneCreateIn) =>
      request<MilestoneOut>(`/api/v1/admin/projects/${projectId}/milestones`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminUpdateMilestone: (
      milestoneId: string,
      payload: Schemas["MilestoneUpdateIn"],
    ) =>
      request<MilestoneOut>(`/api/v1/admin/milestones/${milestoneId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminDeleteMilestone: (milestoneId: string) =>
      request<void>(`/api/v1/admin/milestones/${milestoneId}`, {
        method: "DELETE",
      }),
    adminCreateMilestoneCheckout: (milestoneId: string) =>
      request<MilestoneOut>(
        `/api/v1/admin/milestones/${milestoneId}/checkout`,
        {
          method: "POST",
        },
      ),
    adminCreateTask: (projectId: string, payload: TaskCreateIn) =>
      request<AdminTaskOut>(`/api/v1/admin/projects/${projectId}/tasks`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminUpdateTask: (taskId: string, payload: Schemas["TaskUpdateIn"]) =>
      request<AdminTaskOut>(`/api/v1/admin/tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminDeleteTask: (taskId: string) =>
      request<void>(`/api/v1/admin/tasks/${taskId}`, {
        method: "DELETE",
      }),
    adminDeleteDocument: (documentId: string) =>
      request<void>(`/api/v1/admin/documents/${documentId}`, {
        method: "DELETE",
      }),

    // Admin Repos, Dependency Watchdog & Uptime
    adminListTrackedRepos: () =>
      request<TrackedRepositorySummaryOut[]>("/api/v1/admin/repos"),
    adminSyncTrackedRepos: (includeForks = false) =>
      request<RepoSyncOut>(
        `/api/v1/admin/repos/sync?include_forks=${includeForks ? "true" : "false"}`,
        { method: "POST" },
      ),
    adminGetTrackedRepo: (repoId: string) =>
      request<TrackedRepositoryDetailOut>(`/api/v1/admin/repos/${repoId}`),
    adminUpdateTrackedRepo: (
      repoId: string,
      payload: Schemas["TrackedRepositoryUpdateIn"],
    ) =>
      request<TrackedRepositorySummaryOut>(`/api/v1/admin/repos/${repoId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminScanTrackedRepo: (repoId: string) =>
      request<RepoScanResultOut>(`/api/v1/admin/repos/${repoId}/scan`, {
        method: "POST",
      }),
    adminScanAllTrackedRepos: () =>
      request<ScanAllReposOut>("/api/v1/admin/repos/scan-all", {
        method: "POST",
      }),
    adminListSecurityAlerts: (status = "") =>
      request<SecurityAlertOut[]>(
        `/api/v1/admin/repos/alerts${status ? `?status=${encodeURIComponent(status)}` : ""}`,
      ),
    adminUpdateSecurityAlert: (
      alertId: string,
      payload: Schemas["SecurityAlertUpdateIn"],
    ) =>
      request<SecurityAlertOut>(`/api/v1/admin/repos/alerts/${alertId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminListUptimeMonitors: () =>
      request<EndpointMonitorOut[]>("/api/v1/admin/uptime"),
    adminCreateUptimeMonitor: (payload: EndpointMonitorCreateIn) =>
      request<EndpointMonitorOut>("/api/v1/admin/uptime", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminSyncUptimeMonitors: () =>
      request<EndpointMonitorOut[]>("/api/v1/admin/uptime/sync", {
        method: "POST",
      }),
    adminCheckUptimeMonitor: (monitorId: string) =>
      request<EndpointMonitorOut>(`/api/v1/admin/uptime/${monitorId}/check`, {
        method: "POST",
      }),
    adminDeleteUptimeMonitor: (monitorId: string) =>
      request<void>(`/api/v1/admin/uptime/${monitorId}`, {
        method: "DELETE",
      }),

    // Admin Proposals & Unified Billing
    adminListProposals: () =>
      request<ProposalOut[]>("/api/v1/admin/proposals"),
    adminCreateProposal: (payload: ProposalCreateIn) =>
      request<ProposalOut>("/api/v1/admin/proposals", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminUpdateProposal: (proposalId: string, payload: ProposalUpdateIn) =>
      request<ProposalOut>(`/api/v1/admin/proposals/${proposalId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminDeleteProposal: (proposalId: string) =>
      request<void>(`/api/v1/admin/proposals/${proposalId}`, {
        method: "DELETE",
      }),
    adminConvertProposalToProject: (proposalId: string) =>
      request<ProposalConvertOut>(
        `/api/v1/admin/proposals/${proposalId}/convert`,
        { method: "POST" },
      ),
    publicGetProposal: (publicToken: string) =>
      request<PublicProposalOut>(
        `/api/v1/proposals/${encodeURIComponent(publicToken)}`,
      ),
    publicRespondProposal: (publicToken: string, payload: ProposalRespondIn) =>
      request<PublicProposalOut>(
        `/api/v1/proposals/${encodeURIComponent(publicToken)}/respond`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      ),
    adminListBillingInvoices: () =>
      request<BillingInvoiceItemOut[]>("/api/v1/admin/billing/invoices"),
    adminCreateStandaloneInvoice: (payload: StandaloneInvoiceCreateIn) =>
      request<BillingInvoiceItemOut>("/api/v1/admin/billing/invoices", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminUpdateStandaloneInvoice: (
      invoiceId: string,
      payload: StandaloneInvoiceUpdateIn,
    ) =>
      request<BillingInvoiceItemOut>(
        `/api/v1/admin/billing/invoices/${invoiceId}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
      ),
    adminDeleteStandaloneInvoice: (invoiceId: string) =>
      request<void>(`/api/v1/admin/billing/invoices/${invoiceId}`, {
        method: "DELETE",
      }),

    // Tasks, Subtask Node Graph & Weekly/Monthly/Yearly Plans
    adminListTasks: (params?: {
      day?: string;
      start_date?: string;
      end_date?: string;
      project_id?: string;
      plan_goal_id?: string;
      category?: string;
      status?: string;
      priority?: string;
      q?: string;
    }) => {
      const sp = new URLSearchParams();
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          if (v) sp.set(k, v);
        }
      }
      const qs = sp.toString();
      return request<TaskDetailOut[]>(
        `/api/v1/admin/tasks${qs ? `?${qs}` : ""}`,
      );
    },
    adminCreateTaskStandalone: (payload: StandaloneTaskCreateIn) =>
      request<TaskDetailOut>("/api/v1/admin/tasks", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminGetTask: (taskId: string) =>
      request<TaskDetailOut>(`/api/v1/admin/tasks/${taskId}`),
    adminPatchTaskDetails: (
      taskId: string,
      payload: Partial<StandaloneTaskUpdateIn>,
    ) =>
      request<TaskDetailOut>(`/api/v1/admin/tasks/${taskId}/details`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminCreateSubtask: (taskId: string, payload: SubtaskCreateIn) =>
      request<SubtaskOut>(`/api/v1/admin/tasks/${taskId}/subtasks`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminUpdateSubtask: (
      subtaskId: string,
      payload: Partial<SubtaskUpdateIn>,
    ) =>
      request<SubtaskOut>(`/api/v1/admin/subtasks/${subtaskId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminDeleteSubtask: (subtaskId: string) =>
      request<void>(`/api/v1/admin/subtasks/${subtaskId}`, {
        method: "DELETE",
      }),
    adminListPlans: (periodType?: string) =>
      request<PlanGoalOut[]>(
        `/api/v1/admin/plans${periodType ? `?period_type=${encodeURIComponent(periodType)}` : ""}`,
      ),
    adminCreatePlan: (payload: PlanGoalCreateIn) =>
      request<PlanGoalOut>("/api/v1/admin/plans", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminUpdatePlan: (planId: string, payload: Partial<PlanGoalUpdateIn>) =>
      request<PlanGoalOut>(`/api/v1/admin/plans/${planId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    adminDeletePlan: (planId: string) =>
      request<void>(`/api/v1/admin/plans/${planId}`, {
        method: "DELETE",
      }),

    // Analytics
    adminGetAnalyticsSummary: (days = 30) =>
      request<AnalyticsSummaryOut>(
        `/api/v1/admin/analytics/summary?days=${encodeURIComponent(String(days))}`,
      ),
    trackPageView: (path: string, referrer = "") =>
      request<Schemas["PageViewAckOut"]>("/api/v1/analytics/pageview", {
        method: "POST",
        body: JSON.stringify({ path, referrer }),
        keepalive: true,
      }),

    // Client Portal
    portalListProjects: () =>
      request<PortalProjectOut[]>("/api/v1/portal/projects"),
    portalGetBilling: () =>
      request<PortalBillingOut>("/api/v1/portal/billing"),
    portalGetProject: (slug: string) =>
      request<PortalProjectOut>(
        `/api/v1/portal/projects/${encodeURIComponent(slug)}`,
      ),
    portalApproveMilestone: (milestoneId: string) =>
      request<MilestoneOut>(`/api/v1/portal/milestones/${milestoneId}/approve`, {
        method: "POST",
      }),
    portalSubmitTestimonial: (slug: string, payload: PortalTestimonialIn) =>
      request<TestimonialPublicOut>(
        `/api/v1/portal/projects/${encodeURIComponent(slug)}/testimonial`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      ),
    portalCreateTaskComment: (taskId: string, body: string) =>
      request<Schemas["TaskCommentOut"]>(
        `/api/v1/portal/tasks/${taskId}/comments`,
        {
          method: "POST",
          body: JSON.stringify({ body }),
        },
      ),
  };
}

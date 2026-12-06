from collections import defaultdict
from datetime import datetime, time, timedelta
from decimal import Decimal
import hashlib
from urllib.parse import urlparse
from django.conf import settings
from django.db.models import Count
from django.db.models.functions import TruncDate
from django.utils import timezone
from ninja import Router, Schema
from pydantic import Field

from config.auth import admin_auth, enforce_rate_limit
from crm.models import (
    Inquiry,
    InquiryStatus,
    Proposal,
    ProposalStatus,
    StandaloneInvoice,
    StandaloneInvoiceStatus,
)
from projects.models import (
    InvoiceStatus,
    Milestone,
    MilestoneStatus,
    Project,
    ProjectStatus,
    Task,
    TaskStatus,
)
from repos.models import AlertSeverity, AlertStatus, EndpointMonitor, SecurityAlert, TrackedRepository
from .models import PageViewEvent

public_analytics_router = Router(tags=["Public Analytics"])
admin_analytics_router = Router(tags=["Admin Analytics"], auth=admin_auth)


class PageViewIn(Schema):
    path: str = Field(..., min_length=1, max_length=255)
    referrer: str = ""


class PageViewAckOut(Schema):
    recorded: bool


class CurrencyRevenueOut(Schema):
    currency: str
    collected: float
    outstanding: float
    overdue: float
    draft: float


class FunnelAnalyticsOut(Schema):
    total_inquiries: int
    in_review: int
    proposal_sent: int
    converted: int
    conversion_rate_percent: float
    total_proposals: int
    accepted_proposals: int
    proposal_win_rate_percent: float


class DeliveryAnalyticsOut(Schema):
    total_projects: int
    active_projects: int
    completed_projects: int
    total_milestones: int
    completed_milestones: int
    total_tasks: int
    done_tasks: int
    task_completion_rate_percent: float


class OpsHealthAnalyticsOut(Schema):
    tracked_repos: int
    open_security_alerts: int
    critical_or_high_alerts: int
    endpoints_up: int
    endpoints_down: int


class PathCountOut(Schema):
    label: str
    views: int


class DailyViewsOut(Schema):
    date: str
    views: int


class TrafficAnalyticsOut(Schema):
    days: int
    total_views: int
    visitor_days: int
    top_pages: list[PathCountOut]
    top_referrers: list[PathCountOut]
    daily_views: list[DailyViewsOut]


class AnalyticsSummaryOut(Schema):
    revenue_by_currency: list[CurrencyRevenueOut]
    funnel: FunnelAnalyticsOut
    delivery: DeliveryAnalyticsOut
    ops_health: OpsHealthAnalyticsOut
    traffic: TrafficAnalyticsOut


def _first_party_referrer_hosts() -> set[str]:
    hosts: set[str] = {
        "lerhem.space",
        "www.lerhem.space",
        "dash.lerhem.space",
        "lerhem.dev",
        "www.lerhem.dev",
        "localhost",
        "127.0.0.1",
    }
    for attr in ("FRONTEND_URL", "DASHBOARD_PUBLIC_URL"):
        raw = getattr(settings, attr, "") or ""
        try:
            parsed = (urlparse(raw).hostname or "").lower()
        except ValueError:
            parsed = ""
        if parsed:
            hosts.add(parsed)
            if not parsed.startswith("www.") and "." in parsed:
                hosts.add(f"www.{parsed}")
    return hosts


@public_analytics_router.post(
    "/pageview",
    response={202: PageViewAckOut},
    operation_id="trackPageView",
)
def track_pageview(request, payload: PageViewIn):
    enforce_rate_limit(request, scope="pageview", limit=60, window_seconds=60)
    raw_path = payload.path.strip()
    if not raw_path.startswith("/"):
        raw_path = f"/{raw_path}"
    path = raw_path.split("?", 1)[0][:255]

    referrer_host = ""
    raw_ref = payload.referrer.strip()
    if raw_ref.startswith(("http://", "https://")):
        try:
            host = (urlparse(raw_ref).hostname or "").lower()
        except ValueError:
            host = ""
        if host and host not in _first_party_referrer_hosts():
            referrer_host = host[:160]

    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    ip = xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR", "")
    ua = request.META.get("HTTP_USER_AGENT", "")
    day_salt = timezone.localdate().isoformat()
    visitor_hash = hashlib.sha256(
        f"{settings.SECRET_KEY[:16]}:{day_salt}:{ip}:{ua}".encode("utf-8")
    ).hexdigest()

    PageViewEvent.objects.create(
        path=path,
        referrer_host=referrer_host,
        visitor_hash=visitor_hash,
    )
    return 202, PageViewAckOut(recorded=True)


@admin_analytics_router.get(
    "/analytics/summary",
    response=AnalyticsSummaryOut,
    operation_id="adminGetAnalyticsSummary",
)
def get_analytics_summary(request, days: int = 30):
    window_days = max(7, min(days, 90))
    today = timezone.localdate()
    start_date = today - timedelta(days=window_days - 1)
    since = timezone.make_aware(
        datetime.combine(start_date, time.min),
        timezone.get_current_timezone(),
    )

    # 1. Revenue by currency (Milestone + Standalone)
    rev_map: dict[str, dict[str, Decimal]] = defaultdict(
        lambda: {
            "collected": Decimal("0.00"),
            "outstanding": Decimal("0.00"),
            "overdue": Decimal("0.00"),
            "draft": Decimal("0.00"),
        }
    )

    for ms in Milestone.objects.select_related("project__organization").exclude(
        invoice_amount__isnull=True
    ):
        curr = (ms.project.organization.currency or "USD").upper()
        amt = Decimal(ms.invoice_amount or 0)
        if ms.invoice_status == InvoiceStatus.PAID:
            rev_map[curr]["collected"] += amt
        elif ms.invoice_status == InvoiceStatus.SENT:
            rev_map[curr]["outstanding"] += amt
            if ms.due_date and ms.due_date < today:
                rev_map[curr]["overdue"] += amt
        elif ms.invoice_status == InvoiceStatus.DRAFT:
            rev_map[curr]["draft"] += amt

    for inv in StandaloneInvoice.objects.exclude(status=StandaloneInvoiceStatus.VOID):
        curr = (inv.currency or "USD").upper()
        amt = Decimal(inv.amount or 0)
        if inv.status == StandaloneInvoiceStatus.PAID:
            rev_map[curr]["collected"] += amt
        elif inv.status == StandaloneInvoiceStatus.SENT:
            rev_map[curr]["outstanding"] += amt
            if inv.due_date and inv.due_date < today:
                rev_map[curr]["overdue"] += amt
        elif inv.status == StandaloneInvoiceStatus.DRAFT:
            rev_map[curr]["draft"] += amt

    revenue_by_currency = [
        CurrencyRevenueOut(
            currency=curr,
            collected=float(vals["collected"]),
            outstanding=float(vals["outstanding"]),
            overdue=float(vals["overdue"]),
            draft=float(vals["draft"]),
        )
        for curr, vals in sorted(rev_map.items())
    ]

    # 2. Inquiry & Proposal Funnel
    total_inquiries = Inquiry.objects.count()
    in_review = Inquiry.objects.filter(status=InquiryStatus.IN_REVIEW).count()
    proposal_sent = Inquiry.objects.filter(status=InquiryStatus.PROPOSAL_SENT).count()
    converted = Inquiry.objects.filter(status=InquiryStatus.CONVERTED).count()
    conv_rate = round((converted / total_inquiries) * 100, 1) if total_inquiries else 0.0

    total_proposals = Proposal.objects.count()
    accepted_proposals = Proposal.objects.filter(status=ProposalStatus.ACCEPTED).count()
    win_rate = round((accepted_proposals / total_proposals) * 100, 1) if total_proposals else 0.0

    # 3. Delivery velocity
    total_projects = Project.objects.count()
    active_projects = Project.objects.filter(
        status__in=[ProjectStatus.DISCOVERY, ProjectStatus.ACTIVE, ProjectStatus.REVIEW]
    ).count()
    completed_projects = Project.objects.filter(status=ProjectStatus.COMPLETED).count()
    total_milestones = Milestone.objects.count()
    completed_milestones = Milestone.objects.filter(
        status=MilestoneStatus.COMPLETED
    ).count()
    total_tasks = Task.objects.count()
    done_tasks = Task.objects.filter(status=TaskStatus.DONE).count()
    task_rate = round((done_tasks / total_tasks) * 100, 1) if total_tasks else 0.0

    # 4. Ops Health
    open_alerts_qs = SecurityAlert.objects.filter(status=AlertStatus.OPEN)
    ops_health = OpsHealthAnalyticsOut(
        tracked_repos=TrackedRepository.objects.count(),
        open_security_alerts=open_alerts_qs.count(),
        critical_or_high_alerts=open_alerts_qs.filter(
            severity__in=[AlertSeverity.CRITICAL, AlertSeverity.HIGH]
        ).count(),
        endpoints_up=EndpointMonitor.objects.filter(is_active=True, is_up=True).count(),
        endpoints_down=EndpointMonitor.objects.filter(is_active=True, is_up=False).count(),
    )

    # 5. Portfolio Traffic
    views_qs = PageViewEvent.objects.filter(created_at__gte=since)
    total_views = views_qs.count()
    visitor_days = views_qs.values("visitor_hash").distinct().count()

    top_pages = [
        PathCountOut(label=row["path"], views=row["count"])
        for row in views_qs.values("path")
        .annotate(count=Count("id"))
        .order_by("-count")[:8]
    ]
    top_referrers = [
        PathCountOut(label=row["referrer_host"], views=row["count"])
        for row in views_qs.exclude(referrer_host="")
        .values("referrer_host")
        .annotate(count=Count("id"))
        .order_by("-count")[:6]
    ]

    daily_map = {
        row["day"].isoformat(): row["count"]
        for row in views_qs.annotate(day=TruncDate("created_at"))
        .values("day")
        .annotate(count=Count("id"))
    }
    daily_views = []
    for offset in range(window_days - 1, -1, -1):
        d_str = (today - timedelta(days=offset)).isoformat()
        daily_views.append(DailyViewsOut(date=d_str, views=daily_map.get(d_str, 0)))

    return AnalyticsSummaryOut(
        revenue_by_currency=revenue_by_currency,
        funnel=FunnelAnalyticsOut(
            total_inquiries=total_inquiries,
            in_review=in_review,
            proposal_sent=proposal_sent,
            converted=converted,
            conversion_rate_percent=conv_rate,
            total_proposals=total_proposals,
            accepted_proposals=accepted_proposals,
            proposal_win_rate_percent=win_rate,
        ),
        delivery=DeliveryAnalyticsOut(
            total_projects=total_projects,
            active_projects=active_projects,
            completed_projects=completed_projects,
            total_milestones=total_milestones,
            completed_milestones=completed_milestones,
            total_tasks=total_tasks,
            done_tasks=done_tasks,
            task_completion_rate_percent=task_rate,
        ),
        ops_health=ops_health,
        traffic=TrafficAnalyticsOut(
            days=window_days,
            total_views=total_views,
            visitor_days=visitor_days,
            top_pages=top_pages,
            top_referrers=top_referrers,
            daily_views=daily_views,
        ),
    )

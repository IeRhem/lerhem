from ninja import NinjaAPI, Schema
from accounts.router import router as auth_router
from analytics.router import admin_analytics_router, public_analytics_router
from content.router import admin_content_router, public_content_router
from crm.proposals_router import admin_billing_router, public_proposals_router
from crm.router import admin_crm_router, public_crm_router
from notifications.router import router as notifications_router
from projects.router import (
    admin_projects_router,
    billing_webhook_router,
    portal_projects_router,
)
from projects.tasks_router import admin_tasks_router
from repos.router import admin_repos_router

api = NinjaAPI(
    title="leRhem API",
    version="1.0.0",
    description="API for leRhem portfolio, freelance operating system, and client portal.",
)


class HealthOut(Schema):
    status: str
    service: str


@api.get("/health", response=HealthOut, tags=["System"], operation_id="healthCheck")
def health_check(request):
    return HealthOut(status="ok", service="lerhem-api")


api.add_router("/auth", auth_router)
api.add_router("/content", public_content_router)
api.add_router("/analytics", public_analytics_router)
api.add_router("/proposals", public_proposals_router)
api.add_router("", public_crm_router)
api.add_router("/notifications", notifications_router)
api.add_router("/portal", portal_projects_router)
api.add_router("/admin", admin_crm_router)
api.add_router("/admin", admin_billing_router)
api.add_router("/admin", admin_content_router)
api.add_router("/admin", admin_projects_router)
api.add_router("/admin", admin_tasks_router)
api.add_router("/admin", admin_repos_router)
api.add_router("/admin", admin_analytics_router)
api.add_router("/webhooks", billing_webhook_router)

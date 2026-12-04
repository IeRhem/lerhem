import json
from django.core.cache import cache
from django.test import Client, TestCase
from accounts.models import User
from analytics.models import PageViewEvent
from crm.models import ClientOrganization
from projects.models import InvoiceStatus, Milestone, Project, Task, TaskStatus


class AnalyticsTestSuite(TestCase):
    def setUp(self) -> None:
        cache.clear()
        self.http = Client()
        self.admin = User.objects.create_superuser(
            email="rhema@lerhem.dev",
            password="AdminStrongPassword!123",
            full_name="Rhema Joseph",
        )
        login_res = self.http.post(
            "/api/v1/auth/login",
            data=json.dumps(
                {"email": "rhema@lerhem.dev", "password": "AdminStrongPassword!123"}
            ),
            content_type="application/json",
        )
        self.admin_headers = {
            "HTTP_AUTHORIZATION": f"Bearer {login_res.json()['access']}"
        }

    def test_pageview_tracking_and_analytics_summary(self) -> None:
        org = ClientOrganization.objects.create(
            name="Gamma", slug="gamma", currency="USD"
        )
        project = Project.objects.create(
            organization=org, name="Gamma App", slug="gamma-app"
        )
        Milestone.objects.create(
            project=project,
            title="Launch",
            invoice_amount=4000,
            invoice_status=InvoiceStatus.PAID,
        )
        Task.objects.create(project=project, title="Deploy", status=TaskStatus.DONE)

        pv_res = self.http.post(
            "/api/v1/analytics/pageview",
            data=json.dumps(
                {"path": "/work/gamma-app", "referrer": "https://github.com/IeRhem"}
            ),
            content_type="application/json",
        )
        self.assertEqual(pv_res.status_code, 202)
        # Malformed referrer must not fail pageview recording
        bad_ref_res = self.http.post(
            "/api/v1/analytics/pageview",
            data=json.dumps(
                {"path": "/work/gamma-app", "referrer": "https://[invalid-ipv6"}
            ),
            content_type="application/json",
        )
        self.assertEqual(bad_ref_res.status_code, 202)
        self.assertEqual(PageViewEvent.objects.count(), 2)

        summary_res = self.http.get(
            "/api/v1/admin/analytics/summary?days=30", **self.admin_headers
        )
        self.assertEqual(summary_res.status_code, 200)
        body = summary_res.json()
        self.assertEqual(body["revenue_by_currency"][0]["currency"], "USD")
        self.assertEqual(body["revenue_by_currency"][0]["collected"], 4000.0)
        self.assertEqual(body["delivery"]["done_tasks"], 1)
        self.assertEqual(body["traffic"]["total_views"], 2)
        self.assertEqual(body["traffic"]["top_referrers"][0]["label"], "github.com")

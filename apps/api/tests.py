import json
from django.test import Client, TestCase
from accounts.models import User, UserRole
from content.models import CaseStudy, ContentStatus
from crm.models import ClientOrganization
from projects.models import Milestone, MilestoneStatus, Project, Task


class LerhemApiTestSuite(TestCase):
    def setUp(self) -> None:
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
        self.assertEqual(login_res.status_code, 200)
        self.admin_token = login_res.json()["access"]
        self.admin_headers = {"HTTP_AUTHORIZATION": f"Bearer {self.admin_token}"}

    def test_public_inquiry_creates_record_and_notifies_admin(self) -> None:
        res = self.http.post(
            "/api/v1/inquiries",
            data=json.dumps(
                {
                    "name": "Adaeze Okonkwo",
                    "email": "ada@fintech.ng",
                    "phone": "+2348012345678",
                    "company": "KoboFlow",
                    "budget_range": "$10k - $25k",
                    "timeline": "6-8 weeks",
                    "project_summary": "We need a multi-currency settlement dashboard and webhook engine.",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 201)

        inquiries_res = self.http.get("/api/v1/admin/inquiries", **self.admin_headers)
        self.assertEqual(inquiries_res.status_code, 200)
        self.assertEqual(len(inquiries_res.json()), 1)

        notifs_res = self.http.get("/api/v1/notifications", **self.admin_headers)
        self.assertEqual(notifs_res.status_code, 200)
        self.assertEqual(len(notifs_res.json()), 1)
        self.assertIn("Adaeze Okonkwo", notifs_res.json()[0]["title"])

    def test_site_settings_whatsapp_and_email_roundtrip(self) -> None:
        update_res = self.http.put(
            "/api/v1/admin/site-settings",
            data=json.dumps(
                {
                    "contact_email": "hello@lerhem.dev",
                    "whatsapp_number": "+234 801 234 5678",
                    "location": "Taraba, Nigeria",
                    "prefer_whatsapp_on_contact": True,
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(update_res.status_code, 200)
        self.assertEqual(
            update_res.json()["whatsapp_url"], "https://wa.me/2348012345678"
        )

        public_res = self.http.get("/api/v1/content/site-settings")
        self.assertEqual(public_res.status_code, 200)
        self.assertEqual(public_res.json()["contact_email"], "hello@lerhem.dev")
        self.assertTrue(public_res.json()["prefer_whatsapp_on_contact"])

    def test_published_case_studies_isolated_from_drafts(self) -> None:
        CaseStudy.objects.create(
            slug="draft-study",
            title="Draft Architecture",
            category="Backend",
            summary="Internal draft summary",
            body_markdown="# Draft\nNot ready yet.",
            status=ContentStatus.DRAFT,
        )
        CaseStudy.objects.create(
            slug="settlement-engine",
            title="High-Reliability Settlement Engine",
            category="Fintech",
            summary="Idempotent ledger processing NGN and USDC payouts.",
            body_markdown="# Settlement Engine\nShipped to production.",
            status=ContentStatus.PUBLISHED,
        )

        public_res = self.http.get("/api/v1/content/case-studies")
        self.assertEqual(public_res.status_code, 200)
        slugs = [item["slug"] for item in public_res.json()]
        self.assertEqual(slugs, ["settlement-engine"])

    def test_magic_link_client_invite_and_strict_portal_scoping(self) -> None:
        org_a = ClientOrganization.objects.create(name="Acme Corp", slug="acme-corp")
        org_b = ClientOrganization.objects.create(name="Other Corp", slug="other-corp")

        project_a = Project.objects.create(
            organization=org_a,
            name="Acme Payment Gateway",
            slug="acme-gateway",
            summary="Core checkout system",
        )
        Project.objects.create(
            organization=org_b,
            name="Other Secret Project",
            slug="other-secret",
        )

        Milestone.objects.create(
            project=project_a,
            title="Schema & Auth",
            order=1,
            status=MilestoneStatus.COMPLETED,
        )
        Milestone.objects.create(
            project=project_a,
            title="Webhook Worker",
            order=2,
            status=MilestoneStatus.IN_PROGRESS,
        )

        visible_task = Task.objects.create(
            project=project_a,
            title="Integrate Bachs.io checkout session",
            is_client_visible=True,
            internal_notes="Remember to rotate sandbox key before launch",
        )
        Task.objects.create(
            project=project_a,
            title="Refactor internal SQL index",
            is_client_visible=False,
            internal_notes="Private dev task",
        )

        # Admin issues magic-link invite to client for Org A
        invite_res = self.http.post(
            "/api/v1/auth/invites",
            data=json.dumps(
                {
                    "email": "founder@acme.com",
                    "full_name": "Tunde Bakare",
                    "organization_id": str(org_a.id),
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(invite_res.status_code, 200)
        magic_url = invite_res.json()["magic_link_url"]
        raw_token = magic_url.split("magic=")[1]

        # Client redeems magic link
        verify_res = self.http.post(
            "/api/v1/auth/magic-link/verify",
            data=json.dumps({"token": raw_token}),
            content_type="application/json",
        )
        self.assertEqual(verify_res.status_code, 200)
        client_token = verify_res.json()["access"]
        self.assertEqual(verify_res.json()["user"]["role"], UserRole.CLIENT)
        client_headers = {"HTTP_AUTHORIZATION": f"Bearer {client_token}"}

        # Client cannot hit admin routes
        admin_attempt = self.http.get("/api/v1/admin/projects", **client_headers)
        self.assertEqual(admin_attempt.status_code, 403)

        # Client sees ONLY Org A project, 50% milestone progress, ONLY visible task, and NO internal_notes
        portal_res = self.http.get("/api/v1/portal/projects", **client_headers)
        self.assertEqual(portal_res.status_code, 200)
        portal_projects = portal_res.json()
        self.assertEqual(len(portal_projects), 1)
        self.assertEqual(portal_projects[0]["slug"], "acme-gateway")
        self.assertEqual(portal_projects[0]["progress_percent"], 50)
        self.assertEqual(len(portal_projects[0]["visible_tasks"]), 1)
        self.assertEqual(
            portal_projects[0]["visible_tasks"][0]["id"],
            str(visible_task.id),
        )
        self.assertNotIn("internal_notes", portal_projects[0]["visible_tasks"][0])

        # Client can comment on their visible task
        comment_res = self.http.post(
            f"/api/v1/portal/tasks/{visible_task.id}/comments",
            data=json.dumps({"body": "Looks great, sandbox test passed on our end!"}),
            content_type="application/json",
            **client_headers,
        )
        self.assertEqual(comment_res.status_code, 201)

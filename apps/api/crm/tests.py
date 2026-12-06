from datetime import date, timedelta
import json
from django.core.cache import cache
from django.test import Client, TestCase
from accounts.models import User
from crm.models import ClientOrganization, ProposalStatus, StandaloneInvoiceStatus
from notifications.models import Notification, NotificationCategory
from projects.models import InvoiceStatus, Milestone, Project


class ProposalsAndBillingTestSuite(TestCase):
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

    def test_proposal_lifecycle_client_accept_and_convert_to_project(self) -> None:
        create_res = self.http.post(
            "/api/v1/admin/proposals",
            data=json.dumps(
                {
                    "title": "KoboFlow Settlement Engine",
                    "client_name": "Adaeze Okonkwo",
                    "client_email": "ada@koboflow.ng",
                    "currency": "USD",
                    "summary": "Multi-currency ledger and webhook engine.",
                    "items": [
                        {
                            "title": "Architecture & Core API",
                            "description": "Schema and auth",
                            "amount": 3000,
                        },
                        {
                            "title": "Dashboard & Payouts",
                            "description": "UI and webhooks",
                            "amount": 4500,
                        },
                    ],
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(create_res.status_code, 201)
        proposal = create_res.json()
        self.assertEqual(proposal["total_amount"], 7500.0)
        token = proposal["public_token"]

        # Public client views proposal (omits internal IDs)
        pub_get = self.http.get(f"/api/v1/proposals/{token}")
        self.assertEqual(pub_get.status_code, 200)
        self.assertNotIn("inquiry_id", pub_get.json())
        self.assertNotIn("organization_id", pub_get.json())
        self.assertNotIn("converted_project_id", pub_get.json())

        # Draft proposal cannot be accepted publicly or converted yet
        draft_respond = self.http.post(
            f"/api/v1/proposals/{token}/respond",
            data=json.dumps(
                {
                    "decision": "ACCEPTED",
                    "signer_name": "Adaeze Okonkwo",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(draft_respond.status_code, 400)

        draft_convert = self.http.post(
            f"/api/v1/admin/proposals/{proposal['id']}/convert",
            **self.admin_headers,
        )
        self.assertEqual(draft_convert.status_code, 400)

        # Admin cannot bypass signature by patching status directly to ACCEPTED
        bypass_res = self.http.patch(
            f"/api/v1/admin/proposals/{proposal['id']}",
            data=json.dumps({"status": ProposalStatus.ACCEPTED}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(bypass_res.status_code, 400)

        # Admin sends the proposal first
        send_res = self.http.patch(
            f"/api/v1/admin/proposals/{proposal['id']}",
            data=json.dumps({"status": ProposalStatus.SENT}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(send_res.status_code, 200)
        self.assertEqual(send_res.json()["status"], ProposalStatus.SENT)

        respond_res = self.http.post(
            f"/api/v1/proposals/{token}/respond",
            data=json.dumps(
                {
                    "decision": "ACCEPTED",
                    "signer_name": "Adaeze Okonkwo",
                    "feedback": "Looks great, let's start Monday!",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(respond_res.status_code, 200)
        self.assertEqual(respond_res.json()["status"], ProposalStatus.ACCEPTED)
        self.assertEqual(
            Notification.objects.filter(
                category=NotificationCategory.BILLING
            ).count(),
            1,
        )

        # Accepted proposal cannot be reverted to DRAFT
        revert_res = self.http.patch(
            f"/api/v1/admin/proposals/{proposal['id']}",
            data=json.dumps({"status": ProposalStatus.DRAFT}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(revert_res.status_code, 400)

        # Convert accepted proposal -> Project + Milestones
        conv_res = self.http.post(
            f"/api/v1/admin/proposals/{proposal['id']}/convert",
            **self.admin_headers,
        )
        self.assertEqual(conv_res.status_code, 201)
        self.assertEqual(conv_res.json()["milestones_created"], 2)
        proj = Project.objects.get(id=conv_res.json()["project_id"])
        self.assertEqual(proj.milestones.count(), 2)

    def test_unified_billing_ledger_and_overdue_detection(self) -> None:
        org = ClientOrganization.objects.create(
            name="Delta Fintech", slug="delta-fintech", currency="USD"
        )
        project = Project.objects.create(
            organization=org, name="Delta Core", slug="delta-core"
        )
        Milestone.objects.create(
            project=project,
            title="Phase 1",
            invoice_amount=2000,
            invoice_status=InvoiceStatus.SENT,
            due_date=date.today() - timedelta(days=3),
        )

        # Create standalone invoice
        inv_res = self.http.post(
            "/api/v1/admin/billing/invoices",
            data=json.dumps(
                {
                    "organization_id": str(org.id),
                    "title": "Monthly Retainer",
                    "amount": 500,
                    "currency": "USD",
                    "status": StandaloneInvoiceStatus.PAID,
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(inv_res.status_code, 201)

        ledger_res = self.http.get(
            "/api/v1/admin/billing/invoices", **self.admin_headers
        )
        self.assertEqual(ledger_res.status_code, 200)
        items = ledger_res.json()
        self.assertEqual(len(items), 2)
        milestone_row = next(i for i in items if i["source"] == "MILESTONE")
        self.assertTrue(milestone_row["is_overdue"])

import io
import json
import tempfile
from unittest.mock import MagicMock, patch
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from PIL import Image
from accounts.models import User, UserRole
from content.models import CaseStudy, ContentStatus
from crm.models import ClientOrganization
from projects.models import Milestone, MilestoneStatus, Project, Task


class LerhemApiTestSuite(TestCase):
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

    def test_session_listing_refresh_rotation_and_reuse_detection(self) -> None:
        login_res = self.http.post(
            "/api/v1/auth/login",
            data=json.dumps(
                {
                    "email": "rhema@lerhem.dev",
                    "password": "AdminStrongPassword!123",
                    "remember_me": False,
                }
            ),
            content_type="application/json",
            HTTP_USER_AGENT="Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0",
        )
        self.assertEqual(login_res.status_code, 200)
        tokens = login_res.json()
        self.assertFalse(tokens["remember_me"])
        headers = {"HTTP_AUTHORIZATION": f"Bearer {tokens['access']}"}

        sessions_res = self.http.get("/api/v1/auth/sessions", **headers)
        self.assertEqual(sessions_res.status_code, 200)
        current_sessions = [
            s for s in sessions_res.json() if s["id"] == tokens["session_id"]
        ]
        self.assertEqual(len(current_sessions), 1)
        self.assertEqual(current_sessions[0]["device_label"], "Chrome on Linux")
        self.assertTrue(current_sessions[0]["is_current"])

        # Rotate refresh token
        refresh_res = self.http.post(
            "/api/v1/auth/refresh",
            data=json.dumps({"refresh": tokens["refresh"]}),
            content_type="application/json",
        )
        self.assertEqual(refresh_res.status_code, 200)
        rotated = refresh_res.json()
        rotated_headers = {"HTTP_AUTHORIZATION": f"Bearer {rotated['access']}"}
        self.assertEqual(
            self.http.get("/api/v1/auth/me", **rotated_headers).status_code,
            200,
        )

        # Replaying old refresh token revokes the entire session
        replay_res = self.http.post(
            "/api/v1/auth/refresh",
            data=json.dumps({"refresh": tokens["refresh"]}),
            content_type="application/json",
        )
        self.assertEqual(replay_res.status_code, 401)
        self.assertEqual(
            self.http.get("/api/v1/auth/me", **rotated_headers).status_code,
            401,
        )

    def test_revoke_individual_and_other_sessions_and_logout(self) -> None:
        def sign_in(ua: str) -> dict:
            res = self.http.post(
                "/api/v1/auth/login",
                data=json.dumps(
                    {
                        "email": "rhema@lerhem.dev",
                        "password": "AdminStrongPassword!123",
                    }
                ),
                content_type="application/json",
                HTTP_USER_AGENT=ua,
            )
            self.assertEqual(res.status_code, 200)
            return res.json()

        session_a = sign_in("Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/605.1")
        session_b = sign_in("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1")
        headers_a = {"HTTP_AUTHORIZATION": f"Bearer {session_a['access']}"}
        headers_b = {"HTTP_AUTHORIZATION": f"Bearer {session_b['access']}"}

        # Revoke session_b from session_a
        revoke_b = self.http.delete(
            f"/api/v1/auth/sessions/{session_b['session_id']}",
            **headers_a,
        )
        self.assertEqual(revoke_b.status_code, 200)
        self.assertFalse(revoke_b.json()["revoked_current"])
        self.assertEqual(self.http.get("/api/v1/auth/me", **headers_b).status_code, 401)
        self.assertEqual(self.http.get("/api/v1/auth/me", **headers_a).status_code, 200)

        # Create session_c and revoke all others from session_a
        session_c = sign_in("Mozilla/5.0 (Windows NT 10.0) Firefox/128.0")
        headers_c = {"HTTP_AUTHORIZATION": f"Bearer {session_c['access']}"}
        revoke_others = self.http.post(
            "/api/v1/auth/sessions/revoke-others",
            **headers_a,
        )
        self.assertEqual(revoke_others.status_code, 200)
        self.assertGreaterEqual(revoke_others.json()["revoked_count"], 1)
        self.assertEqual(self.http.get("/api/v1/auth/me", **headers_c).status_code, 401)
        self.assertEqual(self.http.get("/api/v1/auth/me", **headers_a).status_code, 200)

        # Logout revokes session_a immediately
        logout_res = self.http.post(
            "/api/v1/auth/logout",
            data=json.dumps({"refresh": session_a["refresh"]}),
            content_type="application/json",
            **headers_a,
        )
        self.assertEqual(logout_res.status_code, 200)
        self.assertEqual(self.http.get("/api/v1/auth/me", **headers_a).status_code, 401)

    @override_settings(GITHUB_USERNAME="IeRhem", GITHUB_TOKEN="ghp_test_secret")
    @patch("config.github.httpx.get")
    def test_github_repo_listing_and_case_study_import(self, mock_get) -> None:
        public_repo = {
            "id": 101,
            "name": "settlement-engine",
            "full_name": "IeRhem/settlement-engine",
            "description": "Idempotent multi-currency settlement service.",
            "html_url": "https://github.com/IeRhem/settlement-engine",
            "homepage": "https://settlement.lerhem.dev",
            "language": "Python",
            "topics": ["fintech", "django"],
            "private": False,
            "fork": False,
            "archived": False,
            "stargazers_count": 12,
            "default_branch": "main",
            "pushed_at": "2026-11-20T10:00:00Z",
        }
        private_repo = {
            "id": 102,
            "name": "client-internal-core",
            "full_name": "IeRhem/client-internal-core",
            "description": "Private billing orchestrator built for KoboFlow.",
            "html_url": "https://github.com/IeRhem/client-internal-core",
            "homepage": "",
            "language": "TypeScript",
            "topics": ["nextjs"],
            "private": True,
            "fork": False,
            "archived": False,
            "stargazers_count": 0,
            "default_branch": "main",
            "pushed_at": "2026-11-22T14:30:00Z",
        }
        fork_repo = {
            **public_repo,
            "id": 103,
            "name": "forked-lib",
            "full_name": "IeRhem/forked-lib",
            "fork": True,
        }

        def fake_get(url: str, **kwargs):
            resp = MagicMock()
            if url.endswith("/user/repos"):
                resp.status_code = 200
                resp.json.return_value = [public_repo, private_repo, fork_repo]
                return resp
            if url.endswith("/repos/IeRhem/client-internal-core"):
                resp.status_code = 200
                resp.json.return_value = private_repo
                return resp
            if url.endswith("/repos/IeRhem/client-internal-core/readme"):
                resp.status_code = 200
                resp.text = "# Client Internal Core\n\nProduction payout orchestrator."
                return resp
            resp.status_code = 404
            resp.json.return_value = {}
            return resp

        mock_get.side_effect = fake_get

        org = ClientOrganization.objects.create(name="KoboFlow", slug="koboflow")
        Project.objects.create(
            organization=org,
            name="KoboFlow Core",
            slug="koboflow-core",
            repo_full_name="IeRhem/client-internal-core",
        )

        list_res = self.http.get("/api/v1/admin/github/repos", **self.admin_headers)
        self.assertEqual(list_res.status_code, 200)
        body = list_res.json()
        self.assertTrue(body["authenticated"])
        self.assertEqual(len(body["repos"]), 2)
        self.assertEqual(body["repos"][1]["linked_client_project_count"], 1)
        self.assertFalse(body["repos"][1]["already_imported_as_case_study"])

        import_res = self.http.post(
            "/api/v1/admin/case-studies/import-github",
            data=json.dumps(
                {"repo_full_name": "IeRhem/client-internal-core", "status": "DRAFT"}
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(import_res.status_code, 201)
        imported = import_res.json()
        self.assertEqual(imported["slug"], "client-internal-core")
        self.assertEqual(imported["status"], ContentStatus.DRAFT)
        self.assertEqual(imported["repo_url"], "")
        self.assertIn("Production payout orchestrator", imported["body_markdown"])
        self.assertIn("TypeScript", imported["tech_stack"])

        # Subsequent repo listing reflects imported case study
        list_res_after = self.http.get(
            "/api/v1/admin/github/repos", **self.admin_headers
        )
        self.assertEqual(list_res_after.status_code, 200)
        self.assertTrue(list_res_after.json()["repos"][1]["already_imported_as_case_study"])

    def test_case_study_and_journal_update_slug_guard_and_delete(self) -> None:
        cs_a = CaseStudy.objects.create(
            slug="study-one",
            title="Study One",
            category="Backend",
            summary="First study summary text.",
            body_markdown="## Intro\nFirst body.",
            status=ContentStatus.DRAFT,
        )
        CaseStudy.objects.create(
            slug="study-two",
            title="Study Two",
            category="Web",
            summary="Second study summary text.",
            body_markdown="## Intro\nSecond body.",
            status=ContentStatus.DRAFT,
        )

        # Duplicate slug rejected on PATCH
        dup_res = self.http.patch(
            f"/api/v1/admin/case-studies/{cs_a.id}",
            data=json.dumps({"slug": "study-two"}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(dup_res.status_code, 400)

        # Valid PATCH updates fields, slug, and status
        patch_res = self.http.patch(
            f"/api/v1/admin/case-studies/{cs_a.id}",
            data=json.dumps(
                {
                    "title": "Study One Updated",
                    "slug": "study-one-v2",
                    "body_markdown": "## Updated\nEdited via Tiptap.",
                    "status": ContentStatus.PUBLISHED,
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["slug"], "study-one-v2")
        self.assertEqual(patch_res.json()["status"], ContentStatus.PUBLISHED)

        # DELETE removes case study
        del_res = self.http.delete(
            f"/api/v1/admin/case-studies/{cs_a.id}",
            **self.admin_headers,
        )
        self.assertEqual(del_res.status_code, 204)
        self.assertFalse(CaseStudy.objects.filter(id=cs_a.id).exists())

        # Journal create -> PATCH slug collision guard -> PATCH update -> DELETE
        j_one = self.http.post(
            "/api/v1/admin/journal",
            data=json.dumps(
                {
                    "slug": "note-one",
                    "title": "Note One",
                    "excerpt": "Short excerpt for note one.",
                    "body_markdown": "## Notes\nInitial markdown body text.",
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(j_one.status_code, 201)
        j_one_id = j_one.json()["id"]
        self.http.post(
            "/api/v1/admin/journal",
            data=json.dumps(
                {
                    "slug": "note-two",
                    "title": "Note Two",
                    "excerpt": "Short excerpt for note two.",
                    "body_markdown": "## Notes\nSecond markdown body text.",
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )

        j_dup = self.http.patch(
            f"/api/v1/admin/journal/{j_one_id}",
            data=json.dumps({"slug": "note-two"}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(j_dup.status_code, 400)

        j_patch = self.http.patch(
            f"/api/v1/admin/journal/{j_one_id}",
            data=json.dumps({"title": "Note One Revised", "slug": "note-one-v2"}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(j_patch.status_code, 200)
        self.assertEqual(j_patch.json()["slug"], "note-one-v2")

        j_del = self.http.delete(
            f"/api/v1/admin/journal/{j_one_id}",
            **self.admin_headers,
        )
        self.assertEqual(j_del.status_code, 204)

    def test_auto_slug_generation_and_banner_image_upload(self) -> None:
        cs_one = self.http.post(
            "/api/v1/admin/case-studies",
            data=json.dumps(
                {
                    "title": "Realtime Payout Ledger",
                    "category": "Fintech",
                    "summary": "High-throughput payout ledger in Nigeria.",
                    "body_markdown": "## Overview\nLedger details here.",
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(cs_one.status_code, 201)
        self.assertEqual(cs_one.json()["slug"], "realtime-payout-ledger")

        cs_two = self.http.post(
            "/api/v1/admin/case-studies",
            data=json.dumps(
                {
                    "slug": "",
                    "title": "Realtime Payout Ledger",
                    "category": "Fintech",
                    "summary": "Second ledger deployment summary.",
                    "body_markdown": "## Overview\nSecond ledger details.",
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(cs_two.status_code, 201)
        self.assertEqual(cs_two.json()["slug"], "realtime-payout-ledger-2")

        j_one = self.http.post(
            "/api/v1/admin/journal",
            data=json.dumps(
                {
                    "title": "Idempotent Webhook Workers",
                    "excerpt": "Designing safe retry queues with Django-Q2.",
                    "body_markdown": "## Workers\nWebhook retry design.",
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(j_one.status_code, 201)
        self.assertEqual(j_one.json()["slug"], "idempotent-webhook-workers")

        buf = io.BytesIO()
        Image.new("RGB", (64, 36), color=(12, 34, 56)).save(buf, format="PNG")
        valid_png = SimpleUploadedFile(
            "banner.png", buf.getvalue(), content_type="image/png"
        )
        bad_file = SimpleUploadedFile(
            "evil.svg", b"<svg onload='alert(1)'/>", content_type="image/svg+xml"
        )

        with tempfile.TemporaryDirectory() as tmp_media:
            local_storages = {
                "default": {
                    "BACKEND": "django.core.files.storage.FileSystemStorage",
                    "OPTIONS": {"location": tmp_media, "base_url": "/media/"},
                },
                "staticfiles": {
                    "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
                },
            }
            with override_settings(
                STORAGES=local_storages,
                R2_ENABLED=False,
                R2_PUBLIC_CUSTOM_DOMAIN="",
                MEDIA_ROOT=tmp_media,
                MEDIA_URL="/media/",
            ):
                up_ok = self.http.post(
                    "/api/v1/admin/media/upload",
                    data={"file": valid_png},
                    **self.admin_headers,
                )
                self.assertEqual(up_ok.status_code, 201)
                uploaded = up_ok.json()
                self.assertIn("/media/content/banners/", uploaded["url"])
                self.assertEqual(uploaded["content_type"], "image/png")
                self.assertEqual(uploaded["storage"], "local")

                # Public media endpoint serves verified image with immutable cache headers
                media_res = self.http.get(
                    f"/api/v1/content/media/{uploaded['path']}"
                )
                self.assertEqual(media_res.status_code, 200)
                self.assertEqual(media_res["Content-Type"], "image/png")
                self.assertIn("max-age=31536000", media_res["Cache-Control"])

                # Path traversal or unexpected paths rejected
                bad_path = self.http.get("/api/v1/content/media/../../settings.py")
                self.assertEqual(bad_path.status_code, 404)

                up_bad = self.http.post(
                    "/api/v1/admin/media/upload",
                    data={"file": bad_file},
                    **self.admin_headers,
                )
                self.assertEqual(up_bad.status_code, 400)

    @patch("notifications.dispatcher.httpx.post")
    def test_telegram_and_webhook_check_http_status(self, mock_post) -> None:
        import httpx
        from notifications.dispatcher import send_telegram_alert, send_webhook_alert

        resp = MagicMock()
        resp.status_code = 401
        resp.raise_for_status.side_effect = httpx.HTTPStatusError(
            "401 Unauthorized", request=MagicMock(), response=resp
        )
        mock_post.return_value = resp

        with patch.dict(
            "os.environ",
            {
                "TELEGRAM_BOT_TOKEN": "bad-token",
                "TELEGRAM_CHAT_ID": "12345",
                "DISCORD_OR_SLACK_WEBHOOK_URL": "https://hooks.slack.com/services/T0/B0/X0",
            },
        ):
            self.assertFalse(send_telegram_alert(title="Test", body="Body"))
            self.assertFalse(
                send_webhook_alert(title="Test", body="Body", severity="INFO")
            )

    @override_settings(
        WEB_REVALIDATE_URL="http://localhost:3000/api/revalidate",
        REVALIDATE_SECRET="wrong-secret",
    )
    @patch("content.services.httpx.post")
    @patch("content.services.logger.warning")
    def test_revalidation_logs_warning_on_non_2xx_response(
        self, mock_warning, mock_post
    ) -> None:
        from content.services import trigger_web_revalidation

        resp = MagicMock()
        resp.status_code = 401
        mock_post.return_value = resp

        trigger_web_revalidation(["site-settings"])
        self.assertTrue(mock_warning.called)

    def test_rate_limiting_on_login_magic_link_and_inquiries(self) -> None:
        from django.core.cache import cache

        cache.clear()
        for _ in range(10):
            res = self.http.post(
                "/api/v1/auth/login",
                data=json.dumps({"email": "rhema@lerhem.dev", "password": "wrong"}),
                content_type="application/json",
            )
            self.assertEqual(res.status_code, 401)

        throttled_login = self.http.post(
            "/api/v1/auth/login",
            data=json.dumps({"email": "rhema@lerhem.dev", "password": "wrong"}),
            content_type="application/json",
        )
        self.assertEqual(throttled_login.status_code, 429)

        cache.clear()
        for idx in range(5):
            res = self.http.post(
                "/api/v1/inquiries",
                data=json.dumps(
                    {
                        "name": f"Tester {idx}",
                        "email": f"tester{idx}@example.com",
                        "project_summary": "Need a production web platform built quickly.",
                    }
                ),
                content_type="application/json",
            )
            self.assertEqual(res.status_code, 201)

        throttled_inquiry = self.http.post(
            "/api/v1/inquiries",
            data=json.dumps(
                {
                    "name": "Tester 6",
                    "email": "tester6@example.com",
                    "project_summary": "Need a production web platform built quickly.",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(throttled_inquiry.status_code, 429)
        cache.clear()

    def test_inquiry_conversion_milestone_billing_deletes_and_cleanup(self) -> None:
        from datetime import timedelta
        from django.utils import timezone
        from accounts.models import AuthMethod, MagicLinkInvite, UserSession
        from accounts.tasks import purge_expired_sessions_and_invites
        from config.github import rewrite_github_readme_urls
        from crm.models import Inquiry, InquiryStatus

        inq = Inquiry.objects.create(
            name="Ngozi Eze",
            email="ngozi@paygrid.africa",
            company="PayGrid",
            budget_range="$15k",
            project_summary="Build settlement API and client portal dashboard.",
        )
        conv_res = self.http.post(
            f"/api/v1/admin/inquiries/{inq.id}/convert",
            data=json.dumps(
                {
                    "organization_name": "PayGrid",
                    "project_name": "PayGrid Settlement Portal",
                    "currency": "NGN",
                    "send_invite": True,
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(conv_res.status_code, 201)
        conv = conv_res.json()
        self.assertEqual(conv["inquiry"]["status"], InquiryStatus.CONVERTED)
        self.assertEqual(conv["organization"]["currency"], "NGN")
        self.assertIn("/login?magic=", conv["invite_url"])
        project_id = conv["project_id"]

        ms_res = self.http.post(
            f"/api/v1/admin/projects/{project_id}/milestones",
            data=json.dumps(
                {
                    "title": "API Foundation",
                    "status": "IN_PROGRESS",
                    "invoice_amount": 2500000,
                    "invoice_status": "SENT",
                    "payment_url": "https://pay.bachs.io/inv_123",
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(ms_res.status_code, 201)
        ms_data = ms_res.json()
        self.assertEqual(ms_data["invoice_status"], "SENT")
        self.assertEqual(ms_data["invoice_amount"], 2500000.0)

        task_res = self.http.post(
            f"/api/v1/admin/projects/{project_id}/tasks",
            data=json.dumps({"title": "Disposable task", "is_client_visible": True}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(task_res.status_code, 201)
        task_id = task_res.json()["id"]

        self.assertEqual(
            self.http.delete(
                f"/api/v1/admin/tasks/{task_id}", **self.admin_headers
            ).status_code,
            204,
        )
        self.assertEqual(
            self.http.delete(
                f"/api/v1/admin/milestones/{ms_data['id']}", **self.admin_headers
            ).status_code,
            204,
        )
        self.assertEqual(
            self.http.delete(
                f"/api/v1/admin/projects/{project_id}", **self.admin_headers
            ).status_code,
            204,
        )

        # GitHub README URL rewriting
        rewritten = rewrite_github_readme_urls(
            "![Banner](./docs/arch.png) [Guide](docs/setup.md) [Ext](https://lerhem.dev)",
            "IeRhem/sample",
            "main",
        )
        self.assertIn(
            "https://raw.githubusercontent.com/IeRhem/sample/main/docs/arch.png",
            rewritten,
        )
        self.assertIn(
            "https://github.com/IeRhem/sample/blob/main/docs/setup.md",
            rewritten,
        )
        self.assertIn("https://lerhem.dev", rewritten)

        # Purge expired sessions & invites
        old_time = timezone.now() - timedelta(days=45)
        UserSession.objects.create(
            user=self.admin,
            refresh_jti="old-expired-jti",
            auth_method=AuthMethod.PASSWORD,
            expires_at=old_time,
        )
        MagicLinkInvite.objects.create(
            email="old@example.com",
            token_hash="old-hash-12345",
            expires_at=old_time,
        )
        purged = purge_expired_sessions_and_invites()
        self.assertGreaterEqual(purged["deleted_sessions"], 1)
        self.assertGreaterEqual(purged["deleted_invites"], 1)

    def test_live_availability_mark_all_read_invoice_counts_and_project_draft(
        self,
    ) -> None:
        from content.models import AvailabilityStatus
        from crm.models import ClientOrganization
        from notifications.models import Notification, NotificationCategory
        from projects.models import InvoiceStatus, Milestone, Project

        # 1. Live availability round-trip on SiteSettings
        put_res = self.http.put(
            "/api/v1/admin/site-settings",
            data=json.dumps(
                {
                    "contact_email": "hello@lerhem.dev",
                    "whatsapp_number": "+234 801 234 5678",
                    "location": "Taraba, Nigeria",
                    "prefer_whatsapp_on_contact": True,
                    "availability_status": AvailabilityStatus.LIMITED,
                    "availability_note": "Booking Q1 builds",
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(put_res.status_code, 200)
        self.assertEqual(put_res.json()["availability_status"], "LIMITED")
        self.assertEqual(put_res.json()["availability_note"], "Booking Q1 builds")

        # 2. Mark all notifications read
        Notification.objects.create(
            recipient=self.admin,
            category=NotificationCategory.PROJECT_UPDATE,
            title="Test alert 1",
            body="Body 1",
        )
        Notification.objects.create(
            recipient=self.admin,
            category=NotificationCategory.BILLING,
            title="Test alert 2",
            body="Body 2",
        )
        read_all_res = self.http.post(
            "/api/v1/notifications/read-all", **self.admin_headers
        )
        self.assertEqual(read_all_res.status_code, 200)
        self.assertGreaterEqual(read_all_res.json()["marked_count"], 2)

        # 3. Overview invoice counts & Project -> Draft Case Study
        org = ClientOrganization.objects.create(name="DeltaCo", slug="deltaco")
        project = Project.objects.create(
            organization=org,
            name="Delta Payout Core",
            slug="delta-payout-core",
            summary="Production settlement core and portal.",
            repo_full_name="IeRhem/delta-payout-core",
            production_url="https://delta.lerhem.dev",
        )
        Milestone.objects.create(
            project=project,
            title="Ledger Schema",
            invoice_amount=1500,
            invoice_status=InvoiceStatus.SENT,
        )
        Milestone.objects.create(
            project=project,
            title="Auth Gateway",
            invoice_amount=800,
            invoice_status=InvoiceStatus.PAID,
        )
        ov_res = self.http.get("/api/v1/admin/overview", **self.admin_headers)
        self.assertEqual(ov_res.status_code, 200)
        self.assertEqual(ov_res.json()["outstanding_invoices_count"], 1)
        self.assertEqual(ov_res.json()["paid_invoices_count"], 1)

        draft_res = self.http.post(
            f"/api/v1/admin/projects/{project.id}/draft-case-study",
            **self.admin_headers,
        )
        self.assertEqual(draft_res.status_code, 201)
        cs = draft_res.json()
        self.assertEqual(cs["status"], "DRAFT")
        self.assertEqual(cs["linked_project_id"], str(project.id))
        self.assertEqual(cs["live_url"], "https://delta.lerhem.dev")
        self.assertIn("Ledger Schema", cs["body_markdown"])

    def test_project_documents_milestone_signoff_and_client_invite_management(
        self,
    ) -> None:
        from accounts.models import MagicLinkInvite
        from crm.models import ClientMembership, ClientOrganization
        from projects.models import Milestone, MilestoneStatus, Project

        org_a = ClientOrganization.objects.create(
            name="Org Alpha", slug="org-alpha", currency="USD"
        )
        org_b = ClientOrganization.objects.create(
            name="Org Beta", slug="org-beta", currency="EUR"
        )
        user_a = User.objects.create_user(
            email="client_a@alpha.test", role=UserRole.CLIENT
        )
        user_b = User.objects.create_user(
            email="client_b@beta.test", role=UserRole.CLIENT
        )
        ClientMembership.objects.create(organization=org_a, user=user_a)
        ClientMembership.objects.create(organization=org_b, user=user_b)

        from accounts.router import _create_session_and_tokens
        from accounts.models import AuthMethod
        from django.test import RequestFactory

        req = RequestFactory().get("/")
        tokens_a = _create_session_and_tokens(
            req, user_a, auth_method=AuthMethod.MAGIC_LINK
        )
        tokens_b = _create_session_and_tokens(
            req, user_b, auth_method=AuthMethod.MAGIC_LINK
        )
        headers_a = {"HTTP_AUTHORIZATION": f"Bearer {tokens_a.access}"}
        headers_b = {"HTTP_AUTHORIZATION": f"Bearer {tokens_b.access}"}

        proj_a = Project.objects.create(
            organization=org_a, name="Alpha App", slug="alpha-app"
        )
        ms_a = Milestone.objects.create(
            project=proj_a,
            title="MVP Release",
            status=MilestoneStatus.COMPLETED,
        )

        # Client org update
        patch_org = self.http.patch(
            f"/api/v1/admin/clients/{org_a.id}",
            data=json.dumps(
                {
                    "name": "Org Alpha Updated",
                    "currency": "NGN",
                    "billing_email": "billing@alpha.test",
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(patch_org.status_code, 200)
        self.assertEqual(patch_org.json()["currency"], "NGN")

        # Invite list pagination & revoke
        inv, raw_inv_token = MagicLinkInvite.issue_invite(
            email="pending@alpha.test",
            full_name="Pending User",
            organization=org_a,
            created_by=self.admin,
        )
        inv2, _ = MagicLinkInvite.issue_invite(
            email="pending2@alpha.test",
            full_name="Second User",
            organization=org_a,
            created_by=self.admin,
        )
        list_inv = self.http.get("/api/v1/auth/invites", **self.admin_headers)
        self.assertEqual(list_inv.status_code, 200)
        self.assertGreaterEqual(list_inv.json()["total"], 2)
        self.assertTrue(any(i["id"] == str(inv.id) for i in list_inv.json()["items"]))

        paged_inv = self.http.get(
            "/api/v1/auth/invites?limit=1&offset=1", **self.admin_headers
        )
        self.assertEqual(paged_inv.status_code, 200)
        self.assertEqual(len(paged_inv.json()["items"]), 1)
        self.assertEqual(paged_inv.json()["offset"], 1)

        self.assertEqual(
            self.http.delete(
                f"/api/v1/auth/invites/{inv.id}", **self.admin_headers
            ).status_code,
            204,
        )
        self.http.delete(f"/api/v1/auth/invites/{inv2.id}", **self.admin_headers)

        # Deleted invite cannot be redeemed
        redeem_deleted = self.http.post(
            "/api/v1/auth/magic-link/verify",
            data=json.dumps({"token": raw_inv_token}),
            content_type="application/json",
        )
        self.assertEqual(redeem_deleted.status_code, 400)

        # Document upload, private storage, org scoping, download headers, and safe delete
        with tempfile.TemporaryDirectory() as tmp_media:
            import os
            from unittest.mock import patch

            private_dir = os.path.join(tmp_media, "private")
            os.makedirs(private_dir, exist_ok=True)
            local_storages = {
                "default": {
                    "BACKEND": "django.core.files.storage.FileSystemStorage",
                    "OPTIONS": {"location": tmp_media, "base_url": "/media/"},
                },
                "private_documents": {
                    "BACKEND": "django.core.files.storage.FileSystemStorage",
                    "OPTIONS": {"location": private_dir, "base_url": None},
                },
                "staticfiles": {
                    "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
                },
            }
            with override_settings(STORAGES=local_storages, R2_ENABLED=False):
                doc_file = SimpleUploadedFile(
                    "spec.pdf", b"%PDF-1.4\n%test", content_type="application/pdf"
                )
                up_doc = self.http.post(
                    f"/api/v1/admin/projects/{proj_a.id}/documents",
                    data={
                        "title": "Architecture Spec",
                        "is_client_visible": "true",
                        "file": doc_file,
                    },
                    **self.admin_headers,
                )
                self.assertEqual(up_doc.status_code, 201)
                doc_id = up_doc.json()["id"]

                internal_doc = self.http.post(
                    f"/api/v1/admin/projects/{proj_a.id}/documents",
                    data={
                        "title": "Internal Spec",
                        "is_client_visible": "false",
                        "file": SimpleUploadedFile(
                            "internal.txt", b"secret", content_type="text/html"
                        ),
                    },
                    **self.admin_headers,
                )
                self.assertEqual(internal_doc.status_code, 201)
                internal_id = internal_doc.json()["id"]

                # Admin can download internal docs; canonical MIME type is enforced
                dl_admin = self.http.get(
                    f"/api/v1/portal/documents/{internal_id}/download",
                    **self.admin_headers,
                )
                self.assertEqual(dl_admin.status_code, 200)
                self.assertTrue(dl_admin["Content-Type"].startswith("text/plain"))
                self.assertIn("sandbox", dl_admin["Content-Security-Policy"])

                # Org A client can download visible doc, not internal; Org B cannot access either
                dl_a = self.http.get(
                    f"/api/v1/portal/documents/{doc_id}/download", **headers_a
                )
                self.assertEqual(dl_a.status_code, 200)
                self.assertEqual(dl_a["Content-Type"], "application/pdf")

                self.assertEqual(
                    self.http.get(
                        f"/api/v1/portal/documents/{internal_id}/download",
                        **headers_a,
                    ).status_code,
                    404,
                )

                dl_b = self.http.get(
                    f"/api/v1/portal/documents/{doc_id}/download", **headers_b
                )
                self.assertEqual(dl_b.status_code, 404)

                # Non-404 storage failure retains DB row and returns 502
                with patch(
                    "django.core.files.storage.FileSystemStorage.delete",
                    side_effect=OSError("disk timeout"),
                ):
                    fail_del = self.http.delete(
                        f"/api/v1/admin/documents/{doc_id}", **self.admin_headers
                    )
                    self.assertEqual(fail_del.status_code, 502)

                self.assertEqual(
                    self.http.delete(
                        f"/api/v1/admin/documents/{doc_id}", **self.admin_headers
                    ).status_code,
                    204,
                )

                # Already-missing storage object still deletes the DB record cleanly
                with patch(
                    "django.core.files.storage.FileSystemStorage.delete",
                    side_effect=FileNotFoundError(),
                ):
                    missing_del = self.http.delete(
                        f"/api/v1/admin/documents/{internal_id}",
                        **self.admin_headers,
                    )
                    self.assertEqual(missing_del.status_code, 204)

        # Milestone sign-off by Org A client
        app_b = self.http.post(
            f"/api/v1/portal/milestones/{ms_a.id}/approve", **headers_b
        )
        self.assertEqual(app_b.status_code, 404)

        app_a = self.http.post(
            f"/api/v1/portal/milestones/{ms_a.id}/approve", **headers_a
        )
        self.assertEqual(app_a.status_code, 200)
        self.assertIsNotNone(app_a.json()["client_approved_at"])

    def test_testimonials_bachs_billing_webhook_and_scheduled_tasks(self) -> None:
        import hashlib
        import hmac
        from unittest.mock import MagicMock, patch
        from django.core.management import call_command
        from django_q.models import Schedule
        from accounts.models import AuthMethod
        from accounts.router import _create_session_and_tokens
        from django.test import RequestFactory
        from crm.models import ClientMembership, ClientOrganization
        from notifications.models import Notification, NotificationCategory
        from projects.models import InvoiceStatus, Milestone, Project, ProjectStatus

        org = ClientOrganization.objects.create(
            name="Kora Labs", slug="kora-labs", billing_email="finance@kora.test", currency="USD"
        )
        client_user = User.objects.create_user(
            email="founder@kora.test", full_name="Ada Founder", role=UserRole.CLIENT
        )
        ClientMembership.objects.create(organization=org, user=client_user)
        req = RequestFactory().get("/")
        client_tokens = _create_session_and_tokens(
            req, client_user, auth_method=AuthMethod.MAGIC_LINK
        )
        client_headers = {"HTTP_AUTHORIZATION": f"Bearer {client_tokens.access}"}

        # 1. Testimonials: admin CRUD, public visibility, and portal gating
        draft_res = self.http.post(
            "/api/v1/admin/testimonials",
            data=json.dumps(
                {
                    "author_name": "Kofi Mensah",
                    "author_role": "CTO",
                    "company": "FinGrid",
                    "quote": "Shipping our settlement layer with leRhem was seamless from spec to launch.",
                    "status": "DRAFT",
                    "featured_order": 1,
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(draft_res.status_code, 201)
        t_id = draft_res.json()["id"]

        pub_before = self.http.get("/api/v1/content/testimonials")
        self.assertEqual(pub_before.status_code, 200)
        self.assertEqual(len(pub_before.json()), 0)

        null_patch = self.http.patch(
            f"/api/v1/admin/testimonials/{t_id}",
            data=json.dumps({"author_name": None}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(null_patch.status_code, 400)

        patch_t = self.http.patch(
            f"/api/v1/admin/testimonials/{t_id}",
            data=json.dumps({"status": "PUBLISHED"}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(patch_t.status_code, 200)
        self.assertEqual(patch_t.json()["status"], "PUBLISHED")
        self.assertEqual(patch_t.json()["author_name"], "Kofi Mensah")

        pub_after = self.http.get("/api/v1/content/testimonials")
        self.assertEqual(len(pub_after.json()), 1)
        self.assertEqual(pub_after.json()[0]["author_name"], "Kofi Mensah")

        project = Project.objects.create(
            organization=org,
            name="Kora Core",
            slug="kora-core",
            status=ProjectStatus.ACTIVE,
        )
        blocked_portal_t = self.http.post(
            f"/api/v1/portal/projects/{project.slug}/testimonial",
            data=json.dumps(
                {
                    "author_role": "Founder",
                    "quote": "Delivered on schedule with great architecture.",
                }
            ),
            content_type="application/json",
            **client_headers,
        )
        self.assertEqual(blocked_portal_t.status_code, 400)

        project.status = ProjectStatus.COMPLETED
        project.save(update_fields=["status"])
        portal_t = self.http.post(
            f"/api/v1/portal/projects/{project.slug}/testimonial",
            data=json.dumps(
                {
                    "author_role": "Founder",
                    "quote": "Delivered on schedule with great architecture and clean handoff.",
                }
            ),
            content_type="application/json",
            **client_headers,
        )
        self.assertEqual(portal_t.status_code, 201)
        self.assertEqual(portal_t.json()["project_name"], "Kora Core")
        # Portal submissions stay DRAFT until admin publishes
        self.assertEqual(len(self.http.get("/api/v1/content/testimonials").json()), 1)

        del_t = self.http.delete(
            f"/api/v1/admin/testimonials/{t_id}", **self.admin_headers
        )
        self.assertEqual(del_t.status_code, 204)

        # 2. Bachs.io checkout generation & idempotent webhook V2 signature + amount verification
        import time

        milestone = Milestone.objects.create(
            project=project,
            title="Production Handoff",
            invoice_amount=1250,
            invoice_status=InvoiceStatus.DRAFT,
        )
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "checkout_url": "https://checkout.bachs.io/sess_abc123"
        }
        with (
            override_settings(
                BACHS_SECRET_KEY="bk_test_secret",
                BACHS_WEBHOOK_SECRET="whsec_test_123",
            ),
            patch("projects.billing.httpx.post", return_value=mock_response) as post_mock,
        ):
            chk_res = self.http.post(
                f"/api/v1/admin/milestones/{milestone.id}/checkout",
                **self.admin_headers,
            )
            self.assertEqual(chk_res.status_code, 200)
            self.assertEqual(
                chk_res.json()["payment_url"], "https://checkout.bachs.io/sess_abc123"
            )
            self.assertEqual(chk_res.json()["invoice_status"], "SENT")

            called_url = post_mock.call_args.args[0]
            called_json = post_mock.call_args.kwargs["json"]
            self.assertTrue(called_url.endswith("/v1/checkout-sessions"))
            self.assertEqual(
                called_json["pricing"], {"amount": "1250.00", "currency": "USD"}
            )
            self.assertEqual(called_json["customer"], {"email": "finance@kora.test"})
            self.assertNotIn("amount", called_json)

            # Updating invoice_amount clears stale checkout link
            amt_edit = self.http.patch(
                f"/api/v1/admin/milestones/{milestone.id}",
                data=json.dumps({"invoice_amount": 1400}),
                content_type="application/json",
                **self.admin_headers,
            )
            self.assertEqual(amt_edit.status_code, 200)
            self.assertEqual(amt_edit.json()["payment_url"], "")

            # Restore 1250 and check webhook verification
            self.http.patch(
                f"/api/v1/admin/milestones/{milestone.id}",
                data=json.dumps({"invoice_amount": 1250}),
                content_type="application/json",
                **self.admin_headers,
            )

            now_ts = int(time.time())
            mismatch_payload = json.dumps(
                {
                    "type": "collection.succeeded",
                    "reference": str(milestone.id),
                    "data": {"amount": "99.00", "currency": "USD"},
                }
            ).encode("utf-8")
            mismatch_sig = hmac.new(
                b"whsec_test_123",
                f"{now_ts}.".encode("utf-8") + mismatch_payload,
                hashlib.sha256,
            ).hexdigest()
            mismatch_wh = self.http.post(
                "/api/v1/webhooks/bachs",
                data=mismatch_payload,
                content_type="application/json",
                HTTP_X_BACHS_SIGNATURE_V2=f"t={now_ts},v1={mismatch_sig}",
            )
            self.assertEqual(mismatch_wh.status_code, 200)
            self.assertFalse(mismatch_wh.json()["updated"])

            webhook_payload = json.dumps(
                {
                    "type": "collection.succeeded",
                    "reference": str(milestone.id),
                    "data": {"amount": "1250.00", "currency": "USD"},
                }
            ).encode("utf-8")

            bad_sig = self.http.post(
                "/api/v1/webhooks/bachs",
                data=webhook_payload,
                content_type="application/json",
                HTTP_X_BACHS_SIGNATURE_V2=f"t={now_ts},v1=invalid-sig",
            )
            self.assertEqual(bad_sig.status_code, 401)

            expired_ts = now_ts - 600
            expired_sig = hmac.new(
                b"whsec_test_123",
                f"{expired_ts}.".encode("utf-8") + webhook_payload,
                hashlib.sha256,
            ).hexdigest()
            expired_wh = self.http.post(
                "/api/v1/webhooks/bachs",
                data=webhook_payload,
                content_type="application/json",
                HTTP_X_BACHS_SIGNATURE_V2=f"t={expired_ts},v1={expired_sig}",
            )
            self.assertEqual(expired_wh.status_code, 401)

            valid_sig = hmac.new(
                b"whsec_test_123",
                f"{now_ts}.".encode("utf-8") + webhook_payload,
                hashlib.sha256,
            ).hexdigest()
            before_billing_notifs = Notification.objects.filter(
                category=NotificationCategory.BILLING
            ).count()

            ok_wh = self.http.post(
                "/api/v1/webhooks/bachs",
                data=webhook_payload,
                content_type="application/json",
                HTTP_X_BACHS_SIGNATURE_V2=f"t={now_ts},v1={valid_sig}",
            )
            self.assertEqual(ok_wh.status_code, 200)
            self.assertTrue(ok_wh.json()["updated"])
            milestone.refresh_from_db()
            self.assertEqual(milestone.invoice_status, InvoiceStatus.PAID)
            self.assertEqual(
                Notification.objects.filter(category=NotificationCategory.BILLING).count(),
                before_billing_notifs + 1,
            )

            # Second identical webhook delivery is idempotent
            dup_wh = self.http.post(
                "/api/v1/webhooks/bachs",
                data=webhook_payload,
                content_type="application/json",
                HTTP_X_BACHS_SIGNATURE_V2=f"t={now_ts},v1={valid_sig}",
            )
            self.assertEqual(dup_wh.status_code, 200)
            self.assertFalse(dup_wh.json()["updated"])
            self.assertEqual(
                Notification.objects.filter(category=NotificationCategory.BILLING).count(),
                before_billing_notifs + 1,
            )

        # 3. Queued email does not mark channels_delivered as delivered "email"
        from notifications.dispatcher import dispatch_notification
        from notifications.models import NotificationSeverity

        with (
            override_settings(ASYNC_BACKGROUND_JOBS=True),
            patch("django_q.tasks.async_task") as mock_async,
        ):
            queued_notif = dispatch_notification(
                recipient=self.admin,
                category=NotificationCategory.SECURITY_ALERT,
                severity=NotificationSeverity.CRITICAL,
                title="Queued test",
                body="Testing async email queue tracking.",
            )
            self.assertTrue(mock_async.called)
            self.assertNotIn("email", queued_notif.channels_delivered)

        # 4. Idempotent Django-Q2 scheduled task registration
        call_command("setup_scheduled_tasks")
        call_command("setup_scheduled_tasks")
        self.assertEqual(
            Schedule.objects.filter(
                name="purge-expired-sessions-and-invites"
            ).count(),
            1,
        )

    def test_bootstrap_admin_invite_resend_password_reset_and_canonical_media_urls(
        self,
    ) -> None:
        import os
        from unittest.mock import patch
        from django.core.management import call_command
        from accounts.models import MagicLinkInvite, PasswordResetToken, UserSession
        from content.models import CaseStudy, ContentStatus

        # 1. bootstrap_admin skips when an active admin exists, creates when missing
        with patch.dict(
            os.environ,
            {
                "ADMIN_BOOTSTRAP_EMAIL": "newadmin@lerhem.test",
                "ADMIN_BOOTSTRAP_PASSWORD": "StrongPassword123!",
                "ADMIN_BOOTSTRAP_NAME": "Bootstrap Admin",
            },
        ):
            call_command("bootstrap_admin")
            self.assertFalse(User.objects.filter(email="newadmin@lerhem.test").exists())

            User.objects.filter(id=self.admin.id).update(is_active=False)
            call_command("bootstrap_admin")
            created_admin = User.objects.filter(email="newadmin@lerhem.test").first()
            self.assertIsNotNone(created_admin)
            self.assertEqual(created_admin.role, UserRole.ADMIN)
            User.objects.filter(id=self.admin.id).update(is_active=True)
            created_admin.delete()

        # 2. Invite resend replaces old token and keeps link redeemable
        inv, old_token = MagicLinkInvite.issue_invite(
            email="resend@alpha.test",
            full_name="Resend User",
            created_by=self.admin,
        )
        resend_res = self.http.post(
            f"/api/v1/auth/invites/{inv.id}/resend", **self.admin_headers
        )
        self.assertEqual(resend_res.status_code, 200)
        new_url = resend_res.json()["magic_link_url"]
        self.assertIn("?magic=", new_url)
        new_token = new_url.split("?magic=", 1)[1]
        self.assertNotEqual(new_token, old_token)

        old_verify = self.http.post(
            "/api/v1/auth/magic-link/verify",
            data=json.dumps({"token": old_token}),
            content_type="application/json",
        )
        self.assertEqual(old_verify.status_code, 400)

        new_verify = self.http.post(
            "/api/v1/auth/magic-link/verify",
            data=json.dumps({"token": new_token, "password": "ClientPass123!"}),
            content_type="application/json",
        )
        self.assertEqual(new_verify.status_code, 200)

        already_accepted_resend = self.http.post(
            f"/api/v1/auth/invites/{inv.id}/resend", **self.admin_headers
        )
        self.assertEqual(already_accepted_resend.status_code, 400)

        # 3. Password reset request/confirm rotates password and revokes active sessions
        reset_user = User.objects.get(email="resend@alpha.test")
        req_unknown = self.http.post(
            "/api/v1/auth/password-reset/request",
            data=json.dumps({"email": "missing-user@example.com"}),
            content_type="application/json",
        )
        self.assertEqual(req_unknown.status_code, 200)
        self.assertTrue(req_unknown.json()["ok"])

        _, raw_reset = PasswordResetToken.issue_token(user=reset_user)
        confirm_res = self.http.post(
            "/api/v1/auth/password-reset/confirm",
            data=json.dumps(
                {"token": raw_reset, "new_password": "UpdatedPassword456!"}
            ),
            content_type="application/json",
        )
        self.assertEqual(confirm_res.status_code, 200)
        reset_user.refresh_from_db()
        self.assertTrue(reset_user.check_password("UpdatedPassword456!"))
        self.assertFalse(
            UserSession.objects.filter(
                user=reset_user, revoked_at__isnull=True
            ).exists()
        )

        reused_reset = self.http.post(
            "/api/v1/auth/password-reset/confirm",
            data=json.dumps(
                {"token": raw_reset, "new_password": "AnotherPassword789!"}
            ),
            content_type="application/json",
        )
        self.assertEqual(reused_reset.status_code, 400)

        # 4. Banner media URLs stored canonically & resolved per current host
        banner_rel = "/api/v1/content/media/content/banners/0123456789abcdef.png"
        cs_res = self.http.post(
            "/api/v1/admin/case-studies",
            data=json.dumps(
                {
                    "title": "Domain Portable Banner Study",
                    "category": "Platform",
                    "summary": "Case study verifying canonical banner storage across hosts.",
                    "body_markdown": "## Overview\n\nDomain portable media URL check.",
                    "cover_image_url": f"http://old-api.example.com:8000{banner_rel}",
                    "status": ContentStatus.PUBLISHED,
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(cs_res.status_code, 201)
        cs_id = cs_res.json()["id"]
        saved_cs = CaseStudy.objects.get(id=cs_id)
        self.assertEqual(saved_cs.cover_image_url, banner_rel)
        self.assertTrue(cs_res.json()["cover_image_url"].endswith(banner_rel))
        self.http.delete(
            f"/api/v1/admin/case-studies/{cs_id}", **self.admin_headers
        )

    def test_branded_html_emails_and_client_notifications(self) -> None:
        from unittest.mock import MagicMock, patch
        from django.core import mail
        from django.test import override_settings
        from crm.models import ClientMembership, ClientOrganization
        from notifications.models import Notification
        from projects.models import (
            InvoiceStatus,
            Milestone,
            MilestoneStatus,
            Project,
            ProjectStatus,
            Task,
        )

        # 1. Invite email includes HTML alternative and escapes untrusted characters
        mail.outbox.clear()
        invite_res = self.http.post(
            "/api/v1/auth/invites",
            data=json.dumps(
                {
                    "email": "xss-client@alpha-example.com",
                    "full_name": "<script>alert(1)</script> Alice",
                    "ttl_hours": 24,
                }
            ),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(invite_res.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        invite_msg = mail.outbox[0]
        self.assertEqual(len(invite_msg.alternatives), 1)
        html_alt, mimetype = invite_msg.alternatives[0]
        self.assertEqual(mimetype, "text/html")
        self.assertIn("leRhem", html_alt)
        self.assertIn("Open Client Portal", html_alt)
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", html_alt)
        self.assertNotIn("<script>alert(1)</script>", html_alt)

        # 2. Password reset email includes branded HTML CTA
        client_user = User.objects.create_user(
            email="portal-notif@alpha-example.com",
            password="StrongPassword123!",
            full_name="Portal Notice Client",
            role=UserRole.CLIENT,
        )
        mail.outbox.clear()
        reset_res = self.http.post(
            "/api/v1/auth/password-reset/request",
            data=json.dumps({"email": client_user.email}),
            content_type="application/json",
        )
        self.assertEqual(reset_res.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        reset_html, reset_mime = mail.outbox[0].alternatives[0]
        self.assertEqual(reset_mime, "text/html")
        self.assertIn("Reset Password", reset_html)

        # 3. Organization where client email == billing_email avoids duplicate emails
        #    while delivering in-app notifications on milestone complete, checkout, and reply
        org = ClientOrganization.objects.create(
            name="Alpha Studio",
            slug="alpha-studio-notifs",
            billing_email="portal-notif@alpha-example.com",
            currency="USD",
        )
        ClientMembership.objects.create(organization=org, user=client_user)
        project = Project.objects.create(
            organization=org,
            name="Alpha Client Portal",
            slug="alpha-client-portal",
            status=ProjectStatus.ACTIVE,
        )
        milestone = Milestone.objects.create(
            project=project,
            title="API <Beta> Handoff",
            invoice_amount=750,
            invoice_status=InvoiceStatus.DRAFT,
        )
        task = Task.objects.create(
            project=project,
            milestone=milestone,
            title="Auth Verification",
            is_client_visible=True,
        )

        # 3a. Milestone completed -> client notification + single branded email
        mail.outbox.clear()
        ms_res = self.http.patch(
            f"/api/v1/admin/milestones/{milestone.id}",
            data=json.dumps({"status": MilestoneStatus.COMPLETED}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(ms_res.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        ms_html, _ = mail.outbox[0].alternatives[0]
        self.assertIn("&lt;Beta&gt;", ms_html)
        self.assertIn("Review &amp; Approve in Portal", ms_html)
        self.assertEqual(
            Notification.objects.filter(
                recipient=client_user,
                title__icontains="Milestone completed",
            ).count(),
            1,
        )

        # 3b. Checkout generated -> BILLING client notification pointing to invoice page
        mail.outbox.clear()
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "checkout_url": "https://checkout.bachs.io/sess_notif_1"
        }
        with (
            override_settings(BACHS_SECRET_KEY="bk_test_secret"),
            patch("projects.billing.httpx.post", return_value=mock_response),
        ):
            chk_res = self.http.post(
                f"/api/v1/admin/milestones/{milestone.id}/checkout",
                **self.admin_headers,
            )
            self.assertEqual(chk_res.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        chk_html, _ = mail.outbox[0].alternatives[0]
        self.assertIn("Pay Invoice", chk_html)
        billing_notif = Notification.objects.get(
            recipient=client_user,
            title__icontains="Invoice ready",
        )
        self.assertEqual(
            billing_notif.action_url,
            f"/invoices/{project.slug}/{milestone.id}",
        )

        # 3c. Admin reply on client-visible task -> client in-app notification + single email
        mail.outbox.clear()
        reply_res = self.http.post(
            f"/api/v1/portal/tasks/{task.id}/comments",
            data=json.dumps({"body": "Deployed staging verification build."}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(reply_res.status_code, 201)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(
            Notification.objects.filter(
                recipient=client_user,
                title__icontains="New reply",
            ).count(),
            1,
        )

        # 4. Client can list and mark all notifications read
        client_login = self.http.post(
            "/api/v1/auth/login",
            data=json.dumps(
                {
                    "email": "portal-notif@alpha-example.com",
                    "password": "StrongPassword123!",
                }
            ),
            content_type="application/json",
        )
        client_headers = {"HTTP_AUTHORIZATION": f"Bearer {client_login.json()['access']}"}
        listed = self.http.get("/api/v1/notifications", **client_headers)
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(len(listed.json()), 3)

        read_all = self.http.post(
            "/api/v1/notifications/read-all", **client_headers
        )
        self.assertEqual(read_all.status_code, 200)
        self.assertEqual(read_all.json()["marked_count"], 3)

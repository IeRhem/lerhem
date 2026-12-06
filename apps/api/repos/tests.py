import json
import socket
from unittest.mock import MagicMock, patch
from django.core.cache import cache
from django.test import Client, TestCase
from accounts.models import User
from crm.models import ClientOrganization
from notifications.models import Notification, NotificationCategory
from projects.models import Project
from repos.models import (
    AlertSeverity,
    AlertStatus,
    EndpointMonitor,
    PackageDependency,
    SecurityAlert,
    TrackedRepository,
    UpdateType,
)
from repos.scanner import (
    classify_update,
    parse_package_json,
    parse_pyproject_toml,
    parse_requirements_txt,
)


class ReposWatchdogTestSuite(TestCase):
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

    def test_manifest_parsers_and_semver_classification(self) -> None:
        pkg_deps = parse_package_json(
            json.dumps(
                {
                    "dependencies": {
                        "next": "^16.4.5",
                        "@lerhem/ui": "workspace:*",
                    },
                    "devDependencies": {"typescript": "~5.8.0"},
                }
            ),
            "apps/web/package.json",
        )
        self.assertEqual(len(pkg_deps), 2)
        self.assertEqual(pkg_deps[0].name, "next")
        self.assertEqual(pkg_deps[0].current_version, "^16.4.5")
        self.assertFalse(pkg_deps[0].is_exact)
        self.assertFalse(pkg_deps[0].is_dev)
        self.assertTrue(pkg_deps[1].is_dev)

        py_deps = parse_pyproject_toml(
            '[project]\ndependencies = ["django>=5.2,<6.0", "httpx==0.28.1"]\n',
            "apps/api/pyproject.toml",
        )
        self.assertEqual(len(py_deps), 2)
        self.assertEqual(py_deps[0].name, "django")
        self.assertFalse(py_deps[0].is_exact)
        self.assertEqual(py_deps[1].name, "httpx")
        self.assertEqual(py_deps[1].current_version, "0.28.1")
        self.assertTrue(py_deps[1].is_exact)

        req_deps = parse_requirements_txt(
            "requests==2.31.0\n# comment\n", "requirements.txt"
        )
        self.assertEqual(len(req_deps), 1)
        self.assertEqual(req_deps[0].name, "requests")
        self.assertEqual(req_deps[0].current_version, "2.31.0")
        self.assertTrue(req_deps[0].is_exact)

        self.assertEqual(classify_update("1.2.3", "2.0.0"), UpdateType.MAJOR)
        self.assertEqual(classify_update("1.2.3", "1.3.0"), UpdateType.MINOR)
        self.assertEqual(classify_update("1.2.3", "1.2.4"), UpdateType.PATCH)
        self.assertEqual(classify_update("1.2.3", "1.2.3"), UpdateType.NONE)

    @patch("repos.scanner.fetch_latest_registry_version")
    @patch("repos.scanner.query_osv_vulnerabilities")
    @patch("repos.scanner.fetch_repo_manifests")
    def test_repo_scan_creates_deduplicated_alerts_and_updates_status(
        self,
        mock_manifests,
        mock_osv,
        mock_latest,
    ) -> None:
        from repos.scanner import ParsedDependency

        org = ClientOrganization.objects.create(name="Acme", slug="acme")
        Project.objects.create(
            organization=org,
            name="Acme Portal",
            slug="acme-portal",
            repo_full_name="IeRhem/acme-portal",
        )
        repo = TrackedRepository.objects.create(
            full_name="IeRhem/acme-portal",
            name="acme-portal",
            html_url="https://github.com/IeRhem/acme-portal",
        )

        mock_manifests.return_value = [
            ParsedDependency("npm", "package.json", "next", "15.0.0", False)
        ]
        mock_latest.return_value = "16.4.5"
        mock_osv.return_value = {
            ("npm", "next"): [
                {
                    "advisory_id": "GHSA-test-0001",
                    "severity": AlertSeverity.CRITICAL,
                    "title": "Critical middleware bypass",
                    "summary": "Upgrade immediately.",
                    "affected_version": "15.0.0",
                    "fixed_version": "15.2.3",
                    "reference_url": "https://osv.dev/vulnerability/GHSA-test-0001",
                }
            ]
        }

        res = self.http.post(
            f"/api/v1/admin/repos/{repo.id}/scan", **self.admin_headers
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["dependencies_found"], 1)
        self.assertEqual(res.json()["new_alerts"], 1)
        self.assertEqual(
            Notification.objects.filter(
                category=NotificationCategory.SECURITY_ALERT
            ).count(),
            1,
        )

        # Second scan should not duplicate security or upgrade notifications
        res2 = self.http.post(
            f"/api/v1/admin/repos/{repo.id}/scan", **self.admin_headers
        )
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(res2.json()["new_alerts"], 0)
        self.assertEqual(
            Notification.objects.filter(
                category=NotificationCategory.SECURITY_ALERT
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                category=NotificationCategory.DEPENDENCY_UPGRADE
            ).count(),
            1,
        )

        # Third scan with a brand-new major version triggers a new upgrade notification
        mock_latest.return_value = "17.0.0"
        res3 = self.http.post(
            f"/api/v1/admin/repos/{repo.id}/scan", **self.admin_headers
        )
        self.assertEqual(res3.status_code, 200)
        self.assertEqual(
            Notification.objects.filter(
                category=NotificationCategory.DEPENDENCY_UPGRADE
            ).count(),
            2,
        )

        # Verify detail endpoint + snooze action
        detail_res = self.http.get(
            f"/api/v1/admin/repos/{repo.id}", **self.admin_headers
        )
        self.assertEqual(detail_res.status_code, 200)
        self.assertEqual(detail_res.json()["linked_project_names"], ["Acme Portal"])
        alert_id = detail_res.json()["alerts"][0]["id"]

        patch_res = self.http.patch(
            f"/api/v1/admin/repos/alerts/{alert_id}",
            data=json.dumps({"status": AlertStatus.SNOOZED, "snooze_days": 7}),
            content_type="application/json",
            **self.admin_headers,
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["status"], AlertStatus.SNOOZED)
        self.assertIsNotNone(patch_res.json()["snoozed_until"])

        self.assertEqual(PackageDependency.objects.filter(repository=repo).count(), 1)
        self.assertEqual(SecurityAlert.objects.filter(repository=repo).count(), 1)

    @patch(
        "repos.scanner.socket.getaddrinfo",
        return_value=[(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 443))],
    )
    @patch("repos.scanner._check_ssl_days_remaining", return_value=45)
    @patch("repos.scanner.httpx.get")
    def test_uptime_monitor_sync_and_check(
        self, mock_get, _mock_ssl, _mock_dns
    ) -> None:
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_get.return_value = mock_resp

        org = ClientOrganization.objects.create(name="Beta", slug="beta")
        Project.objects.create(
            organization=org,
            name="Beta App",
            slug="beta-app",
            production_url="https://beta.example.com",
        )

        res = self.http.post("/api/v1/admin/uptime/sync", **self.admin_headers)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.json()), 1)
        self.assertTrue(res.json()[0]["is_up"])
        self.assertEqual(res.json()[0]["ssl_days_remaining"], 45)
        self.assertEqual(EndpointMonitor.objects.count(), 1)

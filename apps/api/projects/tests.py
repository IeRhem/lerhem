import json
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase

User = get_user_model()


class TaskTimelineAndPlansApiTests(TestCase):
    def setUp(self) -> None:
        cache.clear()
        self.http = Client()
        self.admin = User.objects.create_superuser(
            email="admin-tasks@lerhem.space",
            password="StrongPassword123!",
            full_name="Admin User",
        )
        login_res = self.http.post(
            "/api/v1/auth/login",
            data=json.dumps(
                {
                    "email": "admin-tasks@lerhem.space",
                    "password": "StrongPassword123!",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(login_res.status_code, 200)
        token = login_res.json()["access"]
        self.headers = {"HTTP_AUTHORIZATION": f"Bearer {token}"}

    def test_plans_hierarchy_timeblocked_tasks_and_subtask_dag(self) -> None:
        # 1. Create Yearly -> Monthly -> Weekly plan chain
        year_res = self.http.post(
            "/api/v1/admin/plans",
            data=json.dumps(
                {
                    "title": "Build Mobile Companion App",
                    "period_type": "YEARLY",
                    "period_start": "2026-01-01",
                    "period_end": "2026-12-31",
                    "category": "BUILD",
                }
            ),
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(year_res.status_code, 201)
        year_id = year_res.json()["id"]

        week_res = self.http.post(
            "/api/v1/admin/plans",
            data=json.dumps(
                {
                    "title": "Ship Task Timeline API",
                    "parent_id": year_id,
                    "period_type": "WEEKLY",
                    "period_start": "2026-12-07",
                    "period_end": "2026-12-13",
                    "category": "BUILD",
                }
            ),
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(week_res.status_code, 201)
        week_id = week_res.json()["id"]
        self.assertEqual(week_res.json()["parent_id"], year_id)

        # 2. Create standalone time-blocked task linked to weekly plan
        task_res = self.http.post(
            "/api/v1/admin/tasks",
            data=json.dumps(
                {
                    "title": "Design Timeline Screen",
                    "category": "DESIGN",
                    "priority": "HIGH",
                    "plan_goal_id": week_id,
                    "scheduled_date": "2026-12-08",
                    "start_time": "09:30:00",
                    "duration_minutes": 90,
                }
            ),
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(task_res.status_code, 201)
        task_id = task_res.json()["id"]
        self.assertEqual(task_res.json()["duration_minutes"], 90)
        self.assertEqual(task_res.json()["category"], "DESIGN")

        # 3. Query by day (mobile day timeline endpoint)
        day_res = self.http.get(
            "/api/v1/admin/tasks?day=2026-12-08",
            **self.headers,
        )
        self.assertEqual(day_res.status_code, 200)
        self.assertEqual(len(day_res.json()), 1)
        self.assertEqual(day_res.json()[0]["id"], task_id)

        # 4. Create connected subtask DAG: Root -> st1 -> st2
        st1_res = self.http.post(
            f"/api/v1/admin/tasks/{task_id}/subtasks",
            data=json.dumps({"title": "Wireframe layout", "duration_minutes": 30}),
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(st1_res.status_code, 201)
        st1_id = st1_res.json()["id"]

        st2_res = self.http.post(
            f"/api/v1/admin/tasks/{task_id}/subtasks",
            data=json.dumps(
                {
                    "title": "Add Bezier connectors",
                    "depends_on_id": st1_id,
                    "duration_minutes": 45,
                }
            ),
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(st2_res.status_code, 201)
        st2_id = st2_res.json()["id"]
        self.assertEqual(st2_res.json()["depends_on_id"], st1_id)

        # Cycle check: st1 cannot depend on st2
        cycle_res = self.http.patch(
            f"/api/v1/admin/subtasks/{st1_id}",
            data=json.dumps({"depends_on_id": st2_id}),
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(cycle_res.status_code, 400)

        # Complete task and verify weekly plan progress rolls up to 100%
        patch_res = self.http.patch(
            f"/api/v1/admin/tasks/{task_id}/details",
            data=json.dumps({"status": "DONE"}),
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(patch_res.status_code, 200)

        plans_res = self.http.get(
            "/api/v1/admin/plans?period_type=WEEKLY", **self.headers
        )
        self.assertEqual(plans_res.status_code, 200)
        self.assertEqual(plans_res.json()[0]["progress_percent"], 100)

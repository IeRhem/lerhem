from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django_q.models import Schedule


class Command(BaseCommand):
    help = "Ensure the database cache table exists and register recurring Django-Q2 scheduled tasks."

    def handle(self, *args, **options):
        cache_backend = settings.CACHES.get("default", {}).get("BACKEND", "")
        if cache_backend.endswith("DatabaseCache"):
            call_command("createcachetable")

        schedules = [
            (
                "purge-expired-sessions-and-invites",
                "accounts.tasks.purge_expired_sessions_and_invites",
                Schedule.DAILY,
            ),
            (
                "repo-dependency-watchdog-scan",
                "repos.tasks.scan_all_monitored_repositories",
                Schedule.DAILY,
            ),
            (
                "endpoint-uptime-watchdog-check",
                "repos.tasks.check_all_uptime_monitors",
                Schedule.HOURLY,
            ),
        ]

        for name, func, schedule_type in schedules:
            schedule, created = Schedule.objects.update_or_create(
                name=name,
                defaults={
                    "func": func,
                    "schedule_type": schedule_type,
                    "repeats": -1,
                },
            )
            action = "Created" if created else "Updated"
            self.stdout.write(
                self.style.SUCCESS(
                    f"{action} scheduled task '{schedule.name}' ({schedule.schedule_type})."
                )
            )

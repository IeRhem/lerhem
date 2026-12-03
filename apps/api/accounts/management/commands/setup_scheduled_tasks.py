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

        schedule, created = Schedule.objects.update_or_create(
            name="purge-expired-sessions-and-invites",
            defaults={
                "func": "accounts.tasks.purge_expired_sessions_and_invites",
                "schedule_type": Schedule.DAILY,
                "repeats": -1,
            },
        )
        action = "Created" if created else "Updated"
        self.stdout.write(
            self.style.SUCCESS(
                f"{action} scheduled task '{schedule.name}' ({schedule.schedule_type})."
            )
        )

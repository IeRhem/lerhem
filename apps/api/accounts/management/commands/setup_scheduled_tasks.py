from django.core.management.base import BaseCommand
from django_q.models import Schedule


class Command(BaseCommand):
    help = "Register recurring Django-Q2 scheduled background maintenance tasks."

    def handle(self, *args, **options):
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

from django.core.management.base import BaseCommand

from accounts.tasks import purge_expired_sessions_and_invites


class Command(BaseCommand):
    help = "Purge expired or revoked auth sessions and magic-link invites older than 30 days."

    def handle(self, *args, **options) -> None:
        counts = purge_expired_sessions_and_invites()
        self.stdout.write(
            self.style.SUCCESS(
                f"Purged {counts['deleted_sessions']} sessions and {counts['deleted_invites']} invites."
            )
        )

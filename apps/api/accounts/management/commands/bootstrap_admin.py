import os
from django.core.management.base import BaseCommand
from django.db.models import Q

from accounts.models import User, UserRole


class Command(BaseCommand):
    help = "Create the initial admin account from ADMIN_BOOTSTRAP_* env vars if no active admin exists."

    def handle(self, *args, **options):
        email = os.environ.get("ADMIN_BOOTSTRAP_EMAIL", "").strip().lower()
        password = os.environ.get("ADMIN_BOOTSTRAP_PASSWORD", "").strip()
        full_name = (
            os.environ.get("ADMIN_BOOTSTRAP_NAME", "Rhema Joseph").strip()
            or "Rhema Joseph"
        )

        if not email or not password:
            self.stdout.write(
                "ADMIN_BOOTSTRAP_EMAIL/PASSWORD not set; skipping admin bootstrap."
            )
            return

        if len(password) < 8:
            self.stderr.write(
                self.style.WARNING(
                    "ADMIN_BOOTSTRAP_PASSWORD must be at least 8 characters; skipping."
                )
            )
            return

        if User.objects.filter(
            Q(role=UserRole.ADMIN) | Q(is_superuser=True),
            is_active=True,
        ).exists():
            self.stdout.write("Active admin account already exists; skipping bootstrap.")
            return

        User.objects.create_superuser(
            email=email,
            password=password,
            full_name=full_name,
        )
        self.stdout.write(
            self.style.SUCCESS(f"Created initial admin account for {email}.")
        )

import json
from pathlib import Path
from django.core.management.base import BaseCommand
from config.api import api


class Command(BaseCommand):
    help = "Export Django Ninja OpenAPI 3.1 schema to a JSON file."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--output",
            type=str,
            required=True,
            help="Destination path for openapi.json",
        )

    def handle(self, *args, **options) -> None:
        schema = api.get_openapi_schema()
        output_path = Path(options["output"]).resolve()
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(
            json.dumps(schema, indent=2, sort_keys=True) + "\n",
            encoding="utf-8",
        )
        self.stdout.write(self.style.SUCCESS(f"Exported OpenAPI schema to {output_path}"))

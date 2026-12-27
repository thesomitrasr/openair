"""Add someone who can sign in to OpenAir Meet with a password."""

import getpass
import sys

from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from rest_framework import serializers

from core.openair import add_person


class Command(BaseCommand):
    """python manage.py openair_add_person asha@example.com "Asha Rao" """

    help = (
        "Add someone who can sign in with a password (asked for, or read from a pipe)."
    )

    def add_arguments(self, parser):
        parser.add_argument("email")
        parser.add_argument("name")
        parser.add_argument(
            "--owner", action="store_true", help="can also open the admin pages"
        )

    def handle(self, *args, **options):
        password = (
            getpass.getpass("Password: ")
            if sys.stdin.isatty()
            else sys.stdin.readline().rstrip("\n")
        )
        try:
            add_person(options["email"], password, options["name"], options["owner"])
        except (ValidationError, serializers.ValidationError) as error:
            raise CommandError(str(error)) from error
        self.stdout.write(f"{options['name']} can sign in now.")

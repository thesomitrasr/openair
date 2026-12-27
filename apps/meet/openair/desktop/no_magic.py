"""Stands in for python-magic in the Windows app, see build.sh. Windows has no libmagic.

Only files uploaded to a storage service are checked with it, and the app has no such service.
"""


class Magic:
    """Refuses to guess, so that an upload is refused as well."""

    def __init__(self, **_options):
        raise RuntimeError("Files can't be checked in the Windows app.")

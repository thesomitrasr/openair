"""Runs the server of TheOpenAir Meet on Windows, where gunicorn can't. Used by services.mjs only."""

import os

import waitress
from meet.wsgi import application

waitress.serve(
    application,
    listen=f"127.0.0.1:{os.environ['BACKEND_PORT']}",
    threads=8,
    # The gateway in front has already replaced what a visitor says about themselves
    trusted_proxy="127.0.0.1",
    trusted_proxy_headers={"x-forwarded-for", "x-forwarded-proto"},
    clear_untrusted_proxy_headers=False,
)

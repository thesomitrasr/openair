"""Test signing in with an email and a password, and who may be controlled by OpenAir."""

# pylint: disable=missing-function-docstring
from django.core.cache import cache

import pytest
from rest_framework.test import APIClient

from core.models import User
from core.openair import add_person

pytestmark = pytest.mark.django_db
SIGN_IN = "/api/v1.0/openair/sign-in/"
FIRST = "/api/v1.0/openair/first-person/"
CONTROL = "/api/v1.0/openair/control/"
PASSWORD = "green leaf tea 42"
PERSON = {"email": "Asha@example.com", "password": PASSWORD, "name": "Asha Rao"}


@pytest.fixture(autouse=True)
def fresh_throttle():
    cache.clear()


def test_first_person_needs_the_code_and_happens_once(settings):
    settings.OPENAIR_SETUP_CODE = "setup-code-1"
    client = APIClient()
    assert client.get(SIGN_IN).json() == {"needs_first_person": True}
    assert client.post(FIRST, {**PERSON, "code": "nope"}, "json").status_code == 400
    assert not User.objects.exists()

    answer = client.post(FIRST, {**PERSON, "code": "setup-code-1"}, "json")
    assert answer.status_code == 201
    assert User.objects.get().is_superuser
    assert client.get("/api/v1.0/users/me/").json()["email"] == "asha@example.com"
    again = {**PERSON, "email": "eve@example.com", "code": "setup-code-1"}
    assert APIClient().post(FIRST, again, "json").status_code == 409


@pytest.mark.parametrize("code", [None, "", "short"])
def test_first_person_is_closed_without_a_proper_code(settings, code):
    settings.OPENAIR_SETUP_CODE = code
    body = {**PERSON, "code": code or "x"}
    assert APIClient().post(FIRST, body, "json").status_code == 400
    assert not User.objects.exists()


def test_weak_password_is_refused(settings):
    settings.OPENAIR_SETUP_CODE = "setup-code-1"
    body = {**PERSON, "password": "password123", "code": "setup-code-1"}
    assert APIClient().post(FIRST, body, "json").status_code == 400
    assert not User.objects.exists()


def test_sign_in_and_out():
    add_person(**PERSON)
    client = APIClient()
    wrong = {"email": PERSON["email"], "password": "not this one"}
    assert client.post(SIGN_IN, wrong, "json").status_code == 400
    right = {"email": "ASHA@example.com", "password": PASSWORD}
    assert client.post(SIGN_IN, right, "json").status_code == 200
    assert client.get("/api/v1.0/users/me/").status_code == 200
    assert client.post("/api/v1.0/openair/sign-out/").status_code == 204
    assert client.get("/api/v1.0/users/me/").status_code == 401


def test_sign_in_needs_the_csrf_token():
    add_person(**PERSON)
    client = APIClient(enforce_csrf_checks=True)
    body = {"email": PERSON["email"], "password": PASSWORD}
    assert client.post(SIGN_IN, body, "json").status_code == 403


def test_guessing_is_slowed_down():
    body = {"email": "asha@example.com", "password": "guess"}
    client = APIClient()
    codes = [client.post(SIGN_IN, body, "json").status_code for _ in range(12)]
    assert codes[:10] == [400] * 10
    assert codes[10:] == [429] * 2


def test_off_when_another_service_signs_people_in(settings):
    settings.OPENAIR_LOCAL_SIGN_IN = False
    settings.OPENAIR_SETUP_CODE = "setup-code-1"
    client = APIClient()
    assert client.get(SIGN_IN).status_code == 404
    assert client.post(SIGN_IN, {}, "json").status_code == 404
    body = {**PERSON, "code": "setup-code-1"}
    assert client.post(FIRST, body, "json").status_code == 404


def test_only_the_owner_can_be_controlled():
    client = APIClient()
    assert client.get(CONTROL).status_code == 401
    client.force_login(add_person("ravi@example.com", PASSWORD, "Ravi"))
    assert client.get(CONTROL).status_code == 403
    client.force_login(add_person("asha@example.com", PASSWORD, "Asha", owner=True))
    assert client.get(CONTROL).status_code == 204

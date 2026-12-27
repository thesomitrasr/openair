"""Sign-in with an email and a password, so OpenAir Meet needs no separate sign-in service.

Added for OpenAir Meet; not part of LaSuite Meet. Turned on by OPENAIR_LOCAL_SIGN_IN.
"""

import hmac

from django.conf import settings
from django.contrib.auth import authenticate, login, logout, password_validation
from django.db import connection, transaction
from django.http import Http404
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie

from rest_framework import serializers
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from core.models import User


class SignInThrottle(AnonRateThrottle):
    """Ten tries a minute from one address, so passwords can't be guessed quickly."""

    scope = "openair_sign_in"
    rate = "10/minute"

    def allow_request(self, request, view):
        """Only count tries, not looking at the page."""
        return request.method == "GET" or super().allow_request(request, view)


class SignInSerializer(serializers.Serializer):
    """What the sign-in form sends."""

    # pylint: disable=abstract-method
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(max_length=200, trim_whitespace=False)


class FirstPersonSerializer(SignInSerializer):
    """What the form for the very first account sends."""

    # pylint: disable=abstract-method
    name = serializers.CharField(max_length=100)
    code = serializers.CharField(max_length=200)


def add_person(email, password, name, owner=False):
    """Create someone who can sign in with a password. `owner` also opens the admin pages."""
    email = email.strip().lower()
    password_validation.validate_password(password)
    if User.objects.filter(admin_email__iexact=email).exists():
        raise serializers.ValidationError(
            {"email": "This email already has an account."}
        )
    user = User(
        admin_email=email,
        email=email,
        full_name=name,
        short_name=name.split(" ")[0],
        is_staff=owner,
        is_superuser=owner,
    )
    user.set_password(password)
    user.full_clean(exclude=["sub"])
    user.save()
    return user


class LocalView(APIView):
    """Shared by the views below: they answer only when password sign-in is on."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [SignInThrottle]

    def initial(self, request, *args, **kwargs):
        """Hide these addresses when sign-in goes through another service."""
        if not settings.OPENAIR_LOCAL_SIGN_IN:
            raise Http404
        super().initial(request, *args, **kwargs)


@method_decorator(ensure_csrf_cookie, name="get")
@method_decorator(csrf_protect, name="post")
class SignInView(LocalView):
    """Sign in."""

    def get(self, request):
        """Say whether the first account still has to be made. Also sets the CSRF cookie."""
        return Response({"needs_first_person": not User.objects.exists()})

    def post(self, request):
        """Check the password and start a session."""
        form = SignInSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        user = authenticate(
            request._request,  # noqa: SLF001
            username=form.validated_data["email"].strip().lower(),
            password=form.validated_data["password"],
        )
        if user is None:
            return Response({"detail": "wrong"}, status=400)
        login(request._request, user)  # noqa: SLF001
        return Response({"name": user.full_name})


@method_decorator(csrf_protect, name="post")
class FirstPersonView(LocalView):
    """Make the first account. It needs the code that the server printed when it started."""

    def post(self, request):
        """Create the owner, once."""
        form = FirstPersonSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        data = form.validated_data
        code = settings.OPENAIR_SETUP_CODE or ""
        if len(code) < 8 or not hmac.compare_digest(
            code.encode(), data["code"].strip().encode()
        ):
            return Response({"detail": "code"}, status=400)
        with transaction.atomic():
            with connection.cursor() as cursor:
                # Two people sending the form at the same moment must not both become owner.
                cursor.execute("SELECT pg_advisory_xact_lock(8783)")
            if User.objects.exists():
                return Response({"detail": "taken"}, status=409)
            user = add_person(data["email"], data["password"], data["name"], owner=True)
        login(
            request._request,  # noqa: SLF001
            user,
            backend="django.contrib.auth.backends.ModelBackend",
        )
        return Response({"name": user.full_name}, status=201)


@method_decorator(csrf_protect, name="post")
class SignOutView(LocalView):
    """Sign out."""

    def post(self, request):
        """End the session."""
        logout(request._request)  # noqa: SLF001
        return Response(status=204)


class ControlView(APIView):
    """The gateway asks here whether a page belongs to the owner, before OpenAir may use it."""

    permission_classes = [IsAdminUser]

    def get(self, request):
        """204 for the owner, refused for everyone else."""
        return Response(status=204)

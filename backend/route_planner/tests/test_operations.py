import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse

from route_planner.models import MonthlyAPIUsage
from route_planner.services.usage import reserve_here_request

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def test_static_storage(settings):
    settings.STORAGES = {
        "default": {
            "BACKEND": (
                "django.core.files.storage.FileSystemStorage"
            ),
        },
        "staticfiles": {
            "BACKEND": (
                "django.contrib.staticfiles.storage.StaticFilesStorage"
            ),
        },
    }


@pytest.fixture
def administrator():
    return get_user_model().objects.create_superuser(
        username="operations-test-admin",
        password="TestPassword-Operations-123",
    )


def test_anonymous_user_cannot_access_operations(client):
    response = client.get(
        reverse("admin:route_planner_monthlyapiusage_changelist"),
        secure=True,
    )

    assert response.status_code == 302
    assert "/admin/login/" in response.url


def test_regular_user_cannot_access_operations(client):
    user = get_user_model().objects.create_user(
        username="test-driver",
        password="TestPassword-Driver-123",
    )

    client.force_login(user)

    response = client.get(
        reverse("admin:route_planner_monthlyapiusage_changelist"),
        secure=True,
    )

    assert response.status_code == 302


def test_staff_without_permission_is_denied(client):
    user = get_user_model().objects.create_user(
        username="test-staff",
        password="TestPassword-Staff-123",
        is_staff=True,
    )

    client.force_login(user)

    response = client.get(
        reverse("admin:route_planner_monthlyapiusage_changelist"),
        secure=True,
    )

    assert response.status_code == 403


def test_administrator_sees_real_usage(
    client,
    administrator,
    settings,
):
    settings.HERE_ROUTING_MONTHLY_LIMIT = 100

    reserve_here_request("routing")

    client.force_login(administrator)

    response = client.get(
        reverse("admin:route_planner_monthlyapiusage_changelist"),
        secure=True,
    )

    assert response.status_code == 200

    routing = next(
        card
        for card in response.context["usage_cards"]
        if card["label"] == "HERE Truck Routing"
    )

    assert routing["used"] == 1
    assert routing["remaining"] == 99


def test_credentials_are_not_exposed(
    client,
    administrator,
    settings,
):
    settings.TOMTOM_API_KEY = "private-test-api-key"

    client.force_login(administrator)

    response = client.get(
        reverse("admin:route_planner_monthlyapiusage_changelist"),
        secure=True,
    )

    assert response.status_code == 200
    assert response.context["here_configured"] is True
    assert b"private-test-api-key" not in response.content


def test_administrator_cannot_add_usage(
    client,
    administrator,
):
    client.force_login(administrator)

    response = client.get(
        reverse("admin:route_planner_monthlyapiusage_add"),
        secure=True,
    )

    assert response.status_code == 403


def test_administrator_cannot_delete_usage(
    client,
    administrator,
):
    reserve_here_request("routing")

    record = MonthlyAPIUsage.objects.get(
        service="routing",
    )

    client.force_login(administrator)

    response = client.post(
        reverse(
            "admin:route_planner_monthlyapiusage_delete",
            args=[record.pk],
        ),
        {"post": "yes"},
        secure=True,
    )

    assert response.status_code == 403

    assert MonthlyAPIUsage.objects.filter(
        pk=record.pk,
    ).exists()


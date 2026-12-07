from django.test import Client
from django.urls import reverse


def test_allowed_frontend_origin(settings):
    origin = "http://localhost:5173"

    settings.CORS_ALLOWED_ORIGINS = [origin]
    settings.CORS_ALLOW_ALL_ORIGINS = False

    response = Client().get(
        reverse("route_planner:health-check"),
        HTTP_ORIGIN=origin,
    )

    assert response.status_code == 200
    assert response.headers.get("Access-Control-Allow-Origin") == origin


def test_unapproved_origin_is_not_allowed(settings):
    settings.CORS_ALLOWED_ORIGINS = ["http://localhost:5173"]

    settings.CORS_ALLOW_ALL_ORIGINS = False

    response = Client().get(
        reverse("route_planner:health-check"),
        HTTP_ORIGIN="https://unapproved.example",
    )

    assert response.headers.get("Access-Control-Allow-Origin") is None


def test_route_analysis_preflight(settings):
    origin = "http://localhost:5173"

    settings.CORS_ALLOWED_ORIGINS = [origin]
    settings.CORS_ALLOW_ALL_ORIGINS = False

    response = Client().options(
        reverse("route_planner:route-analysis"),
        HTTP_ORIGIN=origin,
        HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
        HTTP_ACCESS_CONTROL_REQUEST_HEADERS="content-type",
    )

    assert response.status_code == 200
    assert response.headers.get("Access-Control-Allow-Origin") == origin

    assert "POST" in response.headers.get(
        "Access-Control-Allow-Methods",
        "",
    )

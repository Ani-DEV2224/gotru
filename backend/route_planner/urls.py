from django.urls import path

from .account_views import (
    account_login,
    account_logout,
    account_profile,
    account_register,
    account_session,
)
from .journey_views import (
    journey_delete,
    journey_share,
    journey_transition,
    journeys,
    shared_journey,
)
from .views import (
    health_check,
    location_search,
    route_analysis,
    weather_heatmap,
)

app_name = "route_planner"


urlpatterns = [
    path("accounts/session/", account_session),
    path("accounts/register/", account_register),
    path("accounts/login/", account_login),
    path("accounts/logout/", account_logout),
    path("accounts/profile/", account_profile),
    path("journeys/<uuid:journey_id>/transition/", journey_transition),
    path("journeys/", journeys, name="journeys"),
    path("journeys/<uuid:journey_id>/", journey_delete, name="journey-delete"),
    path("journeys/<uuid:journey_id>/share/", journey_share, name="journey-share"),
    path("shared-journey/", shared_journey, name="shared-journey"),
    path(
        "health/",
        health_check,
        name="health-check",
    ),
    path(
        "locations/search/",
        location_search,
        name="location-search",
    ),
    path(
        "routes/analyze/",
        route_analysis,
        name="route-analysis",
    ),
    path(
        "weather/heatmap/",
        weather_heatmap,
        name="weather-heatmap",
    ),
]

from django.urls import path

from .journey_views import journey_delete, journey_share, journeys, shared_journey
from .views import (
    health_check,
    location_search,
    route_analysis,
    weather_heatmap,
)

app_name = "route_planner"


urlpatterns = [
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

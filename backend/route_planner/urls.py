from django.urls import path

from .views import (
    health_check,
    location_search,
    route_analysis,
    weather_heatmap,
)

app_name = "route_planner"


urlpatterns = [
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

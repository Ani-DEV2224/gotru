from rest_framework.throttling import AnonRateThrottle


class HealthThrottle(AnonRateThrottle):
    scope = "health"
    rate = "120/min"


class LocationSearchThrottle(AnonRateThrottle):
    scope = "location_search"
    rate = "60/min"


class RouteAnalysisThrottle(AnonRateThrottle):
    scope = "route_analysis"
    rate = "6/min"


class WeatherHeatmapThrottle(AnonRateThrottle):
    scope = "weather_heatmap"
    rate = "6/min"

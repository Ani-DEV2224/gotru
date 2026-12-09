from django.conf import settings
from django.utils import timezone
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, authentication_classes, throttle_classes
from rest_framework.response import Response

from .domain.geography import Coordinate
from .models import JourneyPlan
from .neon_authentication import NeonAuthentication
from .serializers import (
    HeatmapRequestSerializer,
    LocationSearchSerializer,
    RouteAnalysisSerializer,
)
from .services.analysis import analyze_routes
from .services.exceptions import (
    ConfigurationError,
    RouteNotFoundError,
    ServiceError,
    UsageLimitError,
)
from .services.heatmap import generate_heatmap
from .services.tomtom_geocoding import search_locations
from .services.tomtom_routing import get_truck_routes
from .throttles import (
    HealthThrottle,
    LocationSearchThrottle,
    RouteAnalysisThrottle,
    WeatherHeatmapThrottle,
)


@api_view(["GET"])
@throttle_classes([HealthThrottle])
def health_check(request):
    return Response(
        {
            "status": "ok",
            "service": "GOtru API",
            "version": "1.0.0",
        },
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
@authentication_classes([NeonAuthentication, SessionAuthentication])
@throttle_classes([WeatherHeatmapThrottle])
def weather_heatmap(request):
    if settings.GOTRU_DRIVER_ACCOUNTS and not (
        request.user and request.user.is_authenticated
    ):
        return Response({"detail": "Sign in to plan a journey."}, status=401)

    serializer = HeatmapRequestSerializer(data=request.data)

    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data

    try:
        coordinates = [
            Coordinate(
                latitude=point["latitude"],
                longitude=point["longitude"],
            )
            for point in data["coordinates"]
        ]

        result = generate_heatmap(
            coordinates=coordinates,
            start_time=data.get(
                "start_time",
                timezone.now(),
            ),
            load_weight_lb=data["load_weight_lb"],
        )

    except ConfigurationError as exc:
        return Response(
            {"detail": str(exc)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    except ServiceError as exc:
        return Response(
            {"detail": str(exc)},
            status=status.HTTP_502_BAD_GATEWAY,
        )

    except ValueError as exc:
        return Response(
            {"detail": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response(
        result,
        status=status.HTTP_200_OK,
    )


def provider_error_response(exc):
    if isinstance(exc, UsageLimitError):
        response_status = status.HTTP_429_TOO_MANY_REQUESTS

    elif isinstance(exc, ConfigurationError):
        response_status = status.HTTP_503_SERVICE_UNAVAILABLE

    elif isinstance(exc, RouteNotFoundError):
        response_status = status.HTTP_422_UNPROCESSABLE_ENTITY

    elif isinstance(exc, ValueError):
        response_status = status.HTTP_400_BAD_REQUEST

    else:
        response_status = status.HTTP_502_BAD_GATEWAY

    return Response(
        {"detail": str(exc)},
        status=response_status,
    )


@api_view(["GET"])
@authentication_classes([NeonAuthentication, SessionAuthentication])
@throttle_classes([LocationSearchThrottle])
def location_search(request):
    if settings.GOTRU_DRIVER_ACCOUNTS and not (
        request.user and request.user.is_authenticated
    ):
        return Response({"detail": "Sign in to plan a journey."}, status=401)

    serializer = LocationSearchSerializer(data=request.query_params)

    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data

    try:
        locations = search_locations(
            query=data["q"],
            limit=data["limit"],
        )

    except (ServiceError, ValueError) as exc:
        return provider_error_response(exc)

    return Response(
        {"results": [location.to_dict() for location in locations]},
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
@authentication_classes([NeonAuthentication, SessionAuthentication])
@throttle_classes([RouteAnalysisThrottle])
def route_analysis(request):
    if settings.GOTRU_DRIVER_ACCOUNTS and not (
        request.user and request.user.is_authenticated
    ):
        return Response({"detail": "Sign in to plan a journey."}, status=401)

    if settings.GOTRU_DRIVER_ACCOUNTS and JourneyPlan.objects.filter(
        driver=request.user, status__in=["active", "paused"],
    ).exists():
        return Response({"detail": "Finish or cancel your current trip before planning another. Resume a paused trip first."}, status=409)

    serializer = RouteAnalysisSerializer(data=request.data)

    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data

    try:
        origin = Coordinate(**data["origin"])

        destination = Coordinate(**data["destination"])

        routes = get_truck_routes(
            origin=origin,
            destination=destination,
            departure_time=data["departure_time"],
        )

        # Bound the number of weather sample requests.
        estimated_points = sum(
            int(route.distance_miles / data["checkpoint_interval_miles"]) + 2
            for route in routes
        )

        if estimated_points > 300:
            raise ValueError(
                "Journey requires too many weather "
                "checkpoints. Select a larger "
                "checkpoint interval or a shorter trip."
            )

        result = analyze_routes(
            routes=routes,
            departure_time=data["departure_time"],
            load_weight_lb=data["load_weight_lb"],
            interval_miles=(data["checkpoint_interval_miles"]),
        )

    except (ServiceError, ValueError) as exc:
        return provider_error_response(exc)

    return Response(
        result,
        status=status.HTTP_200_OK,
    )



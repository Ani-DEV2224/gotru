from datetime import UTC, timedelta

from django.utils import timezone
from rest_framework import serializers


class CoordinateSerializer(serializers.Serializer):
    latitude = serializers.FloatField(
        min_value=-90,
        max_value=90,
    )

    longitude = serializers.FloatField(
        min_value=-180,
        max_value=180,
    )


class LocationSearchSerializer(serializers.Serializer):
    q = serializers.CharField(
        min_length=3,
        max_length=200,
        trim_whitespace=True,
    )

    limit = serializers.IntegerField(
        min_value=1,
        max_value=10,
        default=5,
    )


class RouteAnalysisSerializer(serializers.Serializer):
    origin = CoordinateSerializer()
    destination = CoordinateSerializer()

    departure_time = serializers.DateTimeField()

    load_weight_lb = serializers.FloatField(
        min_value=0,
        max_value=200_000,
    )

    checkpoint_interval_miles = serializers.ChoiceField(
        choices=[10, 25, 50],
        default=25,
    )

    def validate_departure_time(self, value):
        now = timezone.now()

        if value < now - timedelta(minutes=5):
            raise serializers.ValidationError("Departure time cannot be in the past.")

        if value > now + timedelta(days=5):
            raise serializers.ValidationError("Departure must be within five days.")

        return value.astimezone(UTC)

    def validate(self, attrs):
        if attrs["origin"] == attrs["destination"]:
            raise serializers.ValidationError(
                "Origin and destination must be different."
            )

        return attrs


class HeatmapRequestSerializer(serializers.Serializer):
    coordinates = CoordinateSerializer(
        many=True,
        allow_empty=False,
        max_length=100,
    )

    load_weight_lb = serializers.FloatField(
        min_value=0,
        max_value=200_000,
    )

    start_time = serializers.DateTimeField(
        required=False,
    )

    def validate_start_time(self, value):
        now = timezone.now()

        if value < now - timedelta(minutes=5):
            raise serializers.ValidationError(
                "Forecast start time cannot be in the past."
            )

        if value > now + timedelta(days=3):
            raise serializers.ValidationError(
                "Forecast start must be within three days."
            )

        return value.astimezone(UTC)

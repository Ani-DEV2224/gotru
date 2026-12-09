import uuid

from django.conf import settings
from django.db import models


class MonthlyAPIUsage(models.Model):
    class Service(models.TextChoices):
        GEOCODING = "geocoding", "HERE Geocoding"
        ROUTING = "routing", "HERE Truck Routing"

    service = models.CharField(
        max_length=20,
        choices=Service.choices,
    )

    month = models.DateField()

    request_count = models.PositiveIntegerField(
        default=0,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        ordering = ["-month", "service"]

        constraints = [
            models.UniqueConstraint(
                fields=["service", "month"],
                name="unique_monthly_api_usage",
            ),
        ]

        verbose_name = "Monthly API usage"
        verbose_name_plural = "Monthly API usage"

    def __str__(self):
        return (
            f"{self.get_service_display()} | "
            f"{self.month:%Y-%m} | "
            f"{self.request_count} requests"
        )


class JourneyPlan(models.Model):
    """Private, user-entered journey details, not provider route data."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner_digest = models.CharField(max_length=64, db_index=True)
    driver = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.CASCADE, related_name="journeys",
    )
    status = models.CharField(
        max_length=12, default="draft",
        choices=[("draft", "Draft"), ("active", "In progress"),
                 ("paused", "Paused"), ("completed", "Completed"), ("cancelled", "Cancelled")],
    )
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    origin = models.CharField(max_length=200)
    destination = models.CharField(max_length=200)
    destination_latitude = models.FloatField(null=True, blank=True)
    destination_longitude = models.FloatField(null=True, blank=True)
    departure_time = models.DateTimeField()
    load_weight_lb = models.FloatField()
    checkpoint_interval_miles = models.PositiveSmallIntegerField()
    notes = models.CharField(max_length=1000, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    share_digest = models.CharField(max_length=64, unique=True, null=True, blank=True)
    share_expires_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["driver"], condition=models.Q(status__in=["active", "paused"]),
                name="unique_active_driver_journey",
            ),
        ]

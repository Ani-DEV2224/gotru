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

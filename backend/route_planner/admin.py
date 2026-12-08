from django.conf import settings
from django.contrib import admin
from django.utils import timezone

from .models import MonthlyAPIUsage
from .services.usage import get_monthly_limit

admin.site.site_header = "GOtru Operations Centre"
admin.site.site_title = "GOtru Administration"
admin.site.index_title = "System Administration"


@admin.register(MonthlyAPIUsage)
class MonthlyAPIUsageAdmin(admin.ModelAdmin):
    change_list_template = "admin/gotru/operations.html"

    list_display = (
        "service",
        "month",
        "request_count",
        "updated_at",
    )

    list_filter = ("service", "month")

    ordering = ("-month", "service")

    readonly_fields = (
        "service",
        "month",
        "request_count",
        "updated_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def get_actions(self, request):
        return {}

    def changelist_view(self, request, extra_context=None):
        month = timezone.now().date().replace(day=1)

        records = {
            record.service: record.request_count
            for record in MonthlyAPIUsage.objects.filter(
                month=month,
            )
        }

        cards = []

        for service, label in MonthlyAPIUsage.Service.choices:
            used = records.get(service, 0)
            limit = get_monthly_limit(service)

            cards.append({
                "label": label,
                "used": used,
                "limit": limit,
                "remaining": max(0, limit - used),
                "percentage": (
                    min(100, round(used / limit * 100, 1))
                    if limit > 0
                    else 100
                ),
                "exhausted": used >= limit,
            })

        context = {
            **(extra_context or {}),
            "usage_cards": cards,
            "usage_month": month,
            "here_configured": bool(
                settings.TOMTOM_API_KEY.strip()
            ),
            "title": "GOtru Operations Centre",
        }

        return super().changelist_view(
            request,
            extra_context=context,
        )

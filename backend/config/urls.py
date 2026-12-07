from django.contrib import admin
from django.urls import include, path

from route_planner.views import health_check

urlpatterns = [
    path("", health_check),
    path("admin/", admin.site.urls),
    path("api/v1/", include("route_planner.urls")),
]

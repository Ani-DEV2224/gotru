import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("route_planner", "0002_journeyplan"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="journeyplan",
            name="driver",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE,
                                    related_name="journeys", to=settings.AUTH_USER_MODEL),
        ),
        migrations.AddField(
            model_name="journeyplan",
            name="status",
            field=models.CharField(choices=[("draft", "Draft"), ("active", "In progress"),
                                           ("completed", "Completed"), ("cancelled", "Cancelled")],
                                   default="draft", max_length=12),
        ),
        migrations.AddField(model_name="journeyplan", name="started_at",
                            field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name="journeyplan", name="finished_at",
                            field=models.DateTimeField(blank=True, null=True)),
        migrations.AddConstraint(
            model_name="journeyplan",
            constraint=models.UniqueConstraint(fields=("driver",), condition=models.Q(status="active"),
                                               name="unique_active_driver_journey"),
        ),
    ]

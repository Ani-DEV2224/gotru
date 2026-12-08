import uuid

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("route_planner", "0001_initial")]

    operations = [
        migrations.CreateModel(
            name="JourneyPlan",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("owner_digest", models.CharField(db_index=True, max_length=64)),
                ("origin", models.CharField(max_length=200)),
                ("destination", models.CharField(max_length=200)),
                ("departure_time", models.DateTimeField()),
                ("load_weight_lb", models.FloatField()),
                ("checkpoint_interval_miles", models.PositiveSmallIntegerField()),
                ("notes", models.CharField(blank=True, default="", max_length=1000)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("share_digest", models.CharField(blank=True, max_length=64, null=True, unique=True)),
                ("share_expires_at", models.DateTimeField(blank=True, null=True)),
            ],
            options={"ordering": ["-created_at", "-id"]},
        ),
    ]

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("route_planner", "0003_driver_journey_lifecycle")]

    operations = [
        migrations.AlterField(
            model_name="journeyplan",
            name="status",
            field=models.CharField(
                choices=[("draft", "Draft"), ("active", "In progress"),
                         ("paused", "Paused"), ("completed", "Completed"),
                         ("cancelled", "Cancelled")],
                default="draft", max_length=12,
            ),
        ),
        migrations.RemoveConstraint(
            model_name="journeyplan", name="unique_active_driver_journey",
        ),
        migrations.AddConstraint(
            model_name="journeyplan",
            constraint=models.UniqueConstraint(
                fields=["driver"], condition=models.Q(status__in=["active", "paused"]),
                name="unique_active_driver_journey",
            ),
        ),
    ]

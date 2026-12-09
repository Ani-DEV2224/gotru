from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("route_planner", "0004_paused_journeys")]
    operations = [
        migrations.AddField(model_name="journeyplan", name="destination_latitude",
                            field=models.FloatField(null=True, blank=True)),
        migrations.AddField(model_name="journeyplan", name="destination_longitude",
                            field=models.FloatField(null=True, blank=True)),
    ]

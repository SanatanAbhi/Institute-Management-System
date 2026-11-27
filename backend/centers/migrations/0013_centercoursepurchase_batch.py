import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("centers", "0012_center_director_and_residential_details"),
        ("batches", "0001_initial"),
    ]
    operations = [
        migrations.AddField(
            model_name="centercoursepurchase",
            name="batch",
            field=models.OneToOneField(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name="course_purchase", to="batches.batch"),
        ),
    ]

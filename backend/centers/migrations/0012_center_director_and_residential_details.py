from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("centers", "0011_expand_bihar_district_choices")]

    operations = [
        migrations.AddField("center", "director_signature", models.ImageField(blank=True, null=True, upload_to="center_signatures/")),
        migrations.AddField("center", "director_father_name", models.CharField(blank=True, default="", max_length=120)),
        migrations.AddField("center", "director_date_of_birth", models.DateField(blank=True, null=True)),
        migrations.AddField("center", "whatsapp", models.CharField(blank=True, default="", max_length=15)),
        migrations.AddField("center", "residential_state", models.CharField(blank=True, default="Bihar", max_length=100)),
        migrations.AddField("center", "residential_district", models.CharField(blank=True, default="", max_length=10)),
        migrations.AddField("center", "residential_village", models.CharField(blank=True, default="", max_length=150)),
        migrations.AddField("center", "residential_block", models.CharField(blank=True, default="", max_length=120)),
        migrations.AddField("center", "residential_post_office", models.CharField(blank=True, default="", max_length=120)),
        migrations.AddField("center", "residential_police_station", models.CharField(blank=True, default="", max_length=120)),
        migrations.AddField("center", "residential_pincode", models.CharField(blank=True, default="", max_length=10)),
        migrations.AddField("center", "second_contact", models.CharField(blank=True, default="", max_length=15)),
        migrations.AddField("center", "computer_count", models.PositiveSmallIntegerField(default=0)),
        migrations.AddField("center", "internet_available", models.BooleanField(default=False)),
        migrations.AddField("center", "classroom_count", models.PositiveSmallIntegerField(default=0)),
        migrations.AddField("center", "other_facilities", models.TextField(blank=True, default="")),
    ]

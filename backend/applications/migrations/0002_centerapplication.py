import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("applications", "0001_initial"),
        ("centers", "0012_center_director_and_residential_details"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="CenterApplication",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("center_name", models.CharField(max_length=200)),
                ("director_name", models.CharField(max_length=120)),
                ("father_name", models.CharField(max_length=120)),
                ("date_of_birth", models.DateField()),
                ("phone", models.CharField(max_length=15)),
                ("email", models.EmailField(max_length=254)),
                ("center_state", models.CharField(default="Bihar", max_length=100)),
                ("center_district", models.CharField(choices=[("PTN", "Patna"), ("GYA", "Gaya"), ("MUZ", "Muzaffarpur"), ("BGP", "Bhagalpur"), ("ARI", "Araria"), ("ARW", "Arwal"), ("AUR", "Aurangabad"), ("BAN", "Banka"), ("BEG", "Begusarai"), ("BHO", "Bhojpur"), ("BUX", "Buxar"), ("DAR", "Darbhanga"), ("ECH", "East Champaran"), ("GOP", "Gopalganj"), ("JAM", "Jamui"), ("JEH", "Jehanabad"), ("KAI", "Kaimur"), ("KAT", "Katihar"), ("KHG", "Khagaria"), ("KIS", "Kishanganj"), ("LAK", "Lakhisarai"), ("MAD", "Madhubani"), ("MDP", "Madhepura"), ("MUN", "Munger"), ("NAL", "Nalanda"), ("NAW", "Nawada"), ("PUR", "Purnia"), ("ROH", "Rohtas"), ("SAH", "Saharsa"), ("SAM", "Samastipur"), ("SAR", "Saran"), ("SHE", "Sheikhpura"), ("SHI", "Sheohar"), ("SIT", "Sitamarhi"), ("SIW", "Siwan"), ("SUP", "Supaul"), ("VAI", "Vaishali"), ("WCH", "West Champaran")], max_length=10)),
                ("center_place", models.CharField(max_length=150)),
                ("center_block", models.CharField(max_length=120)),
                ("center_post_office", models.CharField(max_length=120)),
                ("center_police_station", models.CharField(max_length=120)),
                ("center_pincode", models.CharField(max_length=10)),
                ("whatsapp", models.CharField(blank=True, max_length=15)),
                ("residential_state", models.CharField(default="Bihar", max_length=100)),
                ("residential_district", models.CharField(choices=[("PTN", "Patna"), ("GYA", "Gaya"), ("MUZ", "Muzaffarpur"), ("BGP", "Bhagalpur"), ("ARI", "Araria"), ("ARW", "Arwal"), ("AUR", "Aurangabad"), ("BAN", "Banka"), ("BEG", "Begusarai"), ("BHO", "Bhojpur"), ("BUX", "Buxar"), ("DAR", "Darbhanga"), ("ECH", "East Champaran"), ("GOP", "Gopalganj"), ("JAM", "Jamui"), ("JEH", "Jehanabad"), ("KAI", "Kaimur"), ("KAT", "Katihar"), ("KHG", "Khagaria"), ("KIS", "Kishanganj"), ("LAK", "Lakhisarai"), ("MAD", "Madhubani"), ("MDP", "Madhepura"), ("MUN", "Munger"), ("NAL", "Nalanda"), ("NAW", "Nawada"), ("PUR", "Purnia"), ("ROH", "Rohtas"), ("SAH", "Saharsa"), ("SAM", "Samastipur"), ("SAR", "Saran"), ("SHE", "Sheikhpura"), ("SHI", "Sheohar"), ("SIT", "Sitamarhi"), ("SIW", "Siwan"), ("SUP", "Supaul"), ("VAI", "Vaishali"), ("WCH", "West Champaran")], max_length=10)),
                ("residential_village", models.CharField(max_length=150)),
                ("residential_block", models.CharField(max_length=120)),
                ("residential_post_office", models.CharField(max_length=120)),
                ("residential_police_station", models.CharField(max_length=120)),
                ("residential_pincode", models.CharField(max_length=10)),
                ("second_contact", models.CharField(blank=True, max_length=15)),
                ("computer_count", models.PositiveSmallIntegerField(default=0)),
                ("internet_available", models.BooleanField(default=False)),
                ("classroom_count", models.PositiveSmallIntegerField(default=0)),
                ("other_facilities", models.TextField(blank=True)),
                ("director_photo", models.ImageField(upload_to="center_applications/director_photos/")),
                ("director_signature", models.ImageField(upload_to="center_applications/signatures/")),
                ("identity_document", models.FileField(upload_to="center_applications/identity_documents/")),
                ("qualification_document", models.FileField(upload_to="center_applications/qualification_documents/")),
                ("status", models.CharField(choices=[("PENDING", "Pending"), ("APPROVED", "Approved"), ("REJECTED", "Rejected")], db_index=True, default="PENDING", max_length=20)),
                ("rejection_reason", models.TextField(blank=True)),
                ("reviewed_at", models.DateTimeField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("created_center", models.OneToOneField(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="source_application", to="centers.center")),
                ("reviewed_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="reviewed_center_applications", to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ["-created_at"]},
        ),
    ]

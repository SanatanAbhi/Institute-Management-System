import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models
import django.utils.timezone


class Migration(migrations.Migration):
    dependencies = [
        ("certificates", "0005_certificate_declaration_accepted"),
        ("students", "0003_student_qualification_nationality_photo"),
        ("centers", "0012_center_director_and_residential_details"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]
    operations = [
        migrations.CreateModel(
            name="TypingCertificate",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("certificate_number", models.CharField(max_length=60, unique=True)),
                ("generated_file", models.FileField(upload_to="typing_certificates/issued/")),
                ("issue_date", models.DateField(default=django.utils.timezone.localdate)),
                ("is_active", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("center", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="typing_certificates", to="centers.center")),
                ("student", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="typing_certificates", to="students.student")),
                ("uploaded_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="uploaded_typing_certificates", to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ["-issue_date", "-created_at"]},
        ),
    ]

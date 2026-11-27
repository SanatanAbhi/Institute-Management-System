from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("admissions", "0001_initial"),
        ("students", "0003_student_qualification_nationality_photo"),
    ]
    operations = [
        migrations.AddField("admission", "student_declaration_accepted", models.BooleanField(default=False)),
        migrations.AddField("admission", "director_signature_snapshot", models.ImageField(blank=True, null=True, upload_to="admissions/director_signatures/")),
    ]

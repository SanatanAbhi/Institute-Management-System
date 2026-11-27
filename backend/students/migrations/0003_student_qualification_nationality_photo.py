from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("students", "0002_student_batch")]
    operations = [
        migrations.AddField("student", "qualification", models.CharField(blank=True, default="", max_length=150)),
        migrations.AddField("student", "nationality", models.CharField(default="Indian", max_length=80)),
        migrations.AddField("student", "photo", models.ImageField(blank=True, null=True, upload_to="student_photos/")),
    ]

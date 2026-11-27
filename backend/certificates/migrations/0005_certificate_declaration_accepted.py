from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("certificates", "0004_certificate_submitted_percentage_and_more")]
    operations = [
        migrations.AddField(
            model_name="certificate",
            name="declaration_accepted",
            field=models.BooleanField(default=False),
        ),
    ]

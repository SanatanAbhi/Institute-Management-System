from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):
    dependencies = [("certificates", "0007_alter_certificate_result"), ("courses", "0002_coursesubject")]
    operations = [migrations.AlterField(
        model_name="certificate", name="grade",
        field=models.CharField(choices=[("O", "O"), ("A+", "A+"), ("A", "A"), ("B+", "B+"), ("B", "B"), ("C", "C"), ("D", "D"), ("F", "F")], editable=False, max_length=5),
    ), migrations.CreateModel(
        name="CertificateSubjectMark",
        fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("subject_name", models.CharField(max_length=150)),
            ("maximum_marks", models.DecimalField(decimal_places=2, max_digits=8)),
            ("minimum_marks", models.DecimalField(decimal_places=2, max_digits=8)),
            ("obtained_marks", models.DecimalField(decimal_places=2, max_digits=8)),
            ("certificate", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="subject_marks", to="certificates.certificate")),
            ("course_subject", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="certificate_marks", to="courses.coursesubject")),
        ],
        options={"ordering": ["id"]},
    )]
